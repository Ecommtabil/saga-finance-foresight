import { z } from "zod";
import { ITENS_CUSTO, NOME_REGIME, NOME_SITUACAO, analisarMargem, calcularPreco, impostosVendaEmpresa, type EmpresaPreco, type Produto } from "./engine";

/** Dados enviados à IA: só resultados do motor, nunca recalculados aqui. Seguro para o navegador. */
const num = z.number().finite().nullable();
const texto = (max: number) => z.string().max(max);
export const esquemaDadosIa = z.object({
  regime: texto(40),
  impostosVendaPct: z.number().finite(),
  tributos: z.array(z.object({ nome: texto(40), pct: z.number().finite() })).max(12),
  itensForaDoCusto: z.array(texto(40)).max(10),
  toleranciaPp: z.number().finite(),
  contagem: z.object({ abaixo: z.number(), dentro: z.number(), acima: z.number(), semPreco: z.number() }),
  produtosOmitidos: z.number(),
  produtos: z.array(z.object({
    nome: texto(120), categoria: texto(80), situacao: texto(40),
    custo: z.number().finite(), margemDesejadaPct: z.number().finite(),
    precoSugerido: num, precoMercado: num, margemMercadoPct: num, diferencaPp: num,
    /** Parcela de cada componente no preço de mercado (%). */
    composicaoPct: z.record(texto(40), z.number().finite()),
  })).min(1).max(150),
});
export type DadosAnaliseIa = z.infer<typeof esquemaDadosIa>;

export const LIMITE_PRODUTOS_IA = 150;
const r2 = (v: number) => Math.round(v * 100) / 100;
const r2n = (v: number | null) => (v === null ? null : r2(v));

/** Resume a análise de margem para a IA. Só entram produtos com preço de mercado; null se não houver nenhum. */
export function dadosParaIa(empresa: EmpresaPreco, produtos: Produto[]): DadosAnaliseIa | null {
  const contagem = { abaixo: 0, dentro: 0, acima: 0, semPreco: 0 };
  const linhas: DadosAnaliseIa["produtos"] = [];
  for (const p of produtos) {
    const a = analisarMargem(p, empresa);
    contagem[a.situacao]++;
    if (a.situacao === "semPreco") continue;
    const preco = calcularPreco(p, empresa);
    linhas.push({
      nome: (p.nome || "Sem nome").slice(0, 120), categoria: p.categoria.slice(0, 80), situacao: NOME_SITUACAO[a.situacao],
      custo: r2(a.custo), margemDesejadaPct: r2(a.margemDesejada), precoSugerido: r2n(a.precoSugerido), precoMercado: r2n(a.precoMercado),
      margemMercadoPct: r2n(a.margemMercado), diferencaPp: r2n(a.diferencaPp),
      composicaoPct: Object.fromEntries(preco.composicao.map((f) => [f.rotulo, r2(f.pct)])),
    });
  }
  if (!linhas.length) return null;
  // Com muitos produtos, ficam os mais distantes da margem desejada.
  linhas.sort((x, y) => Math.abs(y.diferencaPp ?? 0) - Math.abs(x.diferencaPp ?? 0));
  const iv = impostosVendaEmpresa(empresa);
  return {
    regime: NOME_REGIME[empresa.regime], impostosVendaPct: r2(iv.total),
    tributos: iv.itens.map((i) => ({ nome: i.rotulo, pct: r2(i.pct) })),
    itensForaDoCusto: ITENS_CUSTO.filter((i) => !empresa.compoeCusto[i.chave]).map((i) => i.rotulo),
    toleranciaPp: empresa.toleranciaMargemPp, contagem,
    produtosOmitidos: Math.max(0, linhas.length - LIMITE_PRODUTOS_IA),
    produtos: linhas.slice(0, LIMITE_PRODUTOS_IA),
  };
}

export const esquemaAnaliseIa = z.object({
  resumo: z.string(),
  abaixo: z.string(),
  dentro: z.string(),
  acima: z.string(),
  fatores: z.array(z.object({ fator: z.string(), explicacao: z.string() })),
  recomendacoes: z.array(z.string()),
});
export type AnaliseIa = z.infer<typeof esquemaAnaliseIa>;
export type ResultadoGeracaoIa = { ok: true; analise: AnaliseIa } | { ok: false; erro: string };
/** "salva" indica se a análise entrou no histórico do usuário. */
export type ResultadoAnaliseIa = { ok: true; analise: AnaliseIa; salva: boolean } | { ok: false; erro: string };

/** Projeto local em que a análise foi gerada. */
export const esquemaProjetoIa = z.object({ id: z.string().min(1).max(80), nome: z.string().max(120) });
export type ProjetoIa = z.infer<typeof esquemaProjetoIa>;
export const esquemaPedidoIa = z.object({ dados: esquemaDadosIa, projeto: esquemaProjetoIa });

/** Registro do histórico: projeto, produtos considerados (os mesmos dados enviados à IA) e o texto gerado. A data é do banco. */
export function registroDaAnalise(projeto: ProjetoIa, dados: DadosAnaliseIa, analise: AnaliseIa) {
  return { projeto_id: projeto.id, projeto_nome: projeto.nome.trim() || "Projeto sem nome", qtd_produtos: dados.produtos.length, dados, analise };
}

