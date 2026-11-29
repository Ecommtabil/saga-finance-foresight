import type { Resultado } from "./engine";

export interface LinhaDre { id: string; rotulo: string; nivel: 0 | 1; tipo: "grupo" | "item" | "sintese" | "referencia"; pai?: string; valores: Array<number | null>; sinal: 1 | -1 }

/** Cascata do DRE Gerencial. `empresas` = faturamento por loja em cada coluna (só quando 2+). */
export function linhasDre(cols: Resultado[], empresas?: Array<{ nome: string; valores: number[] }>, rotuloFaturamento = "FATURAMENTO"): LinhaDre[] {
  const v = (f: (r: Resultado) => number | null) => cols.map(f);
  const nomesFixas = [...new Set(cols.flatMap((c) => [...c.fixasPorNome.keys()]))].sort()
    .filter((nome) => cols.some((c) => (c.fixasPorNome.get(nome) ?? 0) !== 0));
  const L: LinhaDre[] = [
    { id: "fat", rotulo: rotuloFaturamento, nivel: 0, tipo: "grupo", valores: v((r) => r.faturamento), sinal: 1 },
    ...(empresas && empresas.length > 1 ? empresas.map((e, i) => ({ id: `fat-${i}`, rotulo: e.nome, nivel: 1 as const, tipo: "item" as const, pai: "fat", valores: e.valores, sinal: 1 as const })) : []),
    { id: "ded", rotulo: "(−) DEDUÇÕES", nivel: 0, tipo: "grupo", valores: v((r) => r.simples), sinal: -1 },
    { id: "ded-canc", rotulo: "Cancelamentos (excluídos do faturamento)", nivel: 1, tipo: "item", pai: "ded", valores: v(() => 0), sinal: -1 },
    { id: "ded-simples", rotulo: "Simples Nacional", nivel: 1, tipo: "item", pai: "ded", valores: v((r) => r.simples), sinal: -1 },
    { id: "rl", rotulo: "(=) RECEITA LÍQUIDA", nivel: 0, tipo: "sintese", valores: v((r) => r.receitaLiquida), sinal: 1 },
    { id: "custo", rotulo: "(−) CUSTOS", nivel: 0, tipo: "grupo", valores: v((r) => r.custo), sinal: -1 },
    { id: "lb", rotulo: "(=) LUCRO BRUTO", nivel: 0, tipo: "sintese", valores: v((r) => r.lucroBruto), sinal: 1 },
    { id: "dv", rotulo: "(−) DESPESAS VARIÁVEIS", nivel: 0, tipo: "grupo", valores: v((r) => r.despesasVariaveis), sinal: -1 },
    { id: "dv-tv", rotulo: "Tarifa de Venda", nivel: 1, tipo: "item", pai: "dv", valores: v((r) => r.tarifaVenda), sinal: -1 },
    { id: "dv-te", rotulo: "Tarifa de Envio", nivel: 1, tipo: "item", pai: "dv", valores: v((r) => r.tarifaEnvio), sinal: -1 },
    { id: "dv-re", rotulo: "(−) Receita por Envio", nivel: 1, tipo: "item", pai: "dv", valores: v((r) => -r.receitaEnvio), sinal: -1 },
    { id: "dv-cu", rotulo: "Cupom", nivel: 1, tipo: "item", pai: "dv", valores: v((r) => r.cupom), sinal: -1 },
    { id: "dv-ca", rotulo: "Comissão Afiliado", nivel: 1, tipo: "item", pai: "dv", valores: v((r) => r.comissao), sinal: -1 },
    { id: "dv-fr", rotulo: "Frete Entrega Direta", nivel: 1, tipo: "item", pai: "dv", valores: v((r) => r.frete), sinal: -1 },
    { id: "mc", rotulo: "(=) MARGEM DE CONTRIBUIÇÃO", nivel: 0, tipo: "sintese", valores: v((r) => r.margemContribuicao), sinal: 1 },
    { id: "df", rotulo: "(−) DESPESAS FIXAS", nivel: 0, tipo: "grupo", valores: v((r) => r.despesasFixas), sinal: -1 },
    ...nomesFixas.map((nome, i) => ({ id: `df-${i}`, rotulo: nome, nivel: 1 as const, tipo: "item" as const, pai: "df", valores: v((r) => r.fixasPorNome.get(nome) ?? 0), sinal: -1 as const })),
    { id: "ll", rotulo: "(=) LUCRO LÍQUIDO", nivel: 0, tipo: "sintese", valores: v((r) => r.lucroLiquido), sinal: 1 },
    { id: "pe", rotulo: "PONTO DE EQUILÍBRIO (referência)", nivel: 0, tipo: "referencia", valores: v((r) => r.pontoEquilibrio), sinal: 1 },
  ];
  return L;
}
