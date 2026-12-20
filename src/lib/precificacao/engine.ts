/**
 * Precificação Inteligente — motor puro (sem React, sem navegador).
 * Percentuais são guardados em pontos (18 = 18%). Telas, Excel e PDF leem daqui.
 */
export type Regime = "simples" | "mei" | "presumido" | "real";
export const REGIMES: Regime[] = ["simples", "mei", "presumido", "real"];
export const NOME_REGIME: Record<Regime, string> = {
  simples: "Simples Nacional", mei: "MEI", presumido: "Lucro Presumido", real: "Lucro Real",
};
/** Ponto de partida ao escolher o regime; o usuário ajusta à realidade da empresa. */
export const SUGESTAO_REGIME: Record<Regime, { impostoVendaPadrao: number; impostosNoCusto: boolean }> = {
  simples: { impostoVendaPadrao: 6, impostosNoCusto: true },
  mei: { impostoVendaPadrao: 0, impostosNoCusto: true },
  presumido: { impostoVendaPadrao: 16, impostosNoCusto: false },
  real: { impostoVendaPadrao: 18, impostosNoCusto: false },
};

export interface EmpresaPreco {
  razaoSocial: string;
  cnpj: string;
  regime: Regime;
  /** true = impostos pagos na compra ficam no custo; false = saem (crédito recuperável). */
  impostosNoCusto: boolean;
  /** Imposto sobre vendas usado quando o produto não informa o seu (%). */
  impostoVendaPadrao: number;
}

export interface Produto {
  id: string;
  codigo: string;
  nome: string;
  categoria: string;
  unidade: string;
  /** Valor pago na compra / insumos, por unidade, com impostos. */
  aquisicao: number;
  /** Parcela do valor de compra que é imposto (%). */
  impostoCompraPct: number;
  freteCompra: number;
  embalagem: number;
  maoDeObra: number;
  outrosCustos: number;
  /** null = usa o padrão da empresa. */
  impostoVendaPct: number | null;
  comissaoPct: number;
  taxasPct: number;
  freteVendaPct: number;
  despesaFixaPct: number;
  margemPct: number;
  precoPraticado: number | null;
  /** Quantidade usada na DRE do produto. */
  quantidade: number;
}

export function produtoVazio(id: string): Produto {
  return {
    id, codigo: "", nome: "", categoria: "", unidade: "un",
    aquisicao: 0, impostoCompraPct: 0, freteCompra: 0, embalagem: 0, maoDeObra: 0, outrosCustos: 0,
    impostoVendaPct: null, comissaoPct: 0, taxasPct: 0, freteVendaPct: 0, despesaFixaPct: 0, margemPct: 0,
    precoPraticado: null, quantidade: 1,
  };
}

export const empresaPadrao = (): EmpresaPreco => ({ razaoSocial: "", cnpj: "", regime: "simples", ...SUGESTAO_REGIME.simples });

const pos = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);
const pct = (v: number | null | undefined) => Math.min(100, pos(v));

export type ChaveCusto = "mercadoria" | "impostos" | "frete" | "embalagem" | "maoDeObra" | "outros";
export interface Fatia<K extends string = string> { chave: K; rotulo: string; valor: number; pct: number }

export interface ResultadoCusto {
  /** Valor de compra com impostos + demais custos. */
  custoBruto: number;
  impostoCompra: number;
  /** Imposto da compra retirado do custo (0 quando a empresa inclui impostos). */
  creditoExcluido: number;
  custoUnitario: number;
  componentes: Fatia<ChaveCusto>[];
}

export function calcularCusto(p: Produto, e: EmpresaPreco): ResultadoCusto {
  const aquisicao = pos(p.aquisicao);
  const impostoCompra = (aquisicao * pct(p.impostoCompraPct)) / 100;
  const brutos: Array<[ChaveCusto, string, number]> = [
    ["mercadoria", "Mercadoria / insumos", aquisicao - impostoCompra],
    ["impostos", "Impostos na compra", e.impostosNoCusto ? impostoCompra : 0],
    ["frete", "Frete de compra", pos(p.freteCompra)],
    ["embalagem", "Embalagem", pos(p.embalagem)],
    ["maoDeObra", "Mão de obra", pos(p.maoDeObra)],
    ["outros", "Outros custos", pos(p.outrosCustos)],
  ];
  const custoUnitario = brutos.reduce((s, [, , v]) => s + v, 0);
  const creditoExcluido = e.impostosNoCusto ? 0 : impostoCompra;
  return {
    custoBruto: custoUnitario + creditoExcluido,
    impostoCompra, creditoExcluido, custoUnitario,
    componentes: brutos.filter(([, , v]) => v > 0).map(([chave, rotulo, valor]) => ({ chave, rotulo, valor, pct: custoUnitario > 0 ? (valor / custoUnitario) * 100 : 0 })),
  };
}

