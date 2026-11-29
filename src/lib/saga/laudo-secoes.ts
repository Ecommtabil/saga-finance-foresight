import type { DadosImportados } from "./types";
import { margens, indicadoresLiquidez, indicadoresEndividamento, indicadoresRentabilidade, cicloCaixa, calcularWACC, fluxoCaixaIndireto } from "./calculations";
import { fmtNum, fmtPct, fmtMult } from "./formatters";
import { montarDreCpc51 } from "./dre-cpc51";
import { montarLinhasDRE, type VisaoDRE } from "./dre-view";

export type VisaoDreLaudo = VisaoDRE | "cpc51";
export const VISOES_DRE_LAUDO: { valor: VisaoDreLaudo; titulo: string }[] = [
  { valor: "gerencial", titulo: "DRE Gerencial" },
  { valor: "analitico", titulo: "DRE Analítico" },
  { valor: "cpc51", titulo: "DRE CPC 51 / IFRS 18 (2027)" },
];
export function normalizarVisaoDreLaudo(valor: unknown): VisaoDreLaudo {
  return valor === "analitico" || valor === "cpc51" ? valor : "gerencial";
}

/** Seções que o usuário escolhe no menu Laudo. "tres" (Três demonstrações) é sempre a primeira. */
export interface SecoesLaudo { tres: boolean; indicadores: boolean; diagnostico: boolean; premissas: boolean; demonstrativos: boolean }
export const SECOES_PADRAO: SecoesLaudo = { tres: true, indicadores: true, diagnostico: true, premissas: false, demonstrativos: false };
export const ORDEM_SECOES: { chave: keyof SecoesLaudo; titulo: string; descricao: string }[] = [
  { chave: "tres", titulo: "Três demonstrações, uma história", descricao: "Capítulos DRE, Balanço e Caixa com perguntas, respostas e conclusão." },
  { chave: "indicadores", titulo: "Indicadores", descricao: "Margens, rentabilidade, liquidez, endividamento e prazos por ano." },
  { chave: "diagnostico", titulo: "Diagnóstico", descricao: "Nota geral A–E, notas por grupo e por indicador." },
  { chave: "premissas", titulo: "Premissas de cálculo", descricao: "Índices econômicos, WACC e premissas de crescimento usadas." },
  { chave: "demonstrativos", titulo: "Demonstrativos (DRE, Balanço e DFC)", descricao: "As três demonstrações completas, ano a ano." },
];

export interface TabelaLaudo { titulo: string; head: string[]; body: string[][]; destaque?: number[]; grupos?: number[]; nota?: string; larguraConta?: number }

const linha = (rotulo: string, vals: number[], f: (n: number) => string) => [rotulo, ...vals.map((v) => (isFinite(v) ? f(v) : "—"))];

export function tabelasIndicadores(d: DadosImportados): TabelaLaudo[] {
  const head = ["Indicador", ...d.anos.map(String)];
  const m = margens(d), r = indicadoresRentabilidade(d), l = indicadoresLiquidez(d), e = indicadoresEndividamento(d);
  const out: TabelaLaudo[] = [
    { titulo: "Margens", head, body: [linha("Margem bruta", m.bruta, fmtPct), linha("Margem EBITDA", m.ebitda, fmtPct), linha("Margem operacional", m.operacional, fmtPct), linha("Margem líquida", m.liquida, fmtPct)] },
    { titulo: "Rentabilidade", head, body: [linha("ROE", r.roe, fmtPct), linha("ROA", r.roa, fmtPct), linha("ROIC", r.roic, fmtPct)] },
  ];
  if (l) out.push({ titulo: "Liquidez", head, body: [linha("Corrente", l.corrente, (n) => fmtMult(n, 2)), linha("Seca", l.seca, (n) => fmtMult(n, 2)), linha("Imediata", l.imediata, (n) => fmtMult(n, 2))] });
  if (e) out.push({ titulo: "Endividamento", head, body: [linha("Dívida / PL", e.dividaSobrePL, (n) => fmtMult(n, 2)), linha("Dívida / Ativo", e.dividaSobreAtivo, fmtPct), linha("Cobertura de juros", e.coberturaJuros, (n) => fmtMult(n, 2))] });
  const c = d.balanco ? cicloCaixa(d) : null;
  if (c) {
    const dias = (n: number) => `${fmtNum(n)} d`;
    out.push({ titulo: "Prazos médios", head, body: [linha("PMR", c.pmr, dias), linha("PME", c.pme, dias), linha("PMP", c.pmp, dias), linha("Ciclo financeiro", c.cicloFinanceiro, dias)] });
  }
  return out;
}

export function tabelaPremissas(d: DadosImportados): TabelaLaudo {
  const p = d.premissas;
  const pct = (n: number) => fmtPct(n);
  return {
    titulo: "Premissas de cálculo", head: ["Premissa", "Valor"],
    body: [
      ["Selic", pct(p.selic)], ["CDI", pct(p.cdi)], ["IPCA", pct(p.ipca)],
      ["Taxa livre de risco (Rf)", pct(p.rf)], ["Beta", fmtNum(p.beta, 2)], ["Prêmio de risco de mercado (ERP)", pct(p.erp)],
      ["Custo do capital próprio (Rf + Beta × ERP)", pct(p.rf + p.beta * p.erp)],
      ["Custo da dívida (antes do IR)", pct(p.custoDivida)], ["Alíquota IR/CSLL", pct(p.aliquotaIR)],
      ["Dívida total", fmtNum(p.dividaTotal)], ["Valor de mercado do equity", fmtNum(p.equityMercado)],
      ["WACC", pct(calcularWACC(p))],
      ["Crescimento projetado (5 anos)", pct(p.crescimentoProj)], ["Crescimento na perpetuidade (g)", pct(p.crescimentoPerp)],
    ],
    destaque: [6, 11],
  };
}

