import { ATIVIDADES, NOME_ATIVIDADE, CAMPOS_REGIME, ITENS_CUSTO, NOME_REGIME, REGIMES, normalizarEmpresa, produtoVazio, type EmpresaPreco, type Produto, type Regime } from "./engine";

type Tipo = "texto" | "moeda" | "pct" | "num";
interface Coluna { chave: keyof Produto; titulo: string; tipo: Tipo; aliases: string[] }

/** Colunas da aba "Produtos" — a mesma planilha alimenta Custo, Precificação e DRE. */
export const COLUNAS: Coluna[] = [
  { chave: "codigo", titulo: "Código", tipo: "texto", aliases: ["codigo", "sku", "cod"] },
  { chave: "nome", titulo: "Produto", tipo: "texto", aliases: ["produto", "nome", "descricao"] },
  { chave: "estrategia", titulo: "Estratégia de precificação", tipo: "texto", aliases: ["estrategia", "estrategia de precificacao", "nome da estrategia"] },
  { chave: "categoria", titulo: "Categoria", tipo: "texto", aliases: ["categoria", "grupo"] },
  { chave: "unidade", titulo: "Unidade", tipo: "texto", aliases: ["unidade", "un"] },
  { chave: "aquisicao", titulo: "Custo de aquisição (R$)", tipo: "moeda", aliases: ["custo de aquisicao", "aquisicao", "valor de compra", "materia prima"] },
  { chave: "icmsCompraPct", titulo: "ICMS na compra (%)", tipo: "pct", aliases: ["icms compra", "impostos na compra", "imposto compra", "credito de impostos"] },
  { chave: "pisCofinsCompraPct", titulo: "PIS/COFINS na compra (%)", tipo: "pct", aliases: ["pis cofins compra", "pis e cofins na compra"] },
  { chave: "ipiCompraPct", titulo: "IPI na compra (%)", tipo: "pct", aliases: ["ipi compra"] },
  { chave: "freteCompra", titulo: "Frete de compra (R$)", tipo: "moeda", aliases: ["frete de compra", "frete compra"] },
  { chave: "embalagem", titulo: "Embalagem (R$)", tipo: "moeda", aliases: ["embalagem"] },
  { chave: "maoDeObra", titulo: "Mão de obra (R$)", tipo: "moeda", aliases: ["mao de obra"] },
  { chave: "outrosCustos", titulo: "Outros custos (R$)", tipo: "moeda", aliases: ["outros custos", "outros"] },
  { chave: "impostoVendaPct", titulo: "Impostos sobre venda (%)", tipo: "pct", aliases: ["impostos sobre venda", "imposto venda", "impostos venda"] },
  { chave: "comissaoPct", titulo: "Comissão (%)", tipo: "pct", aliases: ["comissao"] },
  { chave: "taxasPct", titulo: "Taxas (%)", tipo: "pct", aliases: ["taxas", "taxa", "taxa cartao", "taxa marketplace"] },
  { chave: "freteVendaPct", titulo: "Frete de venda (%)", tipo: "pct", aliases: ["frete de venda", "frete venda"] },
  { chave: "despesaFixaPct", titulo: "Despesas fixas (%)", tipo: "pct", aliases: ["despesas fixas", "despesa fixa"] },
  { chave: "margemPct", titulo: "Margem desejada (%)", tipo: "pct", aliases: ["margem desejada", "margem", "lucro desejado"] },
  { chave: "precoPraticado", titulo: "Preço de mercado (R$)", tipo: "moeda", aliases: ["preco de mercado", "preco mercado", "preco de venda a mercado", "preco praticado", "preco de venda", "preco"] },
  { chave: "quantidade", titulo: "Quantidade (DRE)", tipo: "num", aliases: ["quantidade", "qtd", "qtde"] },
];

export const normalizar = (s: unknown) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