export type ChavePreco = "custo" | "impostos" | "comissao" | "taxas" | "frete" | "fixas" | "lucro";
export const ROTULO_PRECO: Record<ChavePreco, string> = {
  custo: "Custo do produto", impostos: "Impostos da venda", comissao: "Comissão", taxas: "Taxas",
  frete: "Frete de venda", fixas: "Despesas fixas", lucro: "Lucro",
};

export interface ResultadoPreco {
  custo: number;
  impostoVendaPct: number;
  /** Soma dos percentuais sobre o preço, sem a margem. */
  encargosPct: number;
  /** Preço que entrega a margem desejada; null se impossível (percentuais ≥ 100% ou custo zerado). */
  precoSugerido: number | null;
  precoEmUso: number | null;
  origem: "praticado" | "sugerido" | null;
  markup: number | null;
  lucroUnitario: number | null;
  /** Lucro ÷ preço em uso (%). */
  margemReal: number | null;
  /** Preço − custo − despesas variáveis (sem despesas fixas). */
  margemContribuicao: number | null;
  /** Partes positivas do preço em uso; lucro só entra quando há lucro. */
  composicao: Fatia<ChavePreco>[];
  alertas: string[];
}

export function calcularPreco(p: Produto, e: EmpresaPreco): ResultadoPreco {
  const custo = calcularCusto(p, e).custoUnitario;
  const impostoVendaPct = pct(p.impostoVendaPct ?? e.impostoVendaPadrao);
  const partes: Array<[ChavePreco, number]> = [
    ["impostos", impostoVendaPct], ["comissao", pct(p.comissaoPct)], ["taxas", pct(p.taxasPct)],
    ["frete", pct(p.freteVendaPct)], ["fixas", pct(p.despesaFixaPct)],
  ];
  const encargosPct = partes.reduce((s, [, v]) => s + v, 0);
  const total = encargosPct + pct(p.margemPct);
  const alertas: string[] = [];
  if (custo <= 0) alertas.push("Informe o custo do produto na aba Custo.");
  if (total >= 100) alertas.push("Impostos, despesas e margem somam 100% ou mais do preço: não existe preço que atenda.");
  const precoSugerido = custo > 0 && total < 100 ? custo / (1 - total / 100) : null;
  const praticado = pos(p.precoPraticado) > 0 ? pos(p.precoPraticado) : null;
  const precoEmUso = praticado ?? precoSugerido;
  if (precoEmUso === null) {
    return { custo, impostoVendaPct, encargosPct, precoSugerido, precoEmUso, origem: null, markup: null, lucroUnitario: null, margemReal: null, margemContribuicao: null, composicao: [], alertas };
  }
  const valores = partes.map(([chave, v]) => [chave, (precoEmUso * v) / 100] as [ChavePreco, number]);
  const encargos = valores.reduce((s, [, v]) => s + v, 0);
  const lucroUnitario = precoEmUso - custo - encargos;
  const fixas = valores.find(([c]) => c === "fixas")?.[1] ?? 0;
  if (lucroUnitario < 0) alertas.push("O preço praticado não cobre custo, impostos e despesas: há prejuízo por unidade.");
  else if (praticado !== null && precoSugerido !== null && praticado < precoSugerido - 0.005) alertas.push("O preço praticado está abaixo do sugerido: a margem desejada não é atingida.");
  const fatias: Array<[ChavePreco, number]> = [["custo", custo], ...valores, ["lucro", Math.max(0, lucroUnitario)]];
  return {
    custo, impostoVendaPct, encargosPct, precoSugerido, precoEmUso,
    origem: praticado !== null ? "praticado" : "sugerido",
    markup: custo > 0 ? precoEmUso / custo : null,
    lucroUnitario,
    margemReal: (lucroUnitario / precoEmUso) * 100,
    margemContribuicao: lucroUnitario + fixas,
    composicao: fatias.filter(([, v]) => v > 0).map(([chave, valor]) => ({ chave, rotulo: ROTULO_PRECO[chave], valor, pct: (valor / precoEmUso) * 100 })),
    alertas,
  };
}

