import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { ITENS_CUSTO, NOME_ATIVIDADE, NOME_REGIME, NOME_SITUACAO, calcularCusto, calcularPreco, impostosVendaEmpresa, relatorioMargens, type EmpresaPreco, type Fatia, type Produto, type ResultadoDre, type SituacaoMargem } from "./engine";
import { corFatia, pct1, pct2 } from "./cores";

type RGB = [number, number, number];
const NAVY: RGB = [15, 42, 68];
const GOLD: RGB = [201, 162, 39];
const CINZA: RGB = [91, 107, 127];
const BORDA: RGB = [226, 230, 236];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const limpar = (s: string) => s.replace(/\u00a0/g, " ").replace(/[−–]/g, "-").replace(/×/g, "x").replace(/÷/g, "/");
const brl = (v: number | null) => (v === null ? "-" : limpar(v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })));
const pct = (v: number | null) => (v === null ? "-" : pct1(v));
const fimTabela = (doc: jsPDF) => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

export type TipoRelatorio = "custos" | "precos" | "dre" | "margens";
export const TITULO_RELATORIO: Record<TipoRelatorio, string> = {
  custos: "Formação do custo dos produtos", precos: "Precificação dos produtos", dre: "DRE do produto por operação", margens: "Produtos dentro, acima e abaixo da margem",
};
export interface DadosRelatorio {
  empresa: EmpresaPreco;
  produtos: Produto[];
  dre?: { produto: Produto; resultado: ResultadoDre; descontoPct: number };
}

