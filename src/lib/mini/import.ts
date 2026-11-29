import * as XLSX from "xlsx";
import { normalizarNomeDespesa } from "./engine";

const chave = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

const APELIDOS: Record<string, string[]> = {
  empresa: ["empresa", "loja", "conta", "cnpj"],
  data: ["datadavenda", "data", "datavenda", "mes", "competencia", "periodo"],
  marketplace: ["marketplace", "canal", "plataforma", "origem"],
  sku: ["sku", "codigo", "codigosku"],
  produto: ["produto", "nomeproduto", "titulo", "tituloanuncio", "descricao", "anuncio"],
  fornecedor: ["fornecedor", "marca"],
  estado: ["estado", "uf"],
  unidades: ["unidades", "quantidade", "qtd", "qtde"],
  receita: ["receitaporproduto", "receita", "faturamento", "valorvenda", "receitaprodutos", "valor"],
  custo: ["custo", "custoproduto", "cmv", "custototal"],
  tarifa_venda: ["tarifadevendaeimpostos", "tarifadevenda", "tarifavenda", "comissao", "taxavenda"],
  tarifa_envio: ["tarifadeenvio", "tarifaenvio", "custoenvio", "frete"],
  receita_envio: ["receitaporenvio", "receitaenvio", "fretecobrado"],
  cupom: ["cupom", "cupons", "desconto"],
  comissao_afiliado: ["comissaoafiliado", "afiliado", "comissaodeafiliado"],
  frete_entrega_direta: ["freteentregadireta", "entregadireta"],
  cancelamentos: ["cancelamentosereembolsos", "cancelamentos", "reembolsos", "cancelamento"],
};

const MESES_EXT: Record<string, number> = { janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12,
  jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12 };
const pad = (m: number) => String(m).padStart(2, "0");

/** ISO, dd/mm/aaaa (com hora), mm/aaaa, "31 de julho de 2026 13:21 hs.", número serial do Excel. → AAAA-MM */
export function parseMes(v: unknown): string | null {
  if (v instanceof Date && !Number.isNaN(v.getTime())) return `${v.getFullYear()}-${pad(v.getMonth() + 1)}`;
  if (typeof v === "number" && v > 20000 && v < 80000) { const d = XLSX.SSF.parse_date_code(v); return d ? `${d.y}-${pad(d.m)}` : null; }
  const s = String(v ?? "").trim().toLowerCase();
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{1,2})/); if (m) return `${m[1]}-${pad(+m[2]!)}`;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/); if (m) { const a = m[3]!.length === 2 ? `20${m[3]}` : m[3]; return `${a}-${pad(+m[2]!)}`; }
  m = s.match(/^(\d{1,2})[/.-](\d{4})$/); if (m) return `${m[2]}-${pad(+m[1]!)}`;
  const semAc = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  m = semAc.match(/(?:(\d{1,2})\s+de\s+)?([a-z]+)\.?\s*(?:de\s+|\/\s*)?(\d{4})/); if (m && MESES_EXT[m[2]!]) return `${m[3]}-${pad(MESES_EXT[m[2]!]!)}`;
  return null;
}

