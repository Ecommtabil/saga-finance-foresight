import type { DadosImportados } from "./types";
import { partesDe } from "./importacao-parcial";
import { fmtMult, fmtNum, fmtPct, safeDiv } from "./formatters";

export type Sinal = "bom" | "atencao" | "critico" | "info";

export interface ItemLaudo {
  pergunta: string;
  resposta: string;
  sinal: Sinal;
  texto: string;
  estimado?: boolean;
}

export interface CapituloLaudo {
  sigla: "DRE" | "BP" | "DFC";
  titulo: string;
  tema: string;
  pergunta: string;
  sinal: Sinal;
  itens: ItemLaudo[];
}

export interface LaudoTres {
  ano: number;
  capitulos: CapituloLaudo[];
  conclusao: string[];
  /** Série anual do fluxo de caixa usada no laudo (anos 2..5). */
  fluxo: { ano: number; fco: number; capex: number; financiamento: number }[];
  /** Demonstrações não importadas: o laudo é parcial quando há itens aqui. */
  faltando: string[];
}

const pp = (n: number) => `${(n * 100).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} p.p.`;
const pior = (s: Sinal[]): Sinal => {
  const v = s.filter((x) => x !== "info");
  return v.includes("critico") ? "critico" : v.includes("atencao") ? "atencao" : v.length ? "bom" : "info";
};
const faixa = (v: number, bom: number, atencao: number, maiorMelhor = true): Sinal =>
  !isFinite(v) ? "info" : maiorMelhor ? (v >= bom ? "bom" : v >= atencao ? "atencao" : "critico") : v <= bom ? "bom" : v <= atencao ? "atencao" : "critico";

/** Componentes anuais do fluxo de caixa reconstruído a partir de DRE + Balanço. */
export function fluxoLaudo(d: DadosImportados) {
  const b = d.balanco!;
  const n = d.anos.length;
  const ncg = b.contasReceber.map((v, i) => v + b.estoques[i] - b.fornecedores[i]);
  const divida = b.emprestimosCP.map((v, i) => v + b.emprestimosLP[i]);
  const capexInf = d.complementos?.capex;
  const out = [];
  for (let i = 1; i < n; i++) {
    const depr = Math.abs(d.dre.depreciacao[i]);
    const dCR = -(b.contasReceber[i] - b.contasReceber[i - 1]);
    const dEst = -(b.estoques[i] - b.estoques[i - 1]);
    const dForn = b.fornecedores[i] - b.fornecedores[i - 1];
    const fco = d.dre.lucroLiquido[i] + depr - (ncg[i] - ncg[i - 1]);
    const capexInformado = capexInf?.[i];
    const capex = capexInformado ?? Math.max(0, b.ativoNaoCirculante[i] - b.ativoNaoCirculante[i - 1] + depr);
    const juros = d.dre.resultadoFinanceiro[i];
    const varDivida = divida[i] - divida[i - 1];
    out.push({ ano: d.anos[i], fco, capex, capexEstimado: capexInformado == null, juros, varDivida, financiamento: varDivida + juros, dCR, dEst, dForn, receita: d.dre.receitaLiquida[i], lucro: d.dre.lucroLiquido[i] });
  }
  return out;
}

