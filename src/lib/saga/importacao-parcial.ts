import * as XLSX from "xlsx";
import {
  CAMPOS_BP, CAMPOS_DFC, CAMPOS_DRE, PlanilhaError,
  parseBalanco, parseComplementos, parseDFC, parseDRE, parsePremissas,
} from "./parser";
import { montarModeloWb } from "./template";
import { GRUPO_POR_CATEGORIA, type TransacaoOFX } from "./ofx";
import type {
  Balanco, DFCImportada, DRE, DadosImportados, Modo, ParteImportacao, PartesImportadas, Premissas,
} from "./types";

/** Importação individual por demonstração. Mantém o formato de DadosImportados; partes ausentes ficam zeradas e marcadas em `partes`. */

export const PARTES: { id: ParteImportacao; nome: string; aba: string; descricao: string }[] = [
  { id: "dre", nome: "DRE", aba: "DRE", descricao: "Resultado dos 5 anos" },
  { id: "balanco", nome: "Balanço Patrimonial", aba: "Balanco", descricao: "Ativo, passivo e patrimônio líquido" },
  { id: "dfc", nome: "Fluxo de Caixa (DFC)", aba: "DFC", descricao: "FCO, investimentos, financiamento e capex" },
  { id: "premissas", nome: "Indicadores econômicos", aba: "Premissas", descricao: "Selic, IPCA, beta, custo da dívida, crescimento" },
  { id: "complementos", nome: "Complementos", aba: "Complementos", descricao: "Mercado, market share, regime e capex" },
];

const ZERO = () => [0, 0, 0, 0, 0];

export const PREMISSAS_PADRAO: Premissas = {
  selic: 0, cdi: 0, ipca: 0, rf: 0, beta: 1, erp: 0, aliquotaIR: 0.34, custoDivida: 0,
  dividaTotal: 0, equityMercado: 0, crescimentoPerp: 0.03, crescimentoProj: 0.05,
};

const vazioDre = (): DRE => Object.fromEntries(CAMPOS_DRE.map((c) => [c.key, ZERO()])) as unknown as DRE;
const vazioBp = (): Balanco => Object.fromEntries(CAMPOS_BP.map((c) => [c.key, ZERO()])) as unknown as Balanco;

/** Partes presentes; dados antigos (sem `partes`) contam como importação completa. */
export function partesDe(d: DadosImportados | null | undefined): PartesImportadas {
  if (!d) return { dre: false, balanco: false, dfc: false, premissas: false, complementos: false };
  return d.partes ?? { dre: true, balanco: !!d.balanco, dfc: !!d.dfc, premissas: true, complementos: !!d.complementos };
}

export function temParte(d: DadosImportados | null | undefined, p: ParteImportacao): boolean {
  return partesDe(d)[p];
}

export function dadosVazios(modo: Modo, anoBase = new Date().getFullYear() - 1): DadosImportados {
  return {
    modo, empresaPlanilha: "", anos: Array.from({ length: 5 }, (_, i) => anoBase - 4 + i),
    dre: vazioDre(), balanco: vazioBp(), premissas: { ...PREMISSAS_PADRAO }, rotulos: {},
    partes: { dre: false, balanco: false, dfc: false, premissas: false, complementos: false },
  };
}

/** Usa a aba com o nome esperado ou, num arquivo individual, a primeira aba. */
function soAba(wb: XLSX.WorkBook, nome: string): XLSX.WorkBook {
  const n = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const achada = wb.SheetNames.find((s) => n(s) === n(nome)) ?? wb.SheetNames[0];
  if (!achada) throw new PlanilhaError(nome, "Arquivo sem abas.");
  return { ...wb, SheetNames: [nome], Sheets: { [nome]: wb.Sheets[achada]! } };
}

/** Anos reais no cabeçalho (ex.: 2020…2024), quando o usuário os informou. */
function anosDoCabecalho(ws: XLSX.WorkSheet): number[] | null {
  const rows = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1 });
  const h = rows[0] ?? [];
  const anos = [1, 2, 3, 4, 5].map((j) => Number(h[j]));
  return anos.every((a) => Number.isInteger(a) && a > 1900 && a < 2200) ? anos : null;
}

export interface ResultadoParte {
  dados: DadosImportados;
  aviso?: string;
}

