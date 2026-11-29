import { porMarketplace, porProduto, resultado, type Contexto, type DespesaFixa, type Resultado, type Venda } from "./engine";
import { brl, num, pct, rotuloMes } from "./format";

interface Entrada { cliente: string; competencia: string; meses: string[]; vendas: Venda[]; despesas: DespesaFixa[]; ctx: Contexto; empresas: Array<{ id: string; nome: string }> }
const NAVY = "0D1B3E", NAVY2 = "1A2F5C", OURO = "D4A017", VERDE = "15803D", VERM = "B91C1C";
const corMkt: Record<string, string> = { "Mercado Livre": "F5C400", Shopee: "EE4D2D", Amazon: "232F3E", "TikTok Shop": "25F4EE", Magalu: "0086FF" };
const cor = (m: string, i: number) => corMkt[m] ?? ["7C3AED", "0891B2", "65A30D", "DB2777", "EA580C", "475569"][i % 6]!;
const corte = (s: string, n = 60) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export async function gerarPptx(e: Entrada) {
  const { default: Pptx } = await import("pptxgenjs");
  const p = new Pptx(); p.layout = "LAYOUT_WIDE"; // 13.33 x 7.5
  const titulo = (s: ReturnType<typeof p.addSlide>, t: string) => {
    s.addShape("rect", { x: 0, y: 0, w: 13.33, h: 0.8, fill: { color: NAVY } });
    s.addText(t, { x: 0.4, y: 0.1, w: 12.5, h: 0.6, color: "FFFFFF", fontSize: 22, bold: true, fontFace: "Calibri" });
    s.addText(`${e.cliente} · ${e.competencia}`, { x: 0.4, y: 7.05, w: 12.5, h: 0.3, fontSize: 9, color: "64748B" });
  };
  const tot = resultado(e.vendas, e.despesas, e.ctx, null, e.meses);

  // 1. Capa
  const capa = p.addSlide(); capa.background = { color: NAVY };
  capa.addShape("rect", { x: 0.6, y: 3.55, w: 2.2, h: 0.08, fill: { color: OURO } });
  capa.addText(`DIAGNÓSTICO EMPRESARIAL ${e.cliente.toUpperCase()}, ${e.competencia.toUpperCase()}`, { x: 0.6, y: 1.8, w: 12, h: 1.6, fontSize: 36, bold: true, color: "FFFFFF", fontFace: "Calibri" });
  capa.addText("DRE Gerencial de marketplaces · Saga Mini", { x: 0.6, y: 3.8, w: 12, h: 0.5, fontSize: 16, color: "CBD5E1" });

  // 2. KPIs
  const k = p.addSlide(); titulo(k, "Indicadores do período");
  const cards: Array<[string, string, string?]> = [
    ["Faturamento", brl(tot.faturamento)], ["Receita Líquida", brl(tot.receitaLiquida)], ["Lucro Bruto", brl(tot.lucroBruto), tot.faturamento ? pct((tot.lucroBruto / tot.faturamento) * 100) : "N/D"],
    ["Margem de Contribuição", brl(tot.margemContribuicao), pct(tot.mcPct)], ["Despesas Fixas", brl(tot.despesasFixas)], ["Lucro Líquido", brl(tot.lucroLiquido), tot.faturamento ? pct((tot.lucroLiquido / tot.faturamento) * 100) : "N/D"],
    ["Ponto de Equilíbrio", brl(tot.pontoEquilibrio), tot.pontoEquilibrioQtd === null ? "N/D vendas" : `${num(Math.ceil(tot.pontoEquilibrioQtd))} vendas`], ["Quantidade de vendas", num(tot.unidades), `Ticket ${brl(tot.ticketMedio)}`],
  ];
  cards.forEach(([t, v, s], i) => { const x = 0.4 + (i % 4) * 3.15, y = 1.2 + Math.floor(i / 4) * 2.6;
    k.addShape("roundRect", { x, y, w: 2.95, h: 2.3, fill: { color: "FFFFFF" }, line: { color: "E2E8F0" }, rectRadius: 0.1, shadow: { type: "outer", blur: 4, offset: 1, angle: 90, opacity: 0.15, color: "000000" } });
    k.addText(t.toUpperCase(), { x: x + 0.2, y: y + 0.2, w: 2.6, h: 0.4, fontSize: 11, color: "64748B", bold: true });
    k.addText(v, { x: x + 0.2, y: y + 0.75, w: 2.6, h: 0.7, fontSize: 20, bold: true, color: t === "Lucro Líquido" ? (tot.lucroLiquido < 0 ? VERM : VERDE) : NAVY });
    if (s) k.addText(s, { x: x + 0.2, y: y + 1.5, w: 2.6, h: 0.4, fontSize: 12, color: "475569" }); });

  // 3. Evolução mensal
  const porMes = e.meses.map((m) => resultado(e.vendas, e.despesas, e.ctx, null, [m]));
  const ev = p.addSlide(); titulo(ev, "Evolução mensal");
  ev.addChart(p.ChartType.bar, [{ name: "Faturamento", labels: e.meses.map(rotuloMes), values: porMes.map((r) => r.faturamento) }, { name: "Lucro Líquido", labels: e.meses.map(rotuloMes), values: porMes.map((r) => r.lucroLiquido) }],
    { x: 0.4, y: 1.0, w: 12.5, h: 5.8, barGrouping: "clustered", chartColors: [NAVY2, OURO], showLegend: true, legendPos: "b", valAxisLabelFormatCode: "#,##0", dataLabelFormatCode: "#,##0" });

  // 4. Desempenho por marketplace
  const mk = porMarketplace(e.vendas.filter((v) => e.meses.includes(v.mes)), e.ctx);
  const dm = p.addSlide(); titulo(dm, "Desempenho por marketplace");
  dm.addTable([[{ text: "Marketplace" }, { text: "Faturamento" }, { text: "Simples" }, { text: "Custos" }, { text: "Desp. Variáveis" }, { text: "Margem Contrib." }, { text: "MC %" }].map((c) => ({ ...c, options: { bold: true, color: "FFFFFF", fill: { color: NAVY } } })),
    ...mk.map((m) => [m.marketplace, brl(m.faturamento), brl(m.simples), brl(m.custo), brl(m.despesasVariaveis), brl(m.margemContribuicao), m.faturamento ? pct((m.margemContribuicao / m.faturamento) * 100) : "N/D"].map((t, i) => ({ text: t, options: { align: (i ? "right" : "left") as "right" | "left" } })))],
    { x: 0.4, y: 1.1, w: 12.5, fontSize: 12, border: { type: "solid", color: "E2E8F0", pt: 0.5 } });
  dm.addText("Despesas fixas e Simples não são rateados por canal: despesas fixas são não atribuíveis por canal.", { x: 0.4, y: 6.5, w: 12.5, h: 0.4, fontSize: 10, italic: true, color: "64748B" });

  // 5. Margens por produto + participações
  const prods = porProduto(e.vendas.filter((v) => e.meses.includes(v.mes)), e.ctx).filter((x) => x.receita > 0);
  const ord = [...prods].sort((a, b) => (b.margemPct ?? 0) - (a.margemPct ?? 0));
  const pm = p.addSlide(); titulo(pm, "Margens por produto e participação por marketplace");
  const tab = (l: typeof prods, x: number, t: string, c: string) => { pm.addText(t, { x, y: 0.95, w: 4.2, h: 0.35, fontSize: 13, bold: true, color: c });
    pm.addTable(l.slice(0, 8).map((q) => [{ text: corte(q.nome, 34), options: { fontSize: 9 } }, { text: pct(q.margemPct), options: { align: "right" as const, fontSize: 9, color: (q.margemPct ?? 0) < 0 ? VERM : VERDE } }]), { x, y: 1.35, w: 4.2, colW: [3.3, 0.9], border: { type: "solid", color: "E2E8F0", pt: 0.5 } }); };
  tab(ord, 0.3, "Maiores margens", VERDE); tab([...ord].reverse(), 4.6, "Menores margens", VERM);
  pm.addChart(p.ChartType.doughnut, [{ name: "Faturamento", labels: mk.map((m) => m.marketplace), values: mk.map((m) => m.faturamento) }], { x: 8.9, y: 0.95, w: 4.2, h: 2.9, chartColors: mk.map((m, i) => cor(m.marketplace, i)), showPercent: true, showLegend: true, legendPos: "b", legendFontSize: 9, title: "Faturamento", showTitle: true, titleFontSize: 11 });
  pm.addChart(p.ChartType.bar, [{ name: "Taxas % do faturamento", labels: mk.map((m) => m.marketplace), values: mk.map((m) => (m.faturamento ? (m.tarifaVenda + m.tarifaEnvio) / m.faturamento : 0)) }],
    { x: 8.9, y: 4.0, w: 4.2, h: 2.9, chartColors: [NAVY2], valAxisLabelFormatCode: "0%", showValue: true, dataLabelFormatCode: "0.0%", title: "Participação das taxas", showTitle: true, titleFontSize: 11, valAxisLabelFontSize: 8, catAxisLabelFontSize: 8 });

  // 6+. DRE sintético: consolidado + cada loja
  const dreSlide = (nome: string, r: Resultado) => {
    const s = p.addSlide(); titulo(s, `DRE sintético · ${nome}`);
    const av = (v: number) => (r.faturamento ? pct((v / r.faturamento) * 100) : "N/D");
    const linhas: Array<[string, number, boolean?]> = [["Faturamento", r.faturamento, true], ["(−) Simples Nacional", -r.simples], ["(=) Receita Líquida", r.receitaLiquida, true], ["(−) Custos", -r.custo], ["(=) Lucro Bruto", r.lucroBruto, true],
      ["(−) Despesas Variáveis", -r.despesasVariaveis], ["(=) Margem de Contribuição", r.margemContribuicao, true], ["(−) Despesas Fixas", -r.despesasFixas], ["(=) Lucro Líquido", r.lucroLiquido, true]];
    s.addTable([[{ text: "Conta" }, { text: "Realizado" }, { text: "AV%" }].map((c) => ({ ...c, options: { bold: true, color: "FFFFFF", fill: { color: NAVY } } })),
      ...linhas.map(([n, v, f]) => { const ll = n.includes("Lucro Líquido"); const o = { bold: !!f, fill: ll ? { color: "FEF3C7" } : undefined, color: ll ? (v < 0 ? VERM : VERDE) : "1E293B" };
        return [{ text: n, options: o }, { text: brl(v), options: { ...o, align: "right" as const } }, { text: av(Math.abs(v)), options: { ...o, align: "right" as const } }]; })],
      { x: 1.5, y: 1.1, w: 10.3, colW: [5.5, 2.8, 2], fontSize: 14, border: { type: "solid", color: "E2E8F0", pt: 0.5 } });
    s.addText(`Ponto de equilíbrio: ${brl(r.pontoEquilibrio)} (${r.pontoEquilibrioQtd === null ? "N/D" : num(Math.ceil(r.pontoEquilibrioQtd))} vendas)`, { x: 1.5, y: 6.5, w: 10.3, h: 0.4, fontSize: 12, bold: true, color: NAVY2 });
  };
  dreSlide("Consolidado", tot);
  if (e.empresas.length > 1) for (const em of e.empresas) dreSlide(em.nome, resultado(e.vendas, e.despesas, e.ctx, em.id, e.meses));

  // 7+. Itens com margem negativa, paginados
  const neg = prods.filter((x) => x.margem < 0).sort((a, b) => a.margem - b.margem);
  const nomeEmp = (id: string) => e.empresas.find((x) => x.id === id)?.nome ?? "";
  const POR = 12;
  for (let i = 0; i < Math.max(1, Math.ceil(neg.length / POR)); i++) {
    const s = p.addSlide(); titulo(s, `Itens com margem negativa${neg.length > POR ? ` (${i + 1}/${Math.ceil(neg.length / POR)})` : ""}`);
    if (!neg.length) { s.addText("Nenhum item com margem negativa no período.", { x: 0.4, y: 1.5, w: 12, h: 0.6, fontSize: 18, color: VERDE }); break; }
    s.addTable([[{ text: "Loja / Canal" }, { text: "Produto" }, { text: "Receita" }, { text: "Margem R$" }, { text: "Margem %" }].map((c) => ({ ...c, options: { bold: true, color: "FFFFFF", fill: { color: NAVY } } })),
      ...neg.slice(i * POR, (i + 1) * POR).map((q) => [
        { text: `${nomeEmp(q.empresa_id)}\n${q.marketplace}`, options: { fontSize: 9 } },
        { text: [{ text: corte(q.nome, 80), options: { fontSize: 10, breakLine: true } }, { text: q.sku || "—", options: { fontSize: 8, color: "64748B" } }] },
        { text: brl(q.receita), options: { align: "right" as const, fontSize: 10 } }, { text: brl(q.margem), options: { align: "right" as const, fontSize: 10, color: VERM } }, { text: pct(q.margemPct), options: { align: "right" as const, fontSize: 10, color: VERM } }])],
      { x: 0.4, y: 1.0, w: 12.5, colW: [2.4, 6.1, 1.4, 1.4, 1.2], rowH: 0.45, border: { type: "solid", color: "E2E8F0", pt: 0.5 }, valign: "middle" } as never);
    s.addText("Inclui Simples da loja; despesas fixas não são rateadas.", { x: 0.4, y: 6.7, w: 12.5, h: 0.3, fontSize: 9, italic: true, color: "64748B" });
  }

  // Último: plano de ação
  const pa = p.addSlide(); titulo(pa, "Plano de ação");
  const acoes = [
    neg.length ? `Revisar preço, custo ou anúncio dos ${neg.length} itens com margem negativa (começando pelos de maior prejuízo).` : "Manter o mix atual: nenhum item com margem negativa.",
    tot.mcPct !== null && tot.mcPct < 20 ? `Margem de contribuição em ${pct(tot.mcPct)}: renegociar tarifas e fretes nos canais mais caros.` : `Margem de contribuição em ${pct(tot.mcPct)}: proteger o nível atual.`,
    tot.lucroLiquido < 0 ? `Lucro líquido negativo: faturamento de equilíbrio ${brl(tot.pontoEquilibrio)}; rever despesas fixas.` : `Lucro líquido de ${brl(tot.lucroLiquido)}: avaliar reinvestimento nos canais mais rentáveis.`,
    tot.linhasSemCusto ? `Cadastrar o custo de ${tot.linhasSemCusto} linhas de venda sem custo para fechar a margem real.` : "Custos cadastrados em todas as vendas.",
    "Acompanhar mensalmente o DRE por loja e por canal com o Saga Mini.",
  ];
  pa.addText(acoes.map((t) => ({ text: t, options: { bullet: true, breakLine: true } })), { x: 0.6, y: 1.2, w: 12, h: 5.4, fontSize: 18, color: "1E293B", paraSpaceAfter: 14, valign: "top" });

  await p.writeFile({ fileName: `Diagnostico_${e.cliente.replace(/\s+/g, "_")}_${e.competencia.replace(/\s+/g, "_")}.pptx` });
}