export interface OperacaoDre {
  quantidade: number;
  /** Preço unitário desta operação; vazio usa o preço praticado ou o sugerido. */
  preco?: number | null;
  descontoPct?: number;
}
export type TipoLinhaDre = "receita" | "deducao" | "subtotal" | "resultado";
export interface LinhaDre { chave: string; rotulo: string; tipo: TipoLinhaDre; unitario: number; total: number; /** % da receita bruta. */ pct: number }
export interface ResultadoDre {
  quantidade: number;
  precoUnitario: number;
  receitaBruta: number;
  receitaLiquida: number;
  margemContribuicao: number;
  resultado: number;
  /** Resultado ÷ receita bruta (%). */
  margem: number;
  linhas: LinhaDre[];
  /** Destino de cada real da receita bruta (partes positivas). */
  composicao: Fatia[];
}

export function calcularDre(p: Produto, e: EmpresaPreco, op: OperacaoDre): ResultadoDre | null {
  const preco = calcularPreco(p, e);
  const precoUnitario = pos(op.preco) > 0 ? pos(op.preco) : preco.precoEmUso;
  if (precoUnitario === null) return null;
  const quantidade = pos(op.quantidade);
  const base = precoUnitario * (1 - pct(op.descontoPct) / 100);
  const u = {
    bruta: precoUnitario,
    descontos: precoUnitario - base,
    impostos: (base * preco.impostoVendaPct) / 100,
    custo: preco.custo,
    comissao: (base * pct(p.comissaoPct)) / 100,
    taxas: (base * pct(p.taxasPct)) / 100,
    frete: (base * pct(p.freteVendaPct)) / 100,
    fixas: (base * pct(p.despesaFixaPct)) / 100,
  };
  const liquida = base - u.impostos;
  const lucroBruto = liquida - u.custo;
  const mc = lucroBruto - u.comissao - u.taxas - u.frete;
  const resultado = mc - u.fixas;
  const def: Array<[string, string, TipoLinhaDre, number]> = [
    ["receitaBruta", "Receita bruta", "receita", u.bruta],
    ["descontos", "(−) Descontos", "deducao", -u.descontos],
    ["impostos", "(−) Impostos sobre vendas", "deducao", -u.impostos],
    ["receitaLiquida", "Receita líquida", "subtotal", liquida],
    ["custo", "(−) Custo dos produtos vendidos", "deducao", -u.custo],
    ["lucroBruto", "Lucro bruto", "subtotal", lucroBruto],
    ["comissao", "(−) Comissões", "deducao", -u.comissao],
    ["taxas", "(−) Taxas (cartão / marketplace)", "deducao", -u.taxas],
    ["frete", "(−) Frete de venda", "deducao", -u.frete],
    ["margemContribuicao", "Margem de contribuição", "subtotal", mc],
    ["fixas", "(−) Despesas fixas rateadas", "deducao", -u.fixas],
    ["resultado", "Resultado da operação", "resultado", resultado],
  ];
  // `|| 0` evita o zero negativo ("-R$ 0,00") nas deduções zeradas.
  const linhas = def.map(([chave, rotulo, tipo, v]) => { const unitario = v || 0; return { chave, rotulo, tipo, unitario, total: unitario * quantidade || 0, pct: (unitario / precoUnitario) * 100 || 0 }; });
  const fat: Array<[string, string, number]> = [
    ["custo", ROTULO_PRECO.custo, u.custo], ["impostos", ROTULO_PRECO.impostos, u.impostos], ["comissao", ROTULO_PRECO.comissao, u.comissao],
    ["taxas", ROTULO_PRECO.taxas, u.taxas], ["frete", ROTULO_PRECO.frete, u.frete], ["fixas", ROTULO_PRECO.fixas, u.fixas],
    ["descontos", "Descontos", u.descontos], ["lucro", ROTULO_PRECO.lucro, Math.max(0, resultado)],
  ];
  return {
    quantidade, precoUnitario,
    receitaBruta: precoUnitario * quantidade,
    receitaLiquida: liquida * quantidade,
    margemContribuicao: mc * quantidade,
    resultado: resultado * quantidade,
    margem: (resultado / precoUnitario) * 100,
    linhas,
    composicao: fat.filter(([, , v]) => v > 0).map(([chave, rotulo, v]) => ({ chave, rotulo, valor: v * quantidade, pct: (v / precoUnitario) * 100 })),
  };
}