/** Lê o arquivo de uma única parte e mescla nos dados atuais, sem apagar as outras partes. */
export async function importarParte(
  file: File, parte: ParteImportacao, modo: Modo, atual: DadosImportados | null,
): Promise<ResultadoParte> {
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const base = atual ? structuredClone(atual) : dadosVazios(modo);
  const partes = { ...partesDe(atual) };
  base.partes = partes;
  base.modo = modo;
  const rotulos = (base.rotulos ??= {});
  const limparRotulos = (prefixo: string) => {
    for (const k of Object.keys(rotulos)) if (k.startsWith(prefixo + ".")) delete rotulos[k];
  };
  let aviso: string | undefined;
  const cabecalho = (aba: string) => {
    const anos = anosDoCabecalho(soAba(wb, aba).Sheets[aba]!);
    if (anos && !partes.premissas) base.anos = anos;
  };

  if (parte === "dre") {
    limparRotulos("dre");
    const { dre, contasExtras } = parseDRE(soAba(wb, "DRE"), rotulos);
    base.dre = dre;
    base.contasExtrasDre = contasExtras;
    cabecalho("DRE");
  } else if (parte === "balanco") {
    const aba = modo === "basica" ? "Balanco_Simplificado" : "Balanco";
    limparRotulos(modo === "basica" ? "bps" : "bp");
    base.balanco = parseBalanco(soAba(wb, aba), modo, rotulos);
    cabecalho(aba);
  } else if (parte === "dfc") {
    limparRotulos("dfc");
    base.dfc = { ...parseDFC(soAba(wb, "DFC"), rotulos), arquivo: file.name };
    cabecalho("DFC");
  } else if (parte === "premissas") {
    const { premissas, empresa, anoBase } = parsePremissas(soAba(wb, "Premissas"));
    base.premissas = premissas;
    if (empresa) base.empresaPlanilha = empresa;
    base.anos = Array.from({ length: 5 }, (_, i) => anoBase - 4 + i);
  } else {
    const c = parseComplementos(soAba(wb, "Complementos"));
    if (!c) throw new PlanilhaError("Complementos", "Aba Complementos não encontrada.");
    base.complementos = c;
    if (c.crescimentoMercado == null && c.marketShare == null && c.margemEbitdaSetor == null && !c.regimeTributario && !c.capex)
      aviso = "Nenhum campo de complementos foi preenchido.";
  }
  partes[parte] = true;
  return { dados: base, aviso };
}

/** Remove uma parte importada, voltando seus valores a zero. */
export function removerParte(atual: DadosImportados, parte: ParteImportacao): DadosImportados | null {
  const d = structuredClone(atual);
  const partes = { ...partesDe(atual), [parte]: false };
  d.partes = partes;
  if (parte === "dre") { d.dre = vazioDre(); d.contasExtrasDre = []; }
  if (parte === "balanco") d.balanco = vazioBp();
  if (parte === "dfc") d.dfc = undefined;
  if (parte === "premissas") d.premissas = { ...PREMISSAS_PADRAO };
  if (parte === "complementos") d.complementos = undefined;
  return Object.values(partes).some(Boolean) ? d : null;
}

/**
 * DFC a partir das transações do extrato (ferramenta de importação bruta / Fluxo Reverso).
 * Cada transação entra no ano da sua data; anos fora da janela são ignorados.
 */
export function dfcDeTransacoes(txs: TransacaoOFX[], anos: number[], arquivo?: string): { dfc: DFCImportada; ignoradas: number } {
  const dfc: DFCImportada = { fco: ZERO(), fci: ZERO(), fcf: ZERO(), capex: ZERO(), fonte: "ofx", arquivo };
  let ignoradas = 0;
  for (const t of txs) {
    const i = anos.indexOf(Number(t.data.slice(0, 4)));
    if (i < 0) { ignoradas++; continue; }
    const g = GRUPO_POR_CATEGORIA.get(t.categoria);
    if (g === "Investimento") {
      dfc.fci[i]! += t.valor;
      if (t.categoria === "inv_capex") dfc.capex[i]! += -t.valor;
    } else if (g === "Financiamento") dfc.fcf[i]! += t.valor;
    else dfc.fco[i]! += t.valor;
  }
  dfc.capex = dfc.capex.map((c) => Math.max(0, c));
  return { dfc, ignoradas };
}

/** Aplica uma DFC vinda do extrato; sem anos definidos, usa o último ano do extrato como ano base. */
export function aplicarDfcExtrato(
  txs: TransacaoOFX[], modo: Modo, atual: DadosImportados | null, arquivo?: string,
): ResultadoParte {
  const base = atual ? structuredClone(atual) : dadosVazios(modo);
  const partes = { ...partesDe(atual) };
  if (!partes.dre && !partes.balanco && !partes.premissas) {
    const ult = Math.max(...txs.map((t) => Number(t.data.slice(0, 4))).filter(Boolean));
    if (isFinite(ult)) base.anos = Array.from({ length: 5 }, (_, i) => ult - 4 + i);
  }
  const { dfc, ignoradas } = dfcDeTransacoes(txs, base.anos, arquivo);
  base.dfc = dfc;
  base.partes = { ...partes, dfc: true };
  return {
    dados: base,
    aviso: ignoradas ? `${ignoradas} transação(ões) fora do período ${base.anos[0]}–${base.anos[4]} foram ignoradas.` : undefined,
  };
}

// ---------- Planilhas modelo individuais ----------
export function gerarModeloParte(modo: Modo, parte: ParteImportacao): Blob {
  const modeloCompleto = montarModeloWb(modo, true);
  const aba = parte === "balanco" ? (modo === "basica" ? "Balanco_Simplificado" : "Balanco") : PARTES.find((p) => p.id === parte)!.aba;
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, modeloCompleto.Sheets[aba]!, aba);
  const buf = XLSX.write(wb, { type: "array", bookType: "xlsx" });
  return new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

export function baixarModeloParte(modo: Modo, parte: ParteImportacao) {
  const url = URL.createObjectURL(gerarModeloParte(modo, parte));
  const a = document.createElement("a");
  a.href = url;
  a.download = `SAGA_Modelo_${PARTES.find((p) => p.id === parte)!.aba}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export { CAMPOS_DFC };