/** Lê número em formato BR (1.234,56), US (1,234.56) ou com "%". */
export function lerNumero(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  let t = String(v ?? "").replace(/[R$%\s\u00a0]/g, "");
  if (!t) return null;
  if (t.includes(",") && t.lastIndexOf(",") > t.lastIndexOf(".")) t = t.replace(/\./g, "").replace(",", ".");
  else t = t.replace(/,/g, "");
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

const EXEMPLOS: Array<Partial<Produto>> = [
  { codigo: "P001", nome: "Camiseta básica", categoria: "Vestuário", unidade: "un", aquisicao: 28, icmsCompraPct: 12, pisCofinsCompraPct: 0, freteCompra: 1.5, embalagem: 0.8, maoDeObra: 0, outrosCustos: 0.5, comissaoPct: 3, taxasPct: 4, freteVendaPct: 5, despesaFixaPct: 12, margemPct: 15, precoPraticado: 69.9, quantidade: 100 },
  { codigo: "P002", nome: "Caneca personalizada", categoria: "Presentes", unidade: "un", aquisicao: 9.5, icmsCompraPct: 18, freteCompra: 0.6, embalagem: 1.2, maoDeObra: 2.5, outrosCustos: 0.3, comissaoPct: 0, taxasPct: 16, freteVendaPct: 8, despesaFixaPct: 10, margemPct: 20, precoPraticado: 32.9, quantidade: 250 },
  { codigo: "P003", nome: "Kit organizador", categoria: "Casa", unidade: "kit", aquisicao: 42, icmsCompraPct: 18, ipiCompraPct: 5, freteCompra: 3, embalagem: 2, maoDeObra: 1.5, outrosCustos: 0, impostoVendaPct: 8.5, comissaoPct: 5, taxasPct: 3.5, freteVendaPct: 4, despesaFixaPct: 12, margemPct: 18, precoPraticado: 119, quantidade: 60 },
];
export const produtosExemplo = (novoId: () => string): Produto[] => EXEMPLOS.map((x) => ({ ...produtoVazio(novoId()), ...x }));

const PREFIXO_VENDA = "Venda — ";
const PREFIXO_CUSTO = "Compõe o custo — ";

type Cel = { v?: unknown; t?: string; z?: string; s?: Record<string, unknown> };
const HEAD = { fill: { fgColor: { rgb: "0F2A44" } }, font: { bold: true, color: { rgb: "FFFFFF" } }, alignment: { horizontal: "center", vertical: "center", wrapText: true } };

/** Planilha no formato de importação (modelo com exemplos ou os dados atuais). */
export async function gerarPlanilha(empresa: EmpresaPreco, produtos: Produto[]): Promise<Blob> {
  const XLSX = await import("xlsx-js-style");
  const linhas: (string | number | null)[][] = [COLUNAS.map((c) => c.titulo)];
  for (const p of produtos) linhas.push(COLUNAS.map((c) => { const v = p[c.chave]; return v === null || v === undefined ? null : (v as string | number); }));
  const ws = XLSX.utils.aoa_to_sheet(linhas);
  COLUNAS.forEach((c, i) => {
    (ws[XLSX.utils.encode_cell({ r: 0, c: i })] as Cel).s = HEAD;
    for (let r = 1; r < linhas.length; r++) {
      const cel = ws[XLSX.utils.encode_cell({ r, c: i })] as Cel | undefined;
      if (cel && typeof cel.v === "number" && c.tipo !== "texto") cel.z = c.tipo === "num" ? "#,##0.##" : "#,##0.00";
    }
  });
  ws["!cols"] = COLUNAS.map((c) => ({ wch: c.chave === "nome" ? 30 : 17 }));
  ws["!rows"] = [{ hpt: 32 }];
  const wsE = XLSX.utils.aoa_to_sheet([
    ["Campo", "Valor"],
    ["Razão social", empresa.razaoSocial],
    ["CNPJ", empresa.cnpj],
    ["Regime tributário", NOME_REGIME[empresa.regime]],
    ["Atividade da empresa", NOME_ATIVIDADE[empresa.atividade]],
    ...CAMPOS_REGIME[empresa.regime].map((c): [string, number] => [`${PREFIXO_VENDA}${c.rotulo}`, empresa.impostosVenda[c.chave] ?? 0]),
    ...ITENS_CUSTO.map((i): [string, string] => [`${PREFIXO_CUSTO}${i.rotulo}`, empresa.compoeCusto[i.chave] ? "Sim" : "Não"]),
    ["Tolerância da margem (p.p.)", empresa.toleranciaMargemPp],
  ]);
  (wsE["A1"] as Cel).s = HEAD; (wsE["B1"] as Cel).s = HEAD;
  wsE["!cols"] = [{ wch: 48 }, { wch: 30 }];
  const ajuda = XLSX.utils.aoa_to_sheet([
    ["Como preencher"],
    ["Uma linha por produto na aba Produtos. A mesma planilha alimenta Custo, Precificação e DRE do produto."],
    ["Estratégia de precificação: nome livre da abordagem de cada produto. Não modifica os cálculos."],
    ["Atividade da empresa: Indústria, Revenda ou Serviço. Créditos dependem da operação e devem ser confirmados pelo responsável tributário."],
    ["Valores em reais por unidade. Percentuais em número: 18 significa 18%."],
    ["ICMS, PIS/COFINS e IPI na compra (%): parcela do custo de aquisição que é cada imposto."],
    ["Impostos sobre venda (%): deixe em branco para usar os impostos do regime, informados na aba Empresa."],
    ["Preço de mercado: preço de venda praticado no mercado. O sistema calcula o preço sugerido e compara as margens."],
    ["Aba Empresa — Regime tributário: Simples Nacional, MEI, Lucro Presumido ou Lucro Real. As linhas \"Venda —\" mudam conforme o regime."],
    ["Aba Empresa — Compõe o custo: Sim ou Não para cada item. Imposto da compra com Não é tratado como crédito recuperável."],
    ["Aba Empresa — Tolerância da margem: diferença, em pontos percentuais, ainda considerada dentro da margem desejada."],
    ["Ao importar, produtos com o mesmo código (ou o mesmo nome) são atualizados; os demais são adicionados."],
  ]);
  ajuda["!cols"] = [{ wch: 110 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Produtos");
  XLSX.utils.book_append_sheet(wb, wsE, "Empresa");
  XLSX.utils.book_append_sheet(wb, ajuda, "Instruções");
  const out = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  return new Blob([out], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

export interface LeituraPlanilha { produtos: Omit<Produto, "id">[]; empresa: Partial<EmpresaPreco> | null; avisos: string[] }

export async function lerPlanilha(dados: ArrayBuffer): Promise<LeituraPlanilha> {
  const XLSX = await import("xlsx-js-style");
  const wb = XLSX.read(dados, { type: "array", cellNF: true });
  const avisos: string[] = [];
  const nomes = wb.SheetNames;
  const nomeProdutos = nomes.find((n) => normalizar(n).startsWith("produto")) ?? nomes.find((n) => !["empresa", "instrucoes"].includes(normalizar(n))) ?? nomes[0];
  const ws = nomeProdutos ? wb.Sheets[nomeProdutos] : undefined;
  if (!ws) return { produtos: [], empresa: null, avisos: ["A planilha não tem abas."] };
  const grade = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: null });
  const iCab = grade.findIndex((l) => l.some((c) => ["produto", "nome", "descricao"].includes(normalizar(c))));
  if (iCab < 0) return { produtos: [], empresa: null, avisos: ['Não encontrei a coluna "Produto" na planilha.'] };
  const cab = (grade[iCab] ?? []).map(normalizar);
  const mapa = new Map<keyof Produto, number>();
  for (const c of COLUNAS) {
    const alvo = [normalizar(c.titulo), ...c.aliases];
    const i = cab.findIndex((h) => alvo.includes(h));
    if (i >= 0) mapa.set(c.chave, i);
  }
  const produtos: Omit<Produto, "id">[] = [];
  for (let r = iCab + 1; r < grade.length; r++) {
    const linha = grade[r] ?? [];
    const nome = String(linha[mapa.get("nome") ?? -1] ?? "").trim();
    if (!nome) continue;
    const { id: _id, ...p } = produtoVazio("");
    const reg = p as Record<string, unknown>;
    for (const c of COLUNAS) {
      const i = mapa.get(c.chave);
      if (i === undefined) continue;
      const bruto = linha[i];
      if (c.tipo === "texto") { reg[c.chave] = String(bruto ?? "").trim(); continue; }
      let v = lerNumero(bruto);
      if (v !== null && c.tipo === "pct") {
        const cel = ws[XLSX.utils.encode_cell({ r, c: i })] as Cel | undefined;
        if (typeof bruto === "number" && typeof cel?.z === "string" && cel.z.includes("%")) v *= 100;
      }
      if (v !== null && v < 0) { avisos.push(`${nome}: valor negativo em "${c.titulo}" foi ignorado.`); v = null; }
      if (v === null) { if (c.chave === "impostoVendaPct" || c.chave === "precoPraticado") reg[c.chave] = null; continue; }
      reg[c.chave] = v;
    }
    if (!p.unidade) p.unidade = "un";
    if (!(p.quantidade > 0)) p.quantidade = 1;
    produtos.push(p);
  }
  if (!produtos.length) avisos.push("Nenhum produto encontrado na planilha.");

  let empresa: Partial<EmpresaPreco> | null = null;
  const nomeEmpresa = nomes.find((n) => normalizar(n) === "empresa");
  const wsE = nomeEmpresa ? wb.Sheets[nomeEmpresa] : undefined;
  if (wsE) {
    const bruto: Record<string, unknown> = {};
    const venda: Record<string, number> = {};
    const custo: Record<string, boolean> = {};
    const chaveVenda = new Map(REGIMES.flatMap((r) => CAMPOS_REGIME[r].map((c) => [normalizar(`${PREFIXO_VENDA}${c.rotulo}`), c.chave] as const)));
    const chaveCusto = new Map(ITENS_CUSTO.map((i) => [normalizar(`${PREFIXO_CUSTO}${i.rotulo}`), i.chave] as const));
    for (const l of XLSX.utils.sheet_to_json<unknown[]>(wsE, { header: 1, raw: true, defval: null })) {
      const k = normalizar(l[0]); const v = l[1];
      if (v === null || v === undefined || String(v).trim() === "") continue;
      const n = lerNumero(v);
      const sim = ["sim", "s", "x", "incluir", "inc", "true", "1"].includes(normalizar(v));
      const cv = chaveVenda.get(k), cc = chaveCusto.get(k);
      if (k === "razao social") bruto["razaoSocial"] = String(v).trim();
      else if (k === "cnpj") bruto["cnpj"] = String(v).trim();
      else if (k.startsWith("atividade")) {
        const atividade = ATIVIDADES.find((a) => [a, normalizar(NOME_ATIVIDADE[a])].includes(normalizar(v)));
        if (atividade) bruto["atividade"] = atividade; else avisos.push(`Atividade "${String(v)}" não reconhecida.`);
      } else if (k.startsWith("regime")) {
        const r = lerRegime(v);
        if (r) bruto["regime"] = r; else avisos.push(`Regime tributário "${String(v)}" não reconhecido.`);
      } else if (cv) { if (n !== null && n >= 0) venda[cv] = n; }
      else if (cc) custo[cc] = sim;
      else if (k.startsWith("tolerancia")) { if (n !== null && n >= 0) bruto["toleranciaMargemPp"] = n; }
      // Planilhas do modelo anterior.
      else if (k.startsWith("impostos na formacao")) bruto["impostosNoCusto"] = sim;
      else if (k.startsWith("impostos sobre vendas")) { if (n !== null && n >= 0) bruto["impostoVendaPadrao"] = n; }
    }
    if (Object.keys(venda).length) bruto["impostosVenda"] = venda;
    if (Object.keys(custo).length) bruto["compoeCusto"] = custo;
    const completa = normalizarEmpresa(bruto);
    empresa = {
      ...(bruto["razaoSocial"] ? { razaoSocial: completa.razaoSocial } : {}),
      ...(bruto["cnpj"] ? { cnpj: completa.cnpj } : {}),
      ...(bruto["atividade"] ? { atividade: completa.atividade } : {}),
      ...(bruto["toleranciaMargemPp"] !== undefined ? { toleranciaMargemPp: completa.toleranciaMargemPp } : {}),
      // Impostos e composição do custo dependem do regime: só entram quando a planilha o informa.
      ...(bruto["regime"] ? { regime: completa.regime, impostosVenda: completa.impostosVenda, compoeCusto: completa.compoeCusto } : {}),
    };
    if (!Object.keys(empresa).length) empresa = null;
  }
  return { produtos, empresa, avisos };
}

export function lerRegime(v: unknown): Regime | null {
  const t = normalizar(v);
  if (t.includes("simples")) return "simples";
  if (t === "mei" || t.includes("microempreendedor")) return "mei";
  if (t.includes("presumido")) return "presumido";
  if (t.includes("real")) return "real";
  return REGIMES.find((r) => r === t) ?? null;
}

/** Atualiza produtos pelo código (ou nome, sem código) e adiciona os novos. */
export function mesclarProdutos(atuais: Produto[], importados: Omit<Produto, "id">[], novoId: () => string) {
  const chave = (p: Pick<Produto, "codigo" | "nome">) => (p.codigo.trim() ? `c:${normalizar(p.codigo)}` : `n:${normalizar(p.nome)}`);
  const produtos = [...atuais];
  let novos = 0, atualizados = 0;
  for (const imp of importados) {
    const i = produtos.findIndex((p) => chave(p) === chave(imp));
    const atual = produtos[i];
    if (atual) { produtos[i] = { ...imp, id: atual.id }; atualizados++; }
    else { produtos.push({ ...imp, id: novoId() }); novos++; }
  }
  return { produtos, novos, atualizados };
}