export function parseNumero(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  let s = String(v ?? "").trim(); if (!s) return null;
  const neg = /^\(.*\)$/.test(s) || s.includes("-");
  s = s.replace(/[R$\s()-]/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const x = Number(s); return Number.isFinite(x) ? (neg ? -x : x) : null;
}

export interface LinhaImportada {
  empresa: string; mes: string; marketplace: string; sku: string; nome_produto: string; fornecedor: string | null;
  unidades: number; receita: number; custo: number | null; tarifa_venda: number; tarifa_envio: number; receita_envio: number;
  cupom: number; comissao_afiliado: number; frete_entrega_direta: number; cancelamentos: number;
}
export interface ResultadoImportacao { linhas: LinhaImportada[]; meses: string[]; empresas: string[]; aba: string; ignoradas: number; semCusto: number; avisos: string[] }

function escolherAba(wb: XLSX.WorkBook) {
  const nomes = wb.SheetNames.filter((n) => !/instru|leia|ajuda|orienta/i.test(n));
  return nomes.find((n) => /venda/i.test(n)) ?? nomes[0] ?? wb.SheetNames[0]!;
}

export function lerVendas(buf: ArrayBuffer): ResultadoImportacao {
  const wb = XLSX.read(buf, { type: "array", cellDates: true });
  const aba = escolherAba(wb);
  const matriz = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[aba]!, { header: 1, defval: null, raw: true });
  // cabeçalho = primeira linha (nas 10 primeiras) que tem Receita e Data
  let hi = matriz.slice(0, 10).findIndex((r) => { const ks = (r ?? []).map((c) => chave(String(c ?? ""))); return ks.some((k) => APELIDOS.receita!.includes(k)) && ks.some((k) => APELIDOS.data!.includes(k)); });
  if (hi < 0) hi = 0;
  const cab = (matriz[hi] ?? []).map((c) => chave(String(c ?? "")));
  const col: Record<string, number> = {};
  for (const [campo, aps] of Object.entries(APELIDOS)) { for (const ap of aps) { const i = cab.indexOf(ap); if (i >= 0) { col[campo] = i; break; } } }
  const avisos: string[] = [];
  if (col["receita"] === undefined) avisos.push("Coluna de receita não encontrada.");
  if (col["data"] === undefined) avisos.push("Coluna de data não encontrada.");
  const linhas: LinhaImportada[] = []; let ignoradas = 0;
  for (const r of matriz.slice(hi + 1)) {
    if (!r || r.every((c) => c === null || c === "")) continue;
    const g = (k: string) => (col[k] !== undefined ? r[col[k]!] : null);
    const mes = parseMes(g("data"));
    const receita = parseNumero(g("receita"));
    if (!mes || receita === null) { ignoradas++; continue; }
    const num0 = (k: string) => parseNumero(g(k)) ?? 0;
    linhas.push({
      empresa: String(g("empresa") ?? "").trim() || "Empresa principal", mes, marketplace: String(g("marketplace") ?? "").trim() || "Outros",
      sku: String(g("sku") ?? "").trim(), nome_produto: String(g("produto") ?? "").trim() || String(g("sku") ?? "").trim(), fornecedor: String(g("fornecedor") ?? "").trim() || null,
      unidades: num0("unidades"), receita, custo: parseNumero(g("custo")), tarifa_venda: Math.abs(num0("tarifa_venda")), tarifa_envio: Math.abs(num0("tarifa_envio")),
      receita_envio: Math.abs(num0("receita_envio")), cupom: Math.abs(num0("cupom")), comissao_afiliado: Math.abs(num0("comissao_afiliado")),
      frete_entrega_direta: Math.abs(num0("frete_entrega_direta")), cancelamentos: Math.abs(num0("cancelamentos")),
    });
  }
  const meses = [...new Set(linhas.map((l) => l.mes))].sort();
  const empresas = [...new Set(linhas.map((l) => l.empresa))];
  return { linhas, meses, empresas, aba, ignoradas, semCusto: linhas.filter((l) => l.custo === null).length, avisos };
}

export function lerDespesas(buf: ArrayBuffer): Array<{ nome: string; valor: number }> {
  const wb = XLSX.read(buf, { type: "array" });
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[escolherAba(wb)]!, { defval: null });
  const out: Array<{ nome: string; valor: number }> = [];
  for (const r of rows) {
    const ks = Object.keys(r);
    const kn = ks.find((k) => chave(k) === "despesa" || chave(k) === "nome"), kv = ks.find((k) => chave(k) === "valor");
    if (!kn || !kv) continue;
    const nome = normalizarNomeDespesa(String(r[kn] ?? "")); const valor = Math.abs(parseNumero(r[kv]) ?? 0);
    if (nome) out.push({ nome, valor });
  }
  return out;
}

function baixar(wb: XLSX.WorkBook, nome: string) { XLSX.writeFile(wb, nome); }

export function baixarModeloVendas() {
  const cab = ["Empresa", "Data da Venda", "Marketplace", "SKU", "Produto", "Fornecedor", "Estado", "Unidades", "Receita por Produto", "Custo", "Tarifa de Venda e Impostos",
    "Tarifa de Envio", "Receita por Envio", "Cupom", "Comissão Afiliado", "Frete Entrega Direta", "Cancelamentos e Reembolsos"];
  const ex = [
    ["Loja A", "15/09/2026", "Mercado Livre", "SKU-001", "Fone Bluetooth X", "Fornecedor 1", "SP", 3, 299.7, 120, -45.5, -25, 10, 0, 0, 0, 0],
    ["Loja A", "2026-09-20", "Shopee", "SKU-002", "Capa de Celular", "Fornecedor 2", "RJ", 10, 199, null, -39.8, -15, 0, -5, 0, 0, 0],
    ["Loja B", "30 de setembro de 2026 13:21 hs.", "Amazon", "SKU-003", "Carregador Turbo", "Fornecedor 1", "MG", 2, 159.8, 60, -24, -18, 0, 0, -8, 0, -159.8],
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([cab, ...ex]), "Vendas");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Instruções"], ["Uma linha por SKU/mês/empresa/marketplace."], ["Datas: ISO, dd/mm/aaaa, mês/ano ou por extenso."],
    ["Custo vazio = custo não cadastrado (não bloqueia a importação)."], ["Taxas, cupons e cancelamentos podem vir negativos: viram positivos."], ["Linhas com cancelamento contam zero em todas as análises."],
    ["Importar atualiza só os meses presentes no arquivo."]]), "Instruções");
  baixar(wb, "SagaMini_Modelo_Vendas.xlsx");
}

export function baixarModeloDespesas() {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["DESPESA", "VALOR"], ["ALUGUEL", 3500], ["CONTADOR", 900], ["PRO-LABORE", 6000]]), "Despesas");
  baixar(wb, "SagaMini_Modelo_Despesas_Fixas.xlsx");
}