/** Laudo "Três demonstrações, uma história": DRE (resultado), BP (estrutura) e DFC (caixa). */
export function montarLaudoTres(d: DadosImportados, moeda = "R$"): LaudoTres {
  const n = d.anos.length, u = n - 1;
  const m = (v: number) => `${moeda} ${fmtNum(v)}`;
  const c = d.complementos ?? {};
  const dre = d.dre;
  const rl = dre.receitaLiquida;
  const cagr = rl[0] > 0 && rl[u] > 0 ? Math.pow(rl[u] / rl[0], 1 / u) - 1 : NaN;
  const yoy = safeDiv(rl[u] - rl[u - 1], Math.abs(rl[u - 1]));
  const mgE = dre.ebitda.map((v, i) => safeDiv(v, rl[i]));

  // ---------- DRE ----------
  const itensDre: ItemLaudo[] = [];
  const pesoDed = safeDiv(Math.abs(dre.deducoes[u]), dre.receitaBruta[u]);
  itensDre.push({
    pergunta: "Composição e crescimento da receita",
    resposta: `${fmtPct(yoy)} no último ano · CAGR ${fmtPct(cagr)}`,
    sinal: yoy < 0 ? "critico" : yoy < d.premissas.ipca ? "atencao" : "bom",
    texto: `A receita líquida foi de ${m(rl[0])} para ${m(rl[u])}. Deduções consomem ${fmtPct(pesoDed)} da receita bruta.${yoy < d.premissas.ipca ? " O crescimento ficou abaixo da inflação: em termos reais, a empresa vende menos." : ""}`,
  });
  if (c.crescimentoMercado != null) {
    const dif = yoy - c.crescimentoMercado;
    itensDre.push({ pergunta: "Crescimento médio do mercado", resposta: `Mercado ${fmtPct(c.crescimentoMercado)} · empresa ${fmtPct(yoy)}`, sinal: dif >= 0 ? "bom" : dif >= -0.03 ? "atencao" : "critico", texto: dif >= 0 ? `A empresa cresce ${pp(dif)} acima do mercado e está ganhando espaço.` : `A empresa cresce ${pp(-dif)} abaixo do mercado: está perdendo espaço para concorrentes.` });
  } else itensDre.push({ pergunta: "Crescimento médio do mercado", resposta: "Não informado", sinal: "info", texto: "Preencha na aba Complementos da planilha para comparar com o setor." });
  itensDre.push(c.marketShare != null
    ? { pergunta: "Market share da empresa", resposta: fmtPct(c.marketShare), sinal: "info", texto: `A empresa detém ${fmtPct(c.marketShare)} do mercado em que atua.` }
    : { pergunta: "Market share da empresa", resposta: "Não informado", sinal: "info", texto: "Preencha na aba Complementos da planilha." });
  const dMg = mgE[u] - mgE[0];
  itensDre.push({ pergunta: "Evolução da margem EBITDA", resposta: `de ${fmtPct(mgE[0])} para ${fmtPct(mgE[u])}`, sinal: dMg >= 0 ? "bom" : dMg >= -0.02 ? "atencao" : "critico", texto: dMg >= 0 ? `A margem subiu ${pp(dMg)}: a operação ficou mais eficiente.` : `A margem caiu ${pp(-dMg)}: custos cresceram mais que a receita.` });
  const contas: [string, number][] = [["CMV", dre.cmv[u]], ["Deduções", dre.deducoes[u]], ["Impostos sobre o lucro", dre.impostos[u]], ["Resultado financeiro", dre.resultadoFinanceiro[u]]];
  const extras = (d.contasExtrasDre ?? []).filter((e) => e.contaPai === "despOperacionais");
  const somaExtras = extras.reduce((s, e) => s + e.valores[u], 0);
  extras.forEach((e) => contas.push([e.nome, e.valores[u]]));
  contas.push([extras.length ? "Demais despesas operacionais" : "Despesas operacionais", dre.despOperacionais[u] - somaExtras]);
  const custos = contas.filter(([, v]) => v < 0).sort((a, b) => a[1] - b[1]);
  const [maior, seg] = custos;
  itensDre.push({ pergunta: "Custo ou despesa de maior impacto", resposta: maior ? `${maior[0]} · ${fmtPct(safeDiv(-maior[1], rl[u]))} da receita` : "—", sinal: "info", texto: maior ? `${maior[0]} é a linha que mais pesa (${m(-maior[1])})${seg ? `, seguida de ${seg[0]} (${fmtPct(safeDiv(-seg[1], rl[u]))} da receita)` : ""}. É onde qualquer ganho de eficiência tem mais efeito.` : "Sem custos relevantes." });
  if (c.margemEbitdaSetor != null) {
    const dif = mgE[u] - c.margemEbitdaSetor;
    itensDre.push({ pergunta: "Margem em linha com o mercado?", resposta: `Empresa ${fmtPct(mgE[u])} · setor ${fmtPct(c.margemEbitdaSetor)}`, sinal: dif >= 0 ? "bom" : dif >= -0.03 ? "atencao" : "critico", texto: dif >= 0 ? `A margem está ${pp(dif)} acima da média do setor.` : `A margem está ${pp(-dif)} abaixo da média do setor.` });
  } else itensDre.push({ pergunta: "Margem em linha com o mercado?", resposta: "Não informado", sinal: "info", texto: "Informe a margem EBITDA do setor na aba Complementos." });
  itensDre.push({ pergunta: "Regime de tributação", resposta: c.regimeTributario || "Não informado", sinal: "info", texto: `Impostos sobre vendas e lucro somam ${fmtPct(safeDiv(Math.abs(dre.deducoes[u]) + Math.abs(dre.impostos[u]), dre.receitaBruta[u]))} da receita bruta.${c.regimeTributario ? "" : " Informe o regime na aba Complementos."}` });

  const pt = partesDe(d);
  const capitulos: CapituloLaudo[] = pt.dre ? [{ sigla: "DRE", titulo: "Demonstração do Resultado", tema: "Resultado", pergunta: "A empresa dá lucro?", sinal: pior(itensDre.map((i) => i.sinal)), itens: itensDre }] : [];
  const requerDre = (it: ItemLaudo): ItemLaudo => ({ pergunta: it.pergunta, resposta: "Requer a DRE", sinal: "info", texto: "Importe a DRE para calcular este ponto." });

  // ---------- BP e DFC ----------
  const b = d.balanco;
  let fluxo: LaudoTres["fluxo"] = [];
  if (b && pt.balanco) {
    const div = b.emprestimosCP[u] + b.emprestimosLP[u];
    const dl = div - b.caixa[u];
    const dlE = dre.ebitda[u] > 0 ? dl / dre.ebitda[u] : NaN;
    const divMedia = (div + b.emprestimosCP[u - 1] + b.emprestimosLP[u - 1]) / 2;
    const custoImpl = safeDiv(Math.abs(dre.resultadoFinanceiro[u]), divMedia);
    const ncg = b.contasReceber[u] + b.estoques[u] - b.fornecedores[u];
    const pmr = safeDiv(b.contasReceber[u] * 365, rl[u]);
    const pme = safeDiv(b.estoques[u] * 365, Math.abs(dre.cmv[u]));
    const pmp = safeDiv(b.fornecedores[u] * 365, Math.abs(dre.cmv[u]));
    const ciclo = pmr + pme - pmp;
    const lc = safeDiv(b.ativoCirculante[u], b.passivoCirculante[u]);
    const ls = safeDiv(b.ativoCirculante[u] - b.estoques[u], b.passivoCirculante[u]);
    const lg = safeDiv(b.ativoCirculante[u], b.passivoCirculante[u] + b.passivoNaoCirculante[u]);
    const itensBp: ItemLaudo[] = [
      { pergunta: "Qual a dívida total?", resposta: m(div), sinal: faixa(safeDiv(div, b.patrimonioLiquido[u]), 0.5, 1, false), texto: `Empréstimos de curto (${m(b.emprestimosCP[u])}) e longo prazo (${m(b.emprestimosLP[u])}) equivalem a ${fmtPct(safeDiv(div, b.patrimonioLiquido[u]))} do patrimônio líquido.` },
      { pergunta: "Qual a dívida líquida / EBITDA?", resposta: isFinite(dlE) ? fmtMult(dlE) : "EBITDA negativo", sinal: isFinite(dlE) ? faixa(dlE, 2, 3.5, false) : "critico", texto: dl <= 0 ? "O caixa supera a dívida: a empresa tem caixa líquido." : isFinite(dlE) ? `Com o EBITDA atual, a empresa levaria ${fmtNum(dlE, 1)} anos para quitar a dívida líquida (${m(dl)}). Até 2x é confortável; acima de 3,5x preocupa.` : "Sem geração operacional, a dívida não tem como ser paga pela operação." },
      { pergunta: "Qual o custo da dívida?", resposta: `${fmtPct(custoImpl)} implícito · ${fmtPct(d.premissas.custoDivida)} informado`, sinal: faixa(custoImpl - d.premissas.selic, 0.03, 0.08, false), texto: `O custo implícito (despesa financeira ÷ dívida média) comparado à Selic de ${fmtPct(d.premissas.selic)} indica se a empresa capta caro.` },
      { pergunta: "Qual a necessidade de capital de giro?", resposta: `${m(ncg)} · ${fmtPct(safeDiv(ncg, rl[u]))} da receita`, sinal: faixa(safeDiv(ncg, rl[u]), 0.15, 0.3, false), texto: "É o dinheiro preso em clientes e estoques que os fornecedores não financiam. Quanto maior, mais caixa a operação consome para crescer." },
      { pergunta: "Prazos médios de recebimento, pagamento e estoque", resposta: `PMR ${fmtNum(pmr)}d · PME ${fmtNum(pme)}d · PMP ${fmtNum(pmp)}d`, sinal: faixa(ciclo, 60, 120, false), texto: `Ciclo financeiro de ${fmtNum(ciclo)} dias: é o tempo entre pagar o fornecedor e receber do cliente.` },
      { pergunta: "Liquidez geral, corrente e seca", resposta: `Geral ${fmtNum(lg, 2)} · Corrente ${fmtNum(lc, 2)} · Seca ${fmtNum(ls, 2)}`, sinal: faixa(lc, 1.2, 1), texto: `Para cada R$ 1 de dívida de curto prazo, há R$ ${fmtNum(lc, 2)} em ativos de curto prazo (R$ ${fmtNum(ls, 2)} sem contar estoques). Liquidez geral considera o ativo circulante sobre todo o passivo exigível.` },
    ];
    const itensBpOk = pt.dre ? itensBp : itensBp.map((it, i) => ([1, 2, 3, 4].includes(i) ? requerDre(it) : it));
    capitulos.push({ sigla: "BP", titulo: "Balanço Patrimonial", tema: "Estrutura", pergunta: "Ela aguenta a dívida?", sinal: pior(itensBpOk.map((i) => i.sinal)), itens: itensBpOk });
  }
  if (d.dfc && pt.dfc) {
    const f = d.dfc;
    const idx = d.anos.map((_, i) => i).filter((i) => f.fco[i] || f.fci[i] || f.fcf[i] || f.capex[i]);
    const uu = idx.length ? idx[idx.length - 1]! : u;
    fluxo = idx.map((i) => ({ ano: d.anos[i]!, fco: f.fco[i]!, capex: f.capex[i]!, financiamento: f.fcf[i]! }));
    const fonte = f.fonte === "ofx" ? "extrato bancário (OFX)" : "planilha DFC";
    const capexTot = idx.reduce((s2, i) => s2 + (f.capex[i] || Math.max(0, -f.fci[i]!)), 0);
    const recTot = idx.reduce((s2, i) => s2 + rl[i]!, 0);
    const mFco = pt.dre ? safeDiv(f.fco[uu]!, rl[uu]!) : NaN;
    const conv = pt.dre ? safeDiv(f.fco[uu]!, dre.lucroLiquido[uu]!) : NaN;
    const comp: [string, number][] = [["Operação", f.fco[uu]!], ["Investimentos", f.fci[uu]!], ["Financiamento", f.fcf[uu]!]];
    const pesam = comp.filter(([, v]) => v < 0).sort((a, b2) => a[1] - b2[1]);
    const itensDfc: ItemLaudo[] = [
      pt.dre
        ? { pergunta: "Qual a margem FCO / receita líquida?", resposta: `${fmtPct(mFco)} · conversão do lucro ${fmtPct(conv)}`, sinal: faixa(mFco, 0.1, 0), texto: `A operação gerou ${m(f.fco[uu]!)} de caixa em ${d.anos[uu]} (fonte: ${fonte}). ${conv >= 0.8 ? "O lucro está virando caixa." : "Boa parte do lucro não virou caixa."}` }
        : { pergunta: "Quanto caixa a operação gerou?", resposta: m(f.fco[uu]!), sinal: f.fco[uu]! > 0 ? "bom" : "critico", texto: `Fonte: ${fonte}. ${f.fco[uu]! > 0 ? "A operação se paga e sobra caixa." : "A operação consome caixa."} Importe a DRE para comparar com a receita e o lucro.` },
      { pergunta: "Como foi o capex histórico? É relevante?", resposta: `${m(capexTot)} em ${idx.length} ano(s)${pt.dre ? ` · ${fmtPct(safeDiv(capexTot, recTot))} da receita` : ""}`, sinal: "info", texto: pt.dre ? (safeDiv(capexTot, recTot) > 0.05 ? "É relevante: investimentos pesam no caixa." : "É baixo em relação à receita.") : "Valores informados na DFC." },
      { pergunta: "Quanto caixa o financiamento consome?", resposta: m(-f.fcf[uu]!), sinal: f.fcf[uu]! >= 0 ? "atencao" : faixa(safeDiv(-f.fcf[uu]!, f.fco[uu]!), 0.3, 0.6, false), texto: f.fcf[uu]! >= 0 ? "O financiamento trouxe caixa: a empresa captou mais do que pagou de dívidas, juros e retiradas." : "Pagamentos de dívidas, juros e retiradas consumiram parte do caixa gerado." },
      { pergunta: "Quais linhas mais pesam na geração de caixa?", resposta: pesam.map(([n2]) => n2).join(" e ") || "Nenhuma relevante", sinal: "info", texto: comp.map(([n2, v]) => `${n2}: ${m(v)}`).join("; ") + "." },
    ];
    capitulos.push({ sigla: "DFC", titulo: "Fluxo de Caixa", tema: "Caixa", pergunta: "O lucro vira caixa?", sinal: pior(itensDfc.map((i) => i.sinal)), itens: itensDfc });
  } else if (b && pt.balanco && pt.dre) {

    const fl = fluxoLaudo(d);
    fluxo = fl.map((f) => ({ ano: f.ano, fco: f.fco, capex: f.capex, financiamento: f.financiamento }));
    const ul = fl[fl.length - 1];
    const mFco = safeDiv(ul.fco, ul.receita);
    const conv = safeDiv(ul.fco, ul.lucro);
    const capexRl = safeDiv(fl.reduce((s, f) => s + f.capex, 0), fl.reduce((s, f) => s + f.receita, 0));
    const consumo = safeDiv(-ul.financiamento, ul.fco);
    const linhas: [string, number][] = [["Aumento de contas a receber", ul.dCR], ["Aumento de estoques", ul.dEst], ["Redução de fornecedores", ul.dForn], ["Capex", -ul.capex], ["Juros", ul.juros], ["Amortização de dívida", Math.min(0, ul.varDivida)]];
    const pesam = linhas.filter(([, v]) => v < 0).sort((a, b) => a[1] - b[1]).slice(0, 2);
    const itensDfc: ItemLaudo[] = [
      { pergunta: "Qual a margem FCO / receita líquida?", resposta: `${fmtPct(mFco)} · conversão do lucro ${fmtPct(conv)}`, sinal: faixa(mFco, 0.1, 0), texto: `A operação gerou ${m(ul.fco)} de caixa. ${conv >= 0.8 ? "O lucro está virando caixa." : "Boa parte do lucro ficou presa no capital de giro e não virou caixa."}` },
      { pergunta: "Como foi o capex histórico? É relevante?", resposta: `${m(fl.reduce((s, f) => s + f.capex, 0))} em ${fl.length} anos · ${fmtPct(capexRl)} da receita`, sinal: "info", estimado: fl.some((f) => f.capexEstimado), texto: `${capexRl > 0.05 ? "É relevante: investimentos pesam no caixa." : "É baixo em relação à receita."}${fl.some((f) => f.capexEstimado) ? " Estimado pela variação do ativo não circulante mais depreciação; informe o capex real na aba Complementos." : ""}` },
      { pergunta: "Quanto caixa o financiamento consome?", resposta: `${m(-ul.financiamento)}${ul.fco > 0 && ul.financiamento < 0 ? ` · ${fmtPct(consumo)} do FCO` : ""}`, sinal: ul.financiamento >= 0 ? (ul.varDivida > 0 ? "atencao" : "bom") : faixa(consumo, 0.3, 0.6, false), texto: ul.financiamento >= 0 ? (ul.varDivida > 0 ? `A empresa captou mais dívida (${m(ul.varDivida)}) do que pagou de juros: o caixa está sendo reforçado por empréstimos.` : "O financiamento não consumiu caixa no período.") : `Juros (${m(-ul.juros)}) e amortizações (${m(Math.max(0, -ul.varDivida))}) consumiram parte do caixa gerado.` },
      { pergunta: "Quais linhas mais pesam na geração de caixa?", resposta: pesam.map(([nome]) => nome).join(" e ") || "Nenhuma relevante", sinal: "info", texto: pesam.length ? pesam.map(([nome, v]) => `${nome}: ${m(-v)}`).join("; ") + "." : "Nenhuma linha reduziu o caixa de forma relevante." },
    ];
    capitulos.push({ sigla: "DFC", titulo: "Fluxo de Caixa", tema: "Caixa", pergunta: "O lucro vira caixa?", sinal: pior(itensDfc.map((i) => i.sinal)), itens: itensDfc });
  }

  // ---------- Conclusão ----------
  const conclusao: string[] = [];
  const faltando = [!pt.dre && "DRE", !pt.balanco && "Balanço Patrimonial", !pt.dfc && !(pt.dre && pt.balanco) && "Fluxo de Caixa"].filter((x): x is string => !!x);
  if (faltando.length) conclusao.push(`Laudo parcial: ${faltando.join(", ")} não ${faltando.length > 1 ? "foram importados" : "foi importado"}; as conclusões abaixo valem só para o que foi analisado.`);
  const lucro = dre.lucroLiquido[u];
  if (pt.dre) conclusao.push(lucro > 0 ? `A empresa dá lucro: ${m(lucro)} no último ano (${fmtPct(safeDiv(lucro, rl[u]))} da receita).` : `A empresa não dá lucro: prejuízo de ${m(-lucro)} no último ano.`);
  const bp = capitulos.find((x) => x.sigla === "BP");
  const dfc = capitulos.find((x) => x.sigla === "DFC");
  if (bp) conclusao.push(bp.sinal === "bom" ? "A estrutura de capital é saudável e aguenta a dívida atual." : bp.sinal === "atencao" ? "A estrutura aguenta a dívida, mas com pontos de atenção." : "A estrutura está pressionada: a dívida exige atenção imediata.");
  if (dfc) conclusao.push(dfc.sinal === "bom" ? "O lucro está virando caixa de forma consistente." : "O lucro não está virando caixa na mesma proporção.");
  if (pt.dre && lucro > 0 && dfc && dfc.sinal !== "bom") conclusao.push("Olhando só a DRE, a empresa parece bem; o fluxo de caixa mostra onde o dinheiro está ficando preso.");
  else if (bp && bp.sinal === "critico" && pt.dre && capitulos[0]!.sinal !== "critico") conclusao.push("O resultado esconde o problema que está no balanço: a dívida.");
  else if (!faltando.length) conclusao.push("Olhar uma só demonstração esconde o problema que está na outra; aqui as três contam a mesma história.");
  return { ano: d.anos[u], capitulos, conclusao, fluxo, faltando };
}