function rosca(doc: jsPDF, fatias: Fatia[], cx: number, cy: number, r: number) {
  const total = fatias.reduce((s, f) => s + f.valor, 0);
  if (total <= 0) return;
  let a0 = -Math.PI / 2;
  for (const f of fatias) {
    const a1 = a0 + (f.valor / total) * Math.PI * 2;
    const passos = Math.max(2, Math.ceil((a1 - a0) / (Math.PI / 90)));
    const pts: Array<[number, number]> = [[cx, cy]];
    for (let i = 0; i <= passos; i++) { const a = a0 + ((a1 - a0) * i) / passos; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
    const rel = pts.slice(1).map((p, i) => { const ant = pts[i] ?? p; return [p[0] - ant[0], p[1] - ant[1]]; });
    doc.setFillColor(...hex(corFatia(f.chave)));
    doc.lines(rel, cx, cy, [1, 1], "F", true);
    a0 = a1;
  }
  doc.setFillColor(255, 255, 255); doc.circle(cx, cy, r * 0.55, "F");
}

function legenda(doc: jsPDF, fatias: Fatia[], x: number, y: number, larg: number, passo = 4.6) {
  fatias.forEach((f, i) => {
    const ly = y + i * passo;
    doc.setFillColor(...hex(corFatia(f.chave))); doc.rect(x, ly - 2.2, 2.4, 2.4, "F");
    doc.setFont("helvetica", "normal"); doc.setFontSize(7); doc.setTextColor(40, 48, 60);
    doc.text(limpar(f.rotulo), x + 3.8, ly);
    doc.setFont("helvetica", "bold");
    doc.text(`${brl(f.valor)}  ${pct1(f.pct)}`, x + larg, ly, { align: "right" });
  });
}

export function gerarPdfPrecificacao(tipo: TipoRelatorio, d: DadosRelatorio): Blob {
  const retrato = tipo === "dre";
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: retrato ? "portrait" : "landscape", compress: true });
  const W = retrato ? 210 : 297, H = retrato ? 297 : 210, M = 12;
  const larg = W - 2 * M;
  const e = d.empresa;
  const topo = () => {
    doc.setFillColor(...NAVY); doc.rect(0, 0, W, 15, "F");
    doc.setFillColor(...GOLD); doc.rect(M, 4.5, 6, 6, "F");
    doc.setFont("helvetica", "bold"); doc.setFontSize(8); doc.setTextColor(...NAVY); doc.text("E", M + 3, 8.9, { align: "center" });
    doc.setFontSize(13); doc.setTextColor(...GOLD); doc.text("Ecommtabil", M + 8.5, 9.8);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(255, 255, 255);
    doc.text(limpar(`Precificação Inteligente - ${e.razaoSocial || "Empresa"}`), W - M, 9.8, { align: "right" });
  };
  topo();
  let y = 25;
  doc.setFont("helvetica", "bold"); doc.setFontSize(16); doc.setTextColor(...NAVY);
  doc.text(limpar(TITULO_RELATORIO[tipo]), M, y); y += 5;
  const iv = impostosVendaEmpresa(e);
  const fora = ITENS_CUSTO.filter((i) => !e.compoeCusto[i.chave]).map((i) => i.rotulo);
  const info: Array<[string, string]> = [
    ["Empresa", e.razaoSocial || "-"], ["CNPJ", e.cnpj || "-"], ["Regime", NOME_REGIME[e.regime]], ["Atividade", NOME_ATIVIDADE[e.atividade]],
    ["Impostos s/ vendas", `${pct2(iv.total)}${iv.itens.length > 1 ? ` (${iv.itens.map((i) => `${i.rotulo} ${pct2(i.pct)}`).join(" + ")})` : ""}`],
    ["Fora do custo", fora.length ? fora.join(", ") : "nenhum item"],
  ];
  doc.setFontSize(8);
  let x = M + 4, linha = 0;
  const pos = info.map(([k, v]) => {
    doc.setFont("helvetica", "bold");
    const lw = doc.getTextWidth(`${k}:`) + 1.5;
    doc.setFont("helvetica", "normal");
    const tw = lw + doc.getTextWidth(limpar(v)) + 7;
    if (x + tw > W - M && x > M + 4) { x = M + 4; linha++; }
    const p = { k, v, x, lw, linha };
    x += tw;
    return p;
  });
  const alturaInfo = 5 + (linha + 1) * 6;
  doc.setDrawColor(...BORDA); doc.setFillColor(247, 248, 250); doc.roundedRect(M, y, larg, alturaInfo, 1.5, 1.5, "FD");
  for (const p of pos) {
    const ly = y + 7 + p.linha * 6;
    doc.setFont("helvetica", "bold"); doc.setTextColor(...NAVY); doc.text(`${p.k}:`, p.x, ly);
    doc.setFont("helvetica", "normal"); doc.setTextColor(40, 48, 60); doc.text(limpar(p.v), p.x + p.lw, ly);
  }
  y += alturaInfo + 6;

  const tabela = (head: string[], body: string[][], destaque: number[] = []) => {
    autoTable(doc, {
      startY: y, head: [head], body, margin: { left: M, right: M, top: 22, bottom: 14 },
      styles: { font: "helvetica", fontSize: 7.5, cellPadding: 1.6, halign: "right", textColor: [40, 48, 60], lineColor: BORDA, lineWidth: 0.1 },
      headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: "bold", halign: "center", valign: "middle" },
      alternateRowStyles: { fillColor: [247, 248, 250] },
      columnStyles: { 0: { halign: "left", fontStyle: "bold" }, ...Object.fromEntries(destaque.map((i) => [i, { fontStyle: "bold", textColor: NAVY }])) },
      didDrawPage: (dados) => { if (dados.pageNumber > 1) topo(); },
    });
    y = fimTabela(doc) + 7;
  };

  if (tipo === "custos") {
    tabela(
      ["Produto", "Aquisição", "ICMS compra", "PIS/COFINS compra", "IPI compra", "Frete compra", "Embalagem", "Mão de obra", "Outros", "Fora do custo", "Custo unitário"],
      d.produtos.map((p) => {
        const c = calcularCusto(p, e);
        return [limpar(`${p.nome || "-"}${p.estrategia ? `\nEstratégia: ${p.estrategia}` : ""}`), brl(p.aquisicao), pct(p.icmsCompraPct), pct(p.pisCofinsCompraPct), pct(p.ipiCompraPct), brl(p.freteCompra), brl(p.embalagem), brl(p.maoDeObra), brl(p.outrosCustos), brl(c.creditoExcluido + c.foraDoCusto), brl(c.custoUnitario)];
      }),
      [10],
    );
    doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(...CINZA);
    doc.text(limpar(fora.length
      ? `Itens fora do custo: ${fora.join(", ")}. Impostos da compra fora do custo são créditos recuperáveis.`
      : "Todos os itens informados compõem o custo do produto (não há crédito de impostos a recuperar)."), M, y);
  }

  if (tipo === "precos") {
    tabela(
      ["Produto", "Custo", "Impostos", "Comissão", "Taxas", "Frete", "Desp. fixas", "Margem desejada", "Preço sugerido", "Preço de mercado", "Lucro unit.", "Margem real", "Markup"],
      d.produtos.map((p) => {
        const r = calcularPreco(p, e);
        return [limpar(`${p.nome || "-"}${p.estrategia ? `\nEstratégia: ${p.estrategia}` : ""}`), brl(r.custo), pct(r.impostoVendaPct), pct(p.comissaoPct), pct(p.taxasPct), pct(p.freteVendaPct), pct(p.despesaFixaPct), pct(p.margemPct),
          brl(r.precoSugerido), brl(p.precoPraticado), brl(r.lucroUnitario), pct(r.margemReal), r.markup === null ? "-" : `${r.markup.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}x`];
      }),
      [8, 11],
    );
    const comPreco = d.produtos.map((p) => ({ p, r: calcularPreco(p, e) })).filter((x) => x.r.precoEmUso !== null);
    if (comPreco.length) {
      const cw = (larg - 12) / 3, ch = 46;
      if (y + 8 + ch > H - 14) { doc.addPage(); topo(); y = 24; }
      doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...NAVY); doc.text("Composição do preço por produto", M, y); y += 4;
      comPreco.forEach(({ p, r }, i) => {
        const col = i % 3;
        if (col === 0 && i > 0) y += ch + 5;
        if (col === 0 && y + ch > H - 14) { doc.addPage(); topo(); y = 24; }
        const cx = M + col * (cw + 6);
        doc.setFillColor(255, 255, 255); doc.setDrawColor(...BORDA); doc.roundedRect(cx, y, cw, ch, 1.5, 1.5, "FD");
        doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor(...NAVY);
        doc.text(limpar(doc.splitTextToSize(p.nome || "-", cw - 44)[0] as string), cx + 4, y + 6);
        doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(...CINZA);
        doc.text(`${r.origem === "mercado" ? "Mercado" : "Sugerido"}: ${brl(r.precoEmUso)}`, cx + cw - 4, y + 6, { align: "right" });
        rosca(doc, r.composicao, cx + 19, y + 27, 14);
        legenda(doc, r.composicao, cx + 38, y + 14, cw - 42);
      });
    }
  }

  if (tipo === "margens") {
    const rel = relatorioMargens(d.produtos, e);
    const cores: Record<SituacaoMargem, RGB> = { abaixo: [192, 53, 43], dentro: [21, 128, 61], acima: NAVY, semPreco: CINZA };
    const ordem: SituacaoMargem[] = ["abaixo", "dentro", "acima", "semPreco"];
    const kw = (larg - 9) / 4;
    ordem.forEach((s, i) => {
      const kx = M + i * (kw + 3);
      doc.setFillColor(255, 255, 255); doc.setDrawColor(...BORDA); doc.roundedRect(kx, y, kw, 16, 1.5, 1.5, "FD");
      doc.setFillColor(...cores[s]); doc.rect(kx, y + 3, 1.2, 10, "F");
      doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(...CINZA); doc.text(limpar(NOME_SITUACAO[s]), kx + 4, y + 6);
      doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.setTextColor(...cores[s]); doc.text(`${rel.contagem[s]} produto(s)`, kx + 4, y + 12.5);
    });
    y += 21;
    doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(...CINZA);
    doc.text(limpar(`Dentro da margem: margem obtida no preço de mercado a até ${rel.tolerancia.toLocaleString("pt-BR")} p.p. da margem desejada. Preço sugerido = custo / (1 - impostos - despesas - margem desejada).`), M, y);
    y += 6;
    const comSinal = (v: number | null, f: (n: number) => string) => (v === null ? "-" : `${v > 0 ? "+" : v < 0 ? "-" : ""}${f(Math.abs(v))}`);
    for (const s of ordem) {
      const itens = rel.itens.filter((i) => i.situacao === s);
      if (!itens.length) continue;
      if (y + 24 > H - 14) { doc.addPage(); topo(); y = 26; }
      doc.setFont("helvetica", "bold"); doc.setFontSize(10.5); doc.setTextColor(...cores[s]);
      doc.text(limpar(`${NOME_SITUACAO[s]} (${itens.length})`), M, y); y += 2.5;
      tabela(
        ["Produto", "Código", "Custo", "Margem desejada", "Preço sugerido", "Preço de mercado", "Mercado - sugerido", "Margem a mercado", "Diferença (p.p.)"],
        itens.map((i) => [limpar(`${i.nome || "-"}${i.estrategia ? `\nEstratégia: ${i.estrategia}` : ""}`), limpar(i.codigo || "-"), brl(i.custo), pct(i.margemDesejada), brl(i.precoSugerido), brl(i.precoMercado),
          comSinal(i.diferencaPreco, brl), pct(i.margemMercado), comSinal(i.diferencaPp, (n) => n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }))]),
        [4, 7],
      );
    }
  }

  if (tipo === "dre" && d.dre) {
    const { produto, resultado: r, descontoPct } = d.dre;
    doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.setTextColor(...NAVY);
    doc.text(limpar(`${produto.nome || "Produto"}${produto.codigo ? ` (${produto.codigo})` : ""}`), M, y); y += 5;
    if (produto.estrategia) {
      doc.setFont("helvetica", "normal"); doc.setFontSize(8);
      const linhasEstrategia = doc.splitTextToSize(limpar(`Estratégia: ${produto.estrategia}`), larg) as string[];
      doc.text(linhasEstrategia, M, y); y += linhasEstrategia.length * 4 + 2;
    }
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...CINZA);
    doc.text(limpar(`Operação: ${r.quantidade.toLocaleString("pt-BR")} ${produto.unidade || "un"} x ${brl(r.precoUnitario)}${descontoPct > 0 ? ` - desconto de ${pct1(descontoPct)}` : ""}`), M, y); y += 6;
    const kpis: Array<[string, string]> = [["Receita bruta", brl(r.receitaBruta)], ["Margem de contribuição", brl(r.margemContribuicao)], ["Resultado da operação", brl(r.resultado)], ["Margem", pct1(r.margem)]];
    const kw = (larg - 9) / 4;
    kpis.forEach(([t, v], i) => {
      const kx = M + i * (kw + 3);
      doc.setFillColor(255, 255, 255); doc.setDrawColor(...BORDA); doc.roundedRect(kx, y, kw, 16, 1.5, 1.5, "FD");
      doc.setFillColor(...GOLD); doc.rect(kx, y + 3, 1.2, 10, "F");
      doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(...CINZA); doc.text(t, kx + 4, y + 6);
      doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...NAVY); doc.text(v, kx + 4, y + 12.5);
    });
    y += 22;
    autoTable(doc, {
      startY: y, head: [["Linha", "Por unidade", "Total da operação", "% da receita bruta"]],
      body: r.linhas.map((l) => [limpar(l.rotulo), brl(l.unitario), brl(l.total), pct1(l.pct)]),
      margin: { left: M, right: M, top: 22, bottom: 14 },
      styles: { font: "helvetica", fontSize: 8.5, cellPadding: 2, halign: "right", textColor: [40, 48, 60], lineColor: BORDA, lineWidth: 0.1 },
      headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: "bold", halign: "center" },
      columnStyles: { 0: { halign: "left" } },
      didParseCell: (c) => {
        if (c.section !== "body") return;
        const l = r.linhas[c.row.index];
        if (l?.tipo === "subtotal") { c.cell.styles.fontStyle = "bold"; c.cell.styles.fillColor = [240, 241, 243]; }
        if (l?.tipo === "resultado") { c.cell.styles.fontStyle = "bold"; c.cell.styles.fillColor = NAVY; c.cell.styles.textColor = [255, 255, 255]; }
      },
    });
    y = fimTabela(doc) + 9;
    doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...NAVY); doc.text("Para onde vai a receita da operação", M, y);
    rosca(doc, r.composicao, M + 24, y + 27, 20);
    legenda(doc, r.composicao, M + 54, y + 12, 95, 5.4);
  }

  const paginas = doc.getNumberOfPages();
  const geradoEm = new Date().toLocaleString("pt-BR");
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    doc.setDrawColor(...BORDA); doc.line(M, H - 10, W - M, H - 10);
    doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(...CINZA);
    doc.text(`Gerado em ${geradoEm}`, M, H - 6);
    doc.text(`Página ${i} de ${paginas}`, W - M, H - 6, { align: "right" });
  }
  return doc.output("blob");
}
