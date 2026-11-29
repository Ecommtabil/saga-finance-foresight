import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { SECOES_PADRAO, ORDEM_SECOES, tabelasIndicadores, tabelaPremissas, tabelasDemonstrativos, type SecoesLaudo, type TabelaLaudo, type VisaoDreLaudo } from "./laudo-secoes";
import type { DadosImportados, Empresa } from "./types";
import { fmtNum } from "./formatters";
import { montarLaudoTres, type Sinal } from "./laudo-tres";

export interface ResumoDiagnostico {
  ano: number;
  nota: number;
  letra: string;
  rotulo: string;
  grupos: {
    titulo: string;
    nota: number | null;
    peso: number;
    cards: { titulo: string; valor: string; status: "bom" | "atencao" | "ruim" | "neutro"; nota: number | null; interpretacao: string; referencia: string }[];
  }[];
}

export interface MarcaLaudo {
  /** Logotipo em PNG (data URL), já reduzido. */
  logo?: string;
  logoProporcao?: number; // largura ÷ altura
  logoBranco?: boolean;
  logoEcommtabil?: boolean;
  cargo?: string;
  email?: string;
  telefone?: string;
}

export interface OpcoesLaudoTres { nomeArquivo: string; responsavel?: string; observacoes?: string; diagnostico?: ResumoDiagnostico; marca?: MarcaLaudo; apenasGerar?: boolean; secoes?: SecoesLaudo; visaoDre?: VisaoDreLaudo }

const STATUS_DIAG: Record<ResumoDiagnostico["grupos"][number]["cards"][number]["status"], Sinal> = { bom: "bom", atencao: "atencao", ruim: "critico", neutro: "info" };
const latin1 = (t: string) => t.replace(/≥/g, ">=").replace(/≤/g, "<=").replace(/→/g, "->");
const notaTxt = (n: number | null) => (n == null || !isFinite(n) ? "—" : n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }));

const NAVY: [number, number, number] = [42, 53, 102];
const TEAL: [number, number, number] = [42, 150, 150];
const CINZA: [number, number, number] = [100, 110, 125];
const COR: Record<Sinal, [number, number, number]> = { bom: [34, 150, 90], atencao: [214, 160, 30], critico: [210, 70, 60], info: [140, 150, 165] };
const ROTULO: Record<Sinal, string> = { bom: "Saudável", atencao: "Atenção", critico: "Crítico", info: "Informativo" };

