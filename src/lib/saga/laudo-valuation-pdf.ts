import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { DadosImportados, Empresa } from "./types";
import { fmtNum, fmtPct } from "./formatters";
import { calcularValuation, calcularWACC, detalharProjecaoFCFF, sensibilidade } from "./calculations";

export interface OpcoesLaudo {
  nomeArquivo: string;
  responsavel?: string;
  observacoes?: string;
}

const NAVY: [number, number, number] = [42, 53, 102];
const CORAL: [number, number, number] = [232, 110, 90];
const CINZA: [number, number, number] = [100, 110, 125];
const FUNDO: [number, number, number] = [244, 245, 250];

/** Laudo didático do Valuation: só lê resultados de calcularValuation (sem recalcular por conta própria). */
export function gerarLaudoValuation(dados: DadosImportados, empresa: Empresa | null, op: OpcoesLaudo) {
  const v = calcularValuation(dados);
  const p = dados.premissas;
  const det = detalharProjecaoFCFF(dados, p.crescimentoProj);
  const sens = sensibilidade(dados);
  const moeda = empresa?.moeda ?? "R$";
  const nome = empresa?.nome || "Empresa analisada";
  const m = (n: number) => `${moeda} ${fmtNum(n)}`;
  const ke = p.rf + p.beta * p.erp;
  const kd = p.custoDivida * (1 - p.aliquotaIR);
  const wacc = calcularWACC(p);

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210, H = 297, M = 18, CW = W - 2 * M;
  let y = 0;

  const novaPagina = () => { doc.addPage(); y = 22; };
  const espaco = (h: number) => { if (y + h > H - 20) novaPagina(); };
  const titulo = (n: string, t: string) => {
    espaco(30);
    doc.setFillColor(...NAVY); doc.roundedRect(M, y, 9, 9, 2, 2, "F");
    doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(11);
    doc.text(n, M + 4.5, y + 6.2, { align: "center" });
    doc.setTextColor(...NAVY); doc.setFontSize(14); doc.text(t, M + 13, y + 6.8);
    y += 14;
  };
  const texto = (t: string, size = 10, cor: [number, number, number] = [40, 40, 50]) => {
    doc.setFont("helvetica", "normal"); doc.setFontSize(size); doc.setTextColor(...cor);
    const linhas = doc.splitTextToSize(t, CW) as string[];
    espaco(linhas.length * size * 0.45 + 2);
    doc.text(linhas, M, y); y += linhas.length * size * 0.45 + 3;
  };
  const caixa = (rotulo: string, t: string, cor: [number, number, number] = NAVY) => {
    doc.setFontSize(9.5);
    const linhas = doc.splitTextToSize(t, CW - 10) as string[];
    const h = linhas.length * 4.3 + 11;
    espaco(h + 3);
    doc.setFillColor(...FUNDO); doc.roundedRect(M, y, CW, h, 2, 2, "F");
    doc.setFillColor(...cor); doc.rect(M, y, 1.5, h, "F");
    doc.setFont("helvetica", "bold"); doc.setTextColor(...cor); doc.text(rotulo, M + 5, y + 6);
    doc.setFont("helvetica", "normal"); doc.setTextColor(50, 50, 60); doc.text(linhas, M + 5, y + 11);
    y += h + 4;
  };
  const formula = (f: string) => {
    espaco(12);
    doc.setDrawColor(...NAVY); doc.setLineWidth(0.3); doc.roundedRect(M + 15, y, CW - 30, 10, 2, 2, "S");
    doc.setFont("courier", "bold"); doc.setFontSize(10.5); doc.setTextColor(...NAVY);
    doc.text(f, W / 2, y + 6.5, { align: "center" }); y += 14;
  };
  const tabela = (head: string[], body: (string | number)[][], destaqueUltima = false) => {
    autoTable(doc, {
      startY: y, head: [head], body: body.map((r) => r.map(String)), margin: { left: M, right: M },
      theme: "grid", styles: { fontSize: 9, cellPadding: 2, lineColor: [225, 228, 235] },
      headStyles: { fillColor: NAVY, textColor: 255 },
      columnStyles: Object.fromEntries(head.map((_, i) => [i, { halign: i === 0 ? "left" : "right" }])),
      didParseCell: (c) => { if (destaqueUltima && c.section === "body" && c.row.index === body.length - 1) { c.cell.styles.fontStyle = "bold"; c.cell.styles.fillColor = FUNDO; } },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  };

  // ===== Capa =====
  doc.setFillColor(...NAVY); doc.rect(0, 0, W, 120, "F");
  doc.setTextColor(255); doc.setFont("helvetica", "normal"); doc.setFontSize(11);
  doc.text("LAUDO DE AVALIAÇÃO ECONÔMICA", M, 40);
  doc.setFont("helvetica", "bold"); doc.setFontSize(26);
  doc.text(doc.splitTextToSize(nome, CW) as string[], M, 56);
  doc.setFont("helvetica", "normal"); doc.setFontSize(12);
  doc.text("Quanto vale a sua empresa — explicado passo a passo", M, 84);
  doc.setFontSize(10);
  doc.text(`Método: Fluxo de Caixa Descontado (DCF) · Ano-base ${det.anoBase}`, M, 94);
  if (empresa?.setor) doc.text(`Setor: ${empresa.setor}`, M, 101);

  y = 140;
  doc.setTextColor(...CINZA); doc.setFontSize(10); doc.text("VALOR ESTIMADO DA EMPRESA PARA OS SÓCIOS (EQUITY VALUE)", M, y);
  doc.setTextColor(...CORAL); doc.setFont("helvetica", "bold"); doc.setFontSize(30); doc.text(m(v.equity), M, y + 14);
  y += 26;
  const kpis: [string, string][] = [["Enterprise Value", m(v.ev)], ["WACC (taxa de desconto)", fmtPct(v.wacc)], ["Crescimento perpétuo (g)", fmtPct(v.g)]];
  const kw = (CW - 8) / 3;
  kpis.forEach(([r, val], i) => {
    const x = M + i * (kw + 4);
    doc.setFillColor(...FUNDO); doc.roundedRect(x, y, kw, 22, 2, 2, "F");
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...CINZA); doc.text(r, x + 4, y + 7);
    doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.setTextColor(...NAVY); doc.text(val, x + 4, y + 16);
  });
  y += 32;
  if (op.observacoes?.trim()) caixa("Observações", op.observacoes.trim());
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...CINZA);
  doc.text(`Emitido em ${new Date().toLocaleDateString("pt-BR")}${op.responsavel ? ` · Responsável: ${op.responsavel}` : ""}`, M, H - 25);

  // ===== Como ler =====
  novaPagina();
  titulo("i", "Como ler este laudo");
  texto("Este documento estima quanto a sua empresa vale hoje, com base no dinheiro que ela deve gerar no futuro. A lógica é simples: uma empresa vale o caixa que ela vai colocar no bolso dos seus donos ao longo do tempo, trazido para valores de hoje.");
  texto("Dinheiro futuro vale menos que dinheiro de hoje — por causa da inflação, do risco e das alternativas de investimento. Por isso, cada real projetado é \"descontado\" por uma taxa (o WACC). Seguimos 7 passos:");
  ["1. Ponto de partida: o último ano real da empresa", "2. Projeção das vendas e do lucro para 5 anos", "3. Transformar lucro em caixa livre (FCFF)", "4. Definir a taxa de desconto (WACC)", "5. Trazer os fluxos a valor presente (VPL)", "6. Calcular o valor após o 5º ano (perpetuidade)", "7. Do valor da empresa ao valor dos sócios"].forEach((t) => texto(t, 10, NAVY));
  caixa("Glossário rápido", "EBIT: lucro da operação antes de juros e impostos. FCFF: caixa livre que sobra depois de impostos, investimentos e capital de giro. WACC: retorno mínimo exigido por sócios e credores. Enterprise Value: valor do negócio como um todo. Equity Value: o que sobra para os sócios depois de pagar as dívidas.");

  // ===== Passo 1 =====
  titulo("1", "Ponto de partida");
  texto(`Usamos ${det.anoBase} como base. Nesse ano a empresa teve receita líquida de ${m(det.rlBase)} e lucro operacional (EBIT) de ${m(det.ebitBase)}. Ou seja, de cada ${moeda} 100 vendidos, sobraram ${moeda} ${fmtNum(det.margem * 100, 1)} de lucro operacional.`);
  formula(`Margem EBIT = EBIT ÷ Receita = ${fmtPct(det.margem)}`);
  caixa("Por que isso importa", "Essa margem é mantida na projeção. Se a empresa conseguir melhorá-la, o valor sobe — é uma das alavancas mais fortes do valuation.");

  // ===== Passo 2 =====
  titulo("2", "Projeção para 5 anos");
  texto(`Projetamos as vendas crescendo ${fmtPct(p.crescimentoProj)} ao ano, mantendo a margem de ${fmtPct(det.margem)}.`);
  tabela(["Ano", "Receita", "EBIT", "Imposto", "Lucro operacional líquido"], det.linhas.map((l) => [l.ano, m(l.receita), m(l.ebit), m(-l.imposto), m(l.nopat)]));

  // ===== Passo 3 =====
  titulo("3", "Do lucro ao caixa livre (FCFF)");
  texto("Lucro não é caixa. Somamos a depreciação (despesa que não sai do caixa) e descontamos os investimentos em máquinas e estrutura (Capex) e o dinheiro que fica preso em estoques e clientes (capital de giro).");
  formula("FCFF = EBIT×(1−IR) + Depreciação − Capex − ΔCapital de giro");
  tabela(["Ano", "Lucro op. líquido", "(+) Depreciação", "(−) Capex", "(−) Δ Giro", "FCFF"], det.linhas.map((l) => [l.ano, m(l.nopat), m(l.depr), m(-l.capex), m(-l.deltaCG), m(l.fcff)]));

  // ===== Passo 4 =====
  titulo("4", "A taxa de desconto (WACC)");
  texto("O WACC é o retorno mínimo que o negócio precisa entregar para remunerar quem financia a empresa: os sócios (capital próprio) e os bancos (dívida).");
  tabela(["Componente", "Valor"], [
    ["Taxa livre de risco (Rf)", fmtPct(p.rf)], ["Beta (risco do setor)", fmtNum(p.beta, 2)], ["Prêmio de risco de mercado (ERP)", fmtPct(p.erp)],
    ["Custo do capital próprio (Ke = Rf + β×ERP)", fmtPct(ke)], ["Custo da dívida após IR (Kd×(1−IR))", fmtPct(kd)],
    ["Dívida total", m(p.dividaTotal)], ["Capital próprio (mercado)", m(p.equityMercado)], ["WACC", fmtPct(wacc)],
  ], true);
  formula("WACC = E/(D+E)×Ke + D/(D+E)×Kd×(1−IR)");
  caixa("Em linguagem simples", `Cada ${moeda} 100 que a empresa gerar daqui a um ano valem hoje cerca de ${moeda} ${fmtNum(100 / (1 + v.wacc), 2)}. Quanto maior o risco, maior o WACC e menor o valor.`);

  // ===== Passo 5 =====
  titulo("5", "Trazendo a valor presente (VPL)");
  formula("VPt = FCFFt ÷ (1 + WACC)^t     VPL = Σ VPt");
  tabela(["Ano", "FCFF", "Fator de desconto", "Valor presente"], [
    ...v.anos.map((a, i) => [a, m(v.fcff[i]), fmtNum(1 / Math.pow(1 + v.wacc, i + 1), 4), m(v.vp[i])]),
    ["Soma (VPL)", "", "", m(v.vpSum)],
  ], true);

  // ===== Passo 6 =====
  titulo("6", "O valor após o 5º ano (perpetuidade)");
  texto(`A empresa não acaba no 5º ano. Supomos que, a partir daí, o caixa cresça ${fmtPct(v.g)} ao ano para sempre (próximo à inflação de longo prazo).`);
  formula("VT = FCFF5 × (1 + g) ÷ (WACC − g)");
  texto(`Valor terminal no ano 5: ${m(v.vt)}. Trazido para hoje: ${m(v.vpVt)}.`);
  const peso = v.ev ? v.vpVt / v.ev : 0;
  caixa("Atenção", `A perpetuidade representa ${fmtPct(peso)} do valor da empresa. É normal ser a maior parte, mas mostra o quanto o resultado depende da continuidade do negócio no longo prazo.`, CORAL);

  // ===== Passo 7 =====
  titulo("7", "Do valor da empresa ao valor dos sócios");
  tabela(["Etapa", "Valor"], [
    ["VP dos fluxos (5 anos)", m(v.vpSum)], ["(+) VP da perpetuidade", m(v.vpVt)], ["(=) Enterprise Value", m(v.ev)],
    ["(+) Caixa disponível", m(v.caixa)], ["(−) Dívida", m(-v.divida)], ["(=) Equity Value", m(v.equity)],
  ], true);
  // gráfico de barras simples da ponte
  espaco(70);
  const itens: [string, number, [number, number, number]][] = [["VP FCFF", v.vpSum, NAVY], ["VP Perpet.", v.vpVt, [120, 132, 200]], ["EV", v.ev, NAVY], ["Caixa", v.caixa, [90, 170, 140]], ["Dívida", -v.divida, CORAL], ["Equity", v.equity, CORAL]];
  const maxV = Math.max(...itens.map((i) => Math.abs(i[1])), 1);
  const gh = 50, base = y + gh, bw = CW / itens.length - 6;
  itens.forEach(([r, val, cor], i) => {
    const h = (Math.abs(val) / maxV) * (gh - 8);
    const x = M + i * (bw + 6) + 3;
    doc.setFillColor(...cor); doc.rect(x, base - h, bw, h, "F");
    doc.setFontSize(7.5); doc.setTextColor(...CINZA); doc.text(r, x + bw / 2, base + 4, { align: "center" });
    doc.setTextColor(40); doc.text(fmtNum(val), x + bw / 2, base - h - 1.5, { align: "center" });
  });
  y = base + 12;

  // ===== Sensibilidade =====
  titulo("+", "E se as premissas mudarem?");
  texto("A tabela mostra o Equity Value para combinações de WACC (linhas) e crescimento perpétuo g (colunas). O centro é o cenário-base. Use-a para entender uma faixa razoável de valor, em vez de um número único.");
  tabela(["WACC \\ g", ...sens.gs.map((g) => fmtPct(g))], sens.waccs.map((w, i) => [fmtPct(w), ...sens.matriz[i].map((x) => fmtNum(x))]));
  const flat = sens.matriz.flat();
  caixa("Faixa de valor", `Com variações moderadas nas premissas, o valor para os sócios fica entre ${m(Math.min(...flat))} e ${m(Math.max(...flat))}.`);

  // ===== Conclusão =====
  titulo("C", "Conclusão e como aumentar o valor");
  texto(`Com base nos dados apresentados e nas premissas adotadas, estimamos o valor da ${nome} para os sócios em ${m(v.equity)}, com Enterprise Value de ${m(v.ev)}.`);
  caixa("Alavancas para o empresário", "• Melhorar a margem operacional (preços, custos, mix).\n• Crescer vendas de forma consistente.\n• Reduzir capital preso em estoques e prazos de clientes.\n• Diminuir riscos e dívidas caras, reduzindo o WACC.");
  texto("Este laudo é uma estimativa baseada em projeções e premissas informadas; resultados reais podem diferir. Não constitui garantia de preço em negociação.", 8.5, CINZA);
  if (op.responsavel) { espaco(25); y += 12; doc.setDrawColor(...CINZA); doc.line(M, y, M + 70, y); texto(op.responsavel, 9, CINZA); }

  // rodapé
  const total = doc.getNumberOfPages();
  for (let i = 2; i <= total; i++) {
    doc.setPage(i);
    doc.setFontSize(8); doc.setTextColor(...CINZA); doc.setFont("helvetica", "normal");
    doc.text(`Laudo de Valuation · ${nome}`, M, H - 10);
    doc.text(`Página ${i} de ${total} · ${new Date().toLocaleString("pt-BR")}`, W - M, H - 10, { align: "right" });
  }
  doc.save(`${op.nomeArquivo.replace(/\.pdf$/i, "") || "laudo-valuation"}.pdf`);
}