export function tabelasDemonstrativos(d: DadosImportados, visaoDre: VisaoDreLaudo = "gerencial"): TabelaLaudo[] {
  const head = ["Conta", ...d.anos.map(String)];
  const n = (v: number) => fmtNum(v);
  const rot = (k: string, padrao: string) => d.rotulos?.[k] || padrao;
  const dre = d.dre;
  const out: TabelaLaudo[] = [{
    titulo: "DRE", head,
    body: [
      linha(rot("dre.receitaBruta", "Receita bruta"), dre.receitaBruta, n), linha(rot("dre.deducoes", "Deduções"), dre.deducoes, n),
      linha(rot("dre.receitaLiquida", "Receita líquida"), dre.receitaLiquida, n), linha(rot("dre.cmv", "CMV"), dre.cmv, n),
      linha(rot("dre.lucroBruto", "Lucro bruto"), dre.lucroBruto, n), linha(rot("dre.despOperacionais", "Despesas operacionais"), dre.despOperacionais, n),
      linha(rot("dre.ebitda", "EBITDA"), dre.ebitda, n), linha(rot("dre.depreciacao", "Depreciação"), dre.depreciacao, n),
      linha(rot("dre.ebit", "EBIT"), dre.ebit, n), linha(rot("dre.resultadoFinanceiro", "Resultado financeiro"), dre.resultadoFinanceiro, n),
      linha(rot("dre.lair", "LAIR"), dre.lair, n), linha(rot("dre.impostos", "IR/CSLL"), dre.impostos, n),
      linha(rot("dre.lucroLiquido", "Lucro líquido"), dre.lucroLiquido, n),
    ],
    destaque: [2, 4, 6, 8, 12],
  }];
  if (visaoDre === "analitico") {
    const linhas = montarLinhasDRE(d, "analitico");
    out[0] = { titulo: "DRE Analítico", head, body: linhas.map((l) => linha(`${l.indent ? "    " : ""}${l.label}`, l.values, n)), destaque: linhas.flatMap((l, i) => l.bold ? [i] : []) };
  } else if (visaoDre === "cpc51") {
    const linhas = montarDreCpc51(d);
    out[0] = {
      titulo: "DRE CPC 51 / IFRS 18 (2027) — prévia de apresentação", head,
      body: linhas.map((l) => [l.label, ...d.anos.map((_, i) => l.categoria || l.conciliacao ? "" : l.values[i] == null ? "—" : n(l.values[i] ?? NaN))]),
      destaque: linhas.flatMap((l, i) => l.bold || l.conciliacao ? [i] : []),
      grupos: linhas.flatMap((l, i) => l.categoria ? [i] : []),
      larguraConta: 88,
      nota: "Prévia, não atestado de conformidade. O resultado financeiro agregado não permite separar investimento e financiamento pelo sinal. O EBIT é referência operacional provisória. Tributos e operações continuadas/descontinuadas exigem revisão conforme a atividade da empresa. Travessão significa não segregado, nunca zero; subtotais pendentes não são estimados. Os resultados importados são preservados. EBITDA é uma medida complementar, não um subtotal obrigatório do CPC 51.",
    };
  }
  const b = d.balanco;
  if (b) out.push({
    titulo: "Balanço Patrimonial", head,
    body: [
      linha(rot("bp.caixa", "Caixa"), b.caixa, n), linha(rot("bp.contasReceber", "Contas a receber"), b.contasReceber, n), linha(rot("bp.estoques", "Estoques"), b.estoques, n),
      linha(rot("bp.ativoCirculante", "Ativo circulante"), b.ativoCirculante, n), linha(rot("bp.ativoNaoCirculante", "Ativo não circulante"), b.ativoNaoCirculante, n),
      linha(rot("bp.ativoTotal", "Ativo total"), b.ativoTotal, n),
      linha(rot("bp.fornecedores", "Fornecedores"), b.fornecedores, n), linha(rot("bp.emprestimosCP", "Empréstimos CP"), b.emprestimosCP, n),
      linha(rot("bp.passivoCirculante", "Passivo circulante"), b.passivoCirculante, n), linha(rot("bp.emprestimosLP", "Empréstimos LP"), b.emprestimosLP, n),
      linha(rot("bp.passivoNaoCirculante", "Passivo não circulante"), b.passivoNaoCirculante, n), linha(rot("bp.patrimonioLiquido", "Patrimônio líquido"), b.patrimonioLiquido, n),
      linha(rot("bp.passivoTotal", "Passivo total"), b.passivoTotal, n),
    ],
    destaque: [3, 5, 8, 11, 12],
  });
  const f = fluxoCaixaIndireto(d);
  if (f) out.push({
    titulo: "DFC (método indireto)", head: ["Conta", ...f.anos.map(String)],
    body: [
      linha("Lucro líquido", f.ll, n), linha("(+) Depreciação", f.depr, n), linha("Variação de capital de giro", f.varCR.map((v, k) => v + f.varEst[k] + f.varForn[k] + f.varOutrosAC[k] + f.varOutrosPC[k]), n),
      linha("= Caixa operacional", f.caixaOp, n), linha("= Caixa de investimento", f.caixaInv, n), linha("= Caixa de financiamento", f.caixaFin, n),
      linha("= Variação de caixa", f.variacao, n), linha("Variação de caixa no Balanço", f.variacaoBalanco, n),
    ],
    destaque: [3, 4, 5, 6],
  });
  return out;
}