/** PDF A4 do laudo: só lê montarLaudoTres, nunca recalcula. */
export function gerarLaudoTresPdf(dados: DadosImportados, empresa: Empresa | null, op: OpcoesLaudoTres): Blob | undefined {
  const moeda = empresa?.moeda ?? "R$";
  const l = montarLaudoTres(dados, moeda);
  const nome = empresa?.nome || dados.empresaPlanilha || "Empresa analisada";
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210, H = 297, M = 16, CW = W - 2 * M;
  let y = 0;
  const nova = () => { doc.addPage(); y = 20; };
  const espaco = (h: number) => { if (y + h > H - 18) nova(); };
  const linhas = (t: string, w: number, size: number) => { doc.setFontSize(size); return doc.splitTextToSize(t, w) as string[]; };
  const sec = op.secoes ?? { ...SECOES_PADRAO, diagnostico: !!op.diagnostico };
  const titulo = (selo: string, texto: string, sub?: string) => {
    const w = Math.max(26, doc.getTextWidth(selo) * 1.3 + 10);
    doc.setFillColor(...NAVY); doc.roundedRect(M, y, w, 10, 5, 5, "F");
    doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.text(selo, M + w / 2, y + 7, { align: "center" });
    doc.setTextColor(...NAVY); doc.setFontSize(16); doc.text(texto, M + w + 5, y + 7.5);
    y += 15;
    if (sub) { doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(...CINZA); const ls = linhas(sub, CW, 10); doc.text(ls, M, y); y += ls.length * 5 + 3; }
  };
  const tabelas = (ts: TabelaLaudo[]) => {
    for (const t of ts) {
      espaco(30);
      doc.setTextColor(...NAVY); doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.text(t.titulo, M, y); y += 2;
      if (t.nota) {
        const ls = linhas(t.nota, CW, 9);
        espaco(ls.length * 4.5 + 16);
        y += 5; doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...CINZA); doc.text(ls, M, y); y += ls.length * 4.5 + 3;
      }
      autoTable(doc, {
        startY: y, head: [t.head], body: t.body, theme: "grid",
        margin: { left: M, right: M, top: 20, bottom: 20 },
        headStyles: { fillColor: NAVY, textColor: 255, fontSize: 8.5, halign: "right" },
        styles: { fontSize: 8.5, cellPadding: 1.6, halign: "right", textColor: [40, 45, 60] },
        columnStyles: { 0: { halign: "left", cellWidth: t.larguraConta ?? (t.head.length > 3 ? 58 : 100) } },
        didParseCell: (c) => {
          if (c.section === "head" && c.column.index === 0) c.cell.styles.halign = "left";
          if (c.section === "body" && t.destaque?.includes(c.row.index)) { c.cell.styles.fontStyle = "bold"; c.cell.styles.fillColor = [244, 245, 250]; }
          if (c.section === "body" && t.grupos?.includes(c.row.index)) { c.cell.styles.fontStyle = "bold"; c.cell.styles.fillColor = [225, 230, 241]; c.cell.styles.textColor = NAVY; }
        },
      });
      y = ((doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY) + 8;
    }
  };

  const mk = op.marca ?? {};
  const contato = [mk.email, mk.telefone].filter((t) => t?.trim()).join("  ·  ");
  const desenharLogo = (x: number, yTopo: number, hMax: number, wMax: number, alinharDireita = true) => {
    if (!mk.logo) return;
    const prop = mk.logoProporcao && isFinite(mk.logoProporcao) ? mk.logoProporcao : 1;
    let h = hMax, w = h * prop;
    if (w > wMax) { w = wMax; h = w / prop; }
    try { doc.addImage(mk.logo, "PNG", alinharDireita ? x - w : x, yTopo + (hMax - h) / 2, w, h); } catch { /* logo inválido: ignora */ }
  };
  // Capa (página inteira, sem rodapé)
  const DOURADO: [number, number, number] = [201, 162, 39];
  doc.setFillColor(...NAVY); doc.rect(0, 0, W, 190, "F");
  doc.setFillColor(...DOURADO); doc.rect(0, 190, W, 2.5, "F");
  if (mk.logo) {
    if (!mk.logoBranco) { doc.setFillColor(255, 255, 255); doc.roundedRect(M, 18, 56, 30, 3, 3, "F"); }
    desenharLogo(M + 4, 21, 24, 48, false);
  }
  doc.setTextColor(200, 208, 230); doc.setFont("helvetica", "normal"); doc.setFontSize(10);
  doc.text(new Date().toLocaleDateString("pt-BR", { month: "long", year: "numeric" }).toUpperCase(), W - M, 30, { align: "right" });
  doc.setTextColor(...DOURADO); doc.setFont("helvetica", "bold"); doc.setFontSize(11);
  doc.text("LAUDO ECONÔMICO-FINANCEIRO", M, 95);
  doc.setFillColor(...DOURADO); doc.rect(M, 99, 24, 1.2, "F");
  doc.setTextColor(255, 255, 255); doc.setFontSize(30);
  doc.text("Análise e avaliação", M, 115); doc.text("da empresa", M, 128);
  doc.setFont("helvetica", "normal"); doc.setFontSize(16);
  const nomeLs = linhas(nome, CW, 16); doc.setFontSize(16); doc.text(nomeLs, M, 146);
  doc.setFontSize(10.5); doc.setTextColor(200, 208, 230);
  const info = [empresa?.setor, `Exercício de referência ${l.ano}`, dados.anos.length > 1 ? `Período ${dados.anos[0]}–${dados.anos[dados.anos.length - 1]}` : ""].filter((t) => t?.trim()).join("   ·   ");
  doc.text(info, M, 146 + nomeLs.length * 7 + 4);
  // Conteúdo
  y = 208;
  doc.setTextColor(...NAVY); doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.text("CONTEÚDO", M, y); y += 7;
  doc.setFont("helvetica", "normal"); doc.setFontSize(10.5);
  ORDEM_SECOES.filter((o) => sec[o.chave] && (o.chave !== "diagnostico" || op.diagnostico)).forEach((o, i) => {
    doc.setTextColor(...DOURADO); doc.setFont("helvetica", "bold"); doc.text(String(i + 1).padStart(2, "0"), M, y);
    doc.setTextColor(...NAVY); doc.setFont("helvetica", "normal"); doc.text(o.titulo, M + 10, y); y += 6.5;
  });
  if (op.observacoes?.trim()) { y += 2; doc.setTextColor(...CINZA); doc.setFontSize(9); const ls = linhas(op.observacoes, CW, 9).slice(0, 4); doc.text(ls, M, y); }
  // Responsável no rodapé da capa
  doc.setDrawColor(225, 228, 236); doc.setLineWidth(0.3); doc.line(M, H - 30, W - M, H - 30);
  doc.setFontSize(9.5); doc.setTextColor(...NAVY);
  const respCapa = [op.responsavel?.trim(), mk.cargo?.trim()].filter(Boolean).join(" · ");
  doc.setFont("helvetica", "bold"); doc.text(respCapa || "Documento gerado pelo SAGA", M, H - 22);
  doc.setFont("helvetica", "normal"); doc.setTextColor(...CINZA);
  if (contato) doc.text(contato, M, H - 16.5);
  doc.text("Documento confidencial", W - M, H - 22, { align: "right" });

  if (sec.tres) {
    nova();
    doc.setTextColor(...NAVY); doc.setFont("helvetica", "bold"); doc.setFontSize(18);
    doc.text("Três demonstrações, uma história", M, y + 4); y += 10;
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(...CINZA);
    doc.text(`Resultado, estrutura e caixa · exercício ${l.ano}`, M, y); y += 10;
  }
  if (sec.tres) {
  const cw = (CW - 8) / 3;
  l.capitulos.forEach((c, i) => {
    const x = M + i * (cw + 4);
    doc.setDrawColor(...TEAL); doc.setLineWidth(0.6); doc.roundedRect(x, y, cw, 42, 3, 3, "S");
    doc.setTextColor(...TEAL); doc.setFont("helvetica", "bold"); doc.setFontSize(18); doc.text(c.sigla, x + cw / 2, y + 13, { align: "center" });
    doc.setTextColor(...NAVY); doc.setFontSize(10); doc.text(c.pergunta, x + cw / 2, y + 22, { align: "center" });
    doc.setFillColor(...COR[c.sinal]); doc.roundedRect(x + cw / 2 - 14, y + 29, 28, 7, 2, 2, "F");
    doc.setTextColor(255, 255, 255); doc.setFontSize(8); doc.text(ROTULO[c.sinal], x + cw / 2, y + 33.8, { align: "center" });
  });
  y += 52;
  doc.setFillColor(255, 243, 200); doc.roundedRect(M, y, CW, 12, 2, 2, "F");
  doc.setTextColor(...NAVY); doc.setFont("helvetica", "bold"); doc.setFontSize(10);
  doc.text("Olhar uma só esconde o problema que está na outra.", M + 4, y + 7.5);
  y += 22;
  doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.text("Conclusão", M, y); y += 6;
  doc.setFont("helvetica", "normal");
  l.conclusao.forEach((t) => { const ls = linhas(`• ${t}`, CW, 10); doc.text(ls, M, y); y += ls.length * 5 + 1.5; });
  }

  // Capítulos
  if (sec.tres)
  for (const c of l.capitulos) {
    nova();
    doc.setFillColor(...TEAL); doc.roundedRect(M, y, 26, 10, 5, 5, "F");
    doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.text(c.sigla, M + 13, y + 7, { align: "center" });
    doc.setTextColor(...NAVY); doc.setFontSize(16); doc.text(c.titulo, M + 31, y + 7.5);
    y += 15; doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(...CINZA);
    doc.text(`${c.tema} — ${c.pergunta}`, M, y); y += 8;
    for (const it of c.itens) {
      const txt = linhas(it.texto, CW - 10, 9);
      const h = 15 + txt.length * 4.3;
      espaco(h + 3);
      doc.setDrawColor(225, 228, 236); doc.setLineWidth(0.3); doc.roundedRect(M, y, CW, h, 2, 2, "S");
      doc.setFillColor(...COR[it.sinal]); doc.rect(M, y, 2, h, "F");
      doc.setTextColor(...NAVY); doc.setFont("helvetica", "bold"); doc.setFontSize(10);
      doc.text(it.pergunta, M + 6, y + 6);
      doc.setFontSize(7.5); doc.setTextColor(...COR[it.sinal]); doc.text(ROTULO[it.sinal].toUpperCase() + (it.estimado ? " · ESTIMADO" : ""), W - M - 4, y + 6, { align: "right" });
      doc.setTextColor(...NAVY); doc.setFontSize(10.5); doc.text(it.resposta, M + 6, y + 11.5);
      doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...CINZA); doc.text(txt, M + 6, y + 16.5);
      y += h + 3;
    }
    if (c.sigla === "DFC" && l.fluxo.length) {
      espaco(50);
      y += 3; doc.setTextColor(...NAVY); doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.text("Caixa por ano", M, y); y += 5;
      const cols = ["Ano", "FCO", "Capex", "Financiamento"]; const cwT = CW / 4;
      doc.setFillColor(...NAVY); doc.rect(M, y, CW, 6.5, "F"); doc.setTextColor(255, 255, 255); doc.setFontSize(9);
      cols.forEach((t, i) => doc.text(t, i === 0 ? M + 3 : M + (i + 1) * cwT - 3, y + 4.5, { align: i === 0 ? "left" : "right" }));
      y += 6.5; doc.setFont("helvetica", "normal"); doc.setTextColor(...NAVY);
      l.fluxo.forEach((f, r) => {
        if (r % 2) { doc.setFillColor(244, 245, 250); doc.rect(M, y, CW, 6, "F"); }
        [String(f.ano), fmtNum(f.fco), fmtNum(-f.capex), fmtNum(f.financiamento)].forEach((t, i) => doc.text(t, i === 0 ? M + 3 : M + (i + 1) * cwT - 3, y + 4.2, { align: i === 0 ? "left" : "right" }));
        y += 6;
      });
    }
  }
  if (sec.indicadores) { nova(); titulo("INDICADORES", "Indicadores financeiros", "Evolução ano a ano das margens, da rentabilidade, da liquidez, do endividamento e dos prazos."); tabelas(tabelasIndicadores(dados)); }
  // Diagnóstico dos indicadores (só lê as notas já calculadas, iguais às da tela)
  const dg = sec.diagnostico ? op.diagnostico : undefined;
  if (dg) {
    nova();
    doc.setFillColor(...NAVY); doc.roundedRect(M, y, 40, 10, 5, 5, "F");
    doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.text("DIAGNÓSTICO", M + 20, y + 7, { align: "center" });
    doc.setTextColor(...NAVY); doc.setFontSize(16); doc.text("Diagnóstico dos indicadores", M + 45, y + 7.5);
    y += 15; doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(...CINZA);
    doc.text(`Resumo do exercício ${dg.ano}: cada indicador recebe uma nota de 0 a 100.`, M, y); y += 8;
    // Nota geral
    doc.setFillColor(244, 245, 250); doc.roundedRect(M, y, CW, 30, 3, 3, "F");
    doc.setFillColor(...NAVY); doc.roundedRect(M + 5, y + 5, 20, 20, 3, 3, "F");
    doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(18); doc.text(dg.letra, M + 15, y + 18, { align: "center" });
    doc.setTextColor(...NAVY); doc.setFontSize(13); doc.text(`Nota geral ${notaTxt(dg.nota)} · ${dg.rotulo}`, M + 31, y + 12);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...CINZA);
    doc.text(linhas("Como ler: 40 pontos = limite de atenção; 70 = limite saudável. Acima de 70 a empresa está bem; abaixo de 40 o ponto é crítico.", CW - 40, 9), M + 31, y + 18);
    y += 36;
    const gw = (CW - 8) / 3;
    dg.grupos.forEach((g, i) => {
      const x = M + i * (gw + 4);
      doc.setDrawColor(225, 228, 236); doc.roundedRect(x, y, gw, 18, 2, 2, "S");
      doc.setTextColor(...CINZA); doc.setFontSize(8.5); doc.text(`${g.titulo} (peso ${fmtNum(g.peso)}%)`, x + 4, y + 6);
      doc.setTextColor(...NAVY); doc.setFont("helvetica", "bold"); doc.setFontSize(14); doc.text(notaTxt(g.nota), x + 4, y + 14);
      doc.setFont("helvetica", "normal");
    });
    y += 26;
    for (const g of dg.grupos) {
      espaco(20);
      doc.setTextColor(...NAVY); doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.text(g.titulo, M, y); y += 4;
      for (const c of g.cards) {
        const sinal = STATUS_DIAG[c.status];
        const txt = linhas(c.interpretacao, CW - 50, 8.5);
        const ref = `Referência: ${latin1(c.referencia)}`;
        const h = 14 + txt.length * 4;
        espaco(h + 2);
        doc.setDrawColor(225, 228, 236); doc.setLineWidth(0.3); doc.roundedRect(M, y, CW, h, 1.5, 1.5, "S");
        doc.setFillColor(...COR[sinal]); doc.rect(M, y, 1.8, h, "F");
        doc.setTextColor(...NAVY); doc.setFont("helvetica", "bold"); doc.setFontSize(9.5); doc.text(c.titulo, M + 5, y + 5.5);
        doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...CINZA); doc.text(txt, M + 5, y + 10);
        doc.setFontSize(7); doc.text(ref, M + 5, y + h - 2.5);
        doc.setTextColor(...NAVY); doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.text(c.valor, W - M - 4, y + 6.5, { align: "right" });
        doc.setFontSize(7.5); doc.setTextColor(...COR[sinal]); doc.text(`${ROTULO[sinal].toUpperCase()} · NOTA ${notaTxt(c.nota)}`, W - M - 4, y + 11.5, { align: "right" });
        doc.setFont("helvetica", "normal");
        y += h + 2;
      }
      y += 4;
    }
  }

  if (sec.premissas) { nova(); titulo("PREMISSAS", "Premissas de cálculo", "Índices econômicos e parâmetros usados no custo de capital (WACC) e nas projeções."); tabelas([tabelaPremissas(dados)]); }
  if (sec.demonstrativos) { nova(); titulo("DEMONSTRATIVOS", "DRE, Balanço e DFC", "Valores importados; a DFC é reconstruída pelo método indireto e conferida com o caixa do Balanço."); tabelas(tabelasDemonstrativos(dados, op.visaoDre)); }

  if (op.responsavel?.trim()) { espaco(25); y += 14; doc.setDrawColor(...NAVY); doc.line(M, y, M + 70, y); doc.setTextColor(...NAVY); doc.setFontSize(10); doc.text(op.responsavel, M, y + 5); doc.setFontSize(8.5); doc.setTextColor(...CINZA); const sub = [mk.cargo, mk.email, mk.telefone].filter((t) => t?.trim()).join(" · "); if (sub) doc.text(sub, M, y + 9.5); }

  const total = doc.getNumberOfPages();
  const agora = new Date().toLocaleString("pt-BR");
  for (let p = 2; p <= total; p++) {
    doc.setPage(p); doc.setFontSize(8); doc.setTextColor(...CINZA); doc.setFont("helvetica", "normal");
    if (mk.logoBranco && mk.logo) {
      doc.setFillColor(...NAVY); doc.rect(0, H - 16, W, 16, "F"); doc.setTextColor(255, 255, 255);
    } else { doc.setDrawColor(225, 228, 236); doc.setLineWidth(0.2); doc.line(M, H - 15, W - M, H - 15); }
    const temLogo = !!mk.logo;
    if (temLogo) desenharLogo(M, H - 13.5, 7, 22, false);
    const xT = temLogo ? M + 25 : M;
    const textoRodape = doc.splitTextToSize(`Laudo · ${nome} · gerado em ${agora}`, W - M - xT - 29) as string[];
    doc.text(textoRodape[0] ?? "Laudo", xT, H - 10);
    const rodapeResp = [op.responsavel?.trim(), contato].filter(Boolean).join(" · ");
    if (rodapeResp) doc.text((doc.splitTextToSize(rodapeResp, W - M - xT) as string[])[0] ?? "", xT, H - 6.5);
    doc.text(`Página ${p} de ${total}`, W - M, H - 10, { align: "right" });
  }
  if (op.apenasGerar) return doc.output("blob");
  doc.save(`${op.nomeArquivo || "Laudo_Tres_Demonstracoes"}.pdf`);
  return undefined;
}
