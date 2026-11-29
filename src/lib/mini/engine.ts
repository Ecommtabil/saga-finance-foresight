/**
 * Saga Mini — motor puro do DRE Gerencial de marketplaces.
 * Todas as telas, gráficos, simuladores e o PowerPoint leem daqui.
 */
export interface VendaBruta {
  empresa_id: string; marketplace: string; mes: string; sku: string; nome_produto: string;
  fornecedor?: string | null; unidades: number; receita: number; custo: number | null;
  tarifa_venda: number; tarifa_envio: number; receita_envio: number; cupom: number;
  comissao_afiliado: number; frete_entrega_direta: number; cancelamentos: number;
}
export interface Parametro { empresa_id: string | null; mes: string; aliquota_simples_pct: number }
export interface DespesaFixa { empresa_id: string | null; mes: string; nome: string; valor: number }

/** Linha de venda já normalizada: cancelada = tudo zero; taxas sempre positivas. */
export interface Venda extends VendaBruta { cancelada: boolean; semCusto: boolean }

const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);
const abs = (v: unknown) => Math.abs(n(v));

export function normalizarVenda(v: VendaBruta): Venda {
  const cancelada = abs(v.cancelamentos) > 0;
  const semCusto = v.custo === null || v.custo === undefined;
  if (cancelada) {
    return { ...v, unidades: 0, receita: 0, custo: semCusto ? null : 0, tarifa_venda: 0, tarifa_envio: 0, receita_envio: 0,
      cupom: 0, comissao_afiliado: 0, frete_entrega_direta: 0, cancelamentos: abs(v.cancelamentos), cancelada, semCusto };
  }
  return {
    ...v, unidades: n(v.unidades), receita: n(v.receita), custo: semCusto ? null : abs(v.custo),
    tarifa_venda: abs(v.tarifa_venda), tarifa_envio: abs(v.tarifa_envio), receita_envio: abs(v.receita_envio),
    cupom: abs(v.cupom), comissao_afiliado: abs(v.comissao_afiliado), frete_entrega_direta: abs(v.frete_entrega_direta),
    cancelamentos: 0, cancelada, semCusto,
  };
}

/** Maiúsculas, sem acento, sem espaços extras. */
export function normalizarNomeDespesa(nome: string) {
  return nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toUpperCase();
}

/** Empresa no mês → geral do mês → padrão do cliente. */
export function aliquotaSimples(params: Parametro[], padrao: number, empresaId: string, mes: string) {
  const esp = params.find((p) => p.empresa_id === empresaId && p.mes === mes);
  if (esp) return n(esp.aliquota_simples_pct);
  const geral = params.find((p) => p.empresa_id === null && p.mes === mes);
  if (geral) return n(geral.aliquota_simples_pct);
  return padrao;
}

export interface Totais {
  faturamento: number; simples: number; receitaLiquida: number; custo: number; lucroBruto: number;
  tarifaVenda: number; tarifaEnvio: number; receitaEnvio: number; cupom: number; comissao: number; frete: number;
  despesasVariaveis: number; margemContribuicao: number; unidades: number; linhasSemCusto: number; canceladas: number; valorCancelado: number;
}
export const totaisVazios = (): Totais => ({ faturamento: 0, simples: 0, receitaLiquida: 0, custo: 0, lucroBruto: 0, tarifaVenda: 0, tarifaEnvio: 0,
  receitaEnvio: 0, cupom: 0, comissao: 0, frete: 0, despesasVariaveis: 0, margemContribuicao: 0, unidades: 0, linhasSemCusto: 0, canceladas: 0, valorCancelado: 0 });

export const despesasVariaveisDe = (v: Pick<Venda, "tarifa_venda" | "tarifa_envio" | "receita_envio" | "cupom" | "comissao_afiliado" | "frete_entrega_direta">) =>
  v.tarifa_venda + v.tarifa_envio - v.receita_envio + v.cupom + v.comissao_afiliado + v.frete_entrega_direta;

export interface Contexto { params: Parametro[]; padrao: number }

/** Imposto calculado por linha com a alíquota da empresa daquela linha. */
export function simplesDaLinha(v: Venda, ctx: Contexto) {
  return v.receita * aliquotaSimples(ctx.params, ctx.padrao, v.empresa_id, v.mes) / 100;
}

export function somar(vendas: Venda[], ctx: Contexto): Totais {
  const t = totaisVazios();
  for (const v of vendas) {
    if (v.cancelada) { t.canceladas++; t.valorCancelado += v.cancelamentos; continue; }
    if (v.semCusto) t.linhasSemCusto++;
    t.faturamento += v.receita; t.simples += simplesDaLinha(v, ctx); t.custo += v.custo ?? 0;
    t.tarifaVenda += v.tarifa_venda; t.tarifaEnvio += v.tarifa_envio; t.receitaEnvio += v.receita_envio;
    t.cupom += v.cupom; t.comissao += v.comissao_afiliado; t.frete += v.frete_entrega_direta; t.unidades += v.unidades;
  }
  t.receitaLiquida = t.faturamento - t.simples;
  t.lucroBruto = t.receitaLiquida - t.custo;
  t.despesasVariaveis = t.tarifaVenda + t.tarifaEnvio - t.receitaEnvio + t.cupom + t.comissao + t.frete;
  t.margemContribuicao = t.lucroBruto - t.despesasVariaveis;
  return t;
}

/** Visão: null = consolidado (todas as despesas); id = só a loja e só as despesas dela. */
export function despesasDaVisao(desp: DespesaFixa[], empresaId: string | null, meses: string[]) {
  const set = new Set(meses);
  const porNome = new Map<string, number>();
  for (const d of desp) {
    if (!set.has(d.mes) || !(Math.abs(n(d.valor)) > 0)) continue;
    if (empresaId !== null && d.empresa_id !== empresaId) continue;
    const k = normalizarNomeDespesa(d.nome);
    porNome.set(k, (porNome.get(k) ?? 0) + Math.abs(n(d.valor)));
  }
  return porNome;
}

export interface Resultado extends Totais {
  despesasFixas: number; fixasPorNome: Map<string, number>; lucroLiquido: number;
  mcPct: number | null; pontoEquilibrio: number | null; pontoEquilibrioQtd: number | null; ticketMedio: number | null;
}

export function pontoEquilibrio(fixas: number, mc: number, faturamento: number, unidades: number) {
  const mcPct = faturamento > 0 ? (mc / faturamento) * 100 : null;
  const pe = mcPct !== null && mcPct > 0 ? fixas / (mcPct / 100) : null;
  const mcUnit = unidades > 0 ? mc / unidades : null;
  const qtd = mcUnit !== null && mcUnit > 0 ? fixas / mcUnit : null;
  return { mcPct, pe, qtd };
}

export function resultado(vendas: Venda[], desp: DespesaFixa[], ctx: Contexto, empresaId: string | null, meses: string[]): Resultado {
  const set = new Set(meses);
  const vs = vendas.filter((v) => set.has(v.mes) && (empresaId === null || v.empresa_id === empresaId));
  const t = somar(vs, ctx);
  const fixasPorNome = despesasDaVisao(desp, empresaId, meses);
  const despesasFixas = [...fixasPorNome.values()].reduce((a, b) => a + b, 0);
  const { mcPct, pe, qtd } = pontoEquilibrio(despesasFixas, t.margemContribuicao, t.faturamento, t.unidades);
  return { ...t, despesasFixas, fixasPorNome, lucroLiquido: t.margemContribuicao - despesasFixas, mcPct, pontoEquilibrio: pe, pontoEquilibrioQtd: qtd,
    ticketMedio: t.unidades > 0 ? t.faturamento / t.unidades : null };
}

/** Contribuição por marketplace: até a margem de contribuição; Simples por linha; nunca rateia fixas. */
export function porMarketplace(vendas: Venda[], ctx: Contexto) {
  const g = new Map<string, Venda[]>();
  for (const v of vendas) g.set(v.marketplace, [...(g.get(v.marketplace) ?? []), v]);
  return [...g.entries()].map(([marketplace, vs]) => ({ marketplace, ...somar(vs, ctx) })).sort((a, b) => b.faturamento - a.faturamento);
}

export interface LinhaProduto {
  chave: string; empresa_id: string; sku: string; nome: string; fornecedor: string; marketplace: string;
  unidades: number; receita: number; custo: number; simples: number; dv: number; margem: number; margemPct: number | null; semCusto: boolean;
}
export function porProduto(vendas: Venda[], ctx: Contexto): LinhaProduto[] {
  const g = new Map<string, LinhaProduto>();
  for (const v of vendas) {
    if (v.cancelada) continue;
    const chave = `${v.empresa_id}|${v.marketplace}|${v.sku || v.nome_produto}`;
    const p = g.get(chave) ?? { chave, empresa_id: v.empresa_id, sku: v.sku, nome: v.nome_produto, fornecedor: v.fornecedor ?? "", marketplace: v.marketplace,
      unidades: 0, receita: 0, custo: 0, simples: 0, dv: 0, margem: 0, margemPct: null, semCusto: false };
    p.unidades += v.unidades; p.receita += v.receita; p.custo += v.custo ?? 0; p.simples += simplesDaLinha(v, ctx); p.dv += despesasVariaveisDe(v);
    if (v.semCusto) p.semCusto = true;
    g.set(chave, p);
  }
  return [...g.values()].map((p) => { const margem = p.receita - p.custo - p.simples - p.dv; return { ...p, margem, margemPct: p.receita > 0 ? (margem / p.receita) * 100 : null }; });
}

/** Preço, Volume e Mix (por SKU). Volume + Preço + Mix + Novos + Perdidos = R1 − R0. */
export function pvm(base: Venda[], atual: Venda[]) {
  const agg = (vs: Venda[]) => { const m = new Map<string, { q: number; r: number; nome: string }>();
    for (const v of vs) { if (v.cancelada) continue; const k = v.sku || v.nome_produto; const x = m.get(k) ?? { q: 0, r: 0, nome: v.nome_produto }; x.q += v.unidades; x.r += v.receita; m.set(k, x); }
    return m; };
  const b = agg(base), a = agg(atual);
  const comuns = [...b.keys()].filter((k) => a.has(k) && b.get(k)!.q > 0 && a.get(k)!.q > 0);
  const Q0 = comuns.reduce((s, k) => s + b.get(k)!.q, 0), Q1 = comuns.reduce((s, k) => s + a.get(k)!.q, 0);
  const R0c = comuns.reduce((s, k) => s + b.get(k)!.r, 0);
  const fator = Q0 > 0 ? Q1 / Q0 : 0;
  let preco = 0, mixBase = 0;
  type Det = { sku: string; nome: string; q0: number; q1: number; r0: number; r1: number; volume: number; preco: number; mix: number; tipo: "comum" | "novo" | "perdido" };
  const detalhe: Det[] = comuns.map((k) => { const x0 = b.get(k)!, x1 = a.get(k)!; const p0 = x0.r / x0.q, p1 = x1.r / x1.q;
    const vol = x0.r * (fator - 1), mx = x1.q * p0 - x0.r * fator, pr = x1.q * (p1 - p0); preco += pr; mixBase += x1.q * p0;
    return { sku: k, nome: x1.nome, q0: x0.q, q1: x1.q, r0: x0.r, r1: x1.r, volume: vol, preco: pr, mix: mx, tipo: "comum" }; });
  const volume = R0c * (fator - 1), mix = mixBase - R0c * fator;
  const novosL = [...a.keys()].filter((k) => !comuns.includes(k) && a.get(k)!.r !== 0);
  const perdidosL = [...b.keys()].filter((k) => !comuns.includes(k) && b.get(k)!.r !== 0);
  const novos = novosL.reduce((s, k) => s + a.get(k)!.r, 0), perdidos = -perdidosL.reduce((s, k) => s + b.get(k)!.r, 0);
  for (const k of novosL) { const x = a.get(k)!; detalhe.push({ sku: k, nome: x.nome, q0: 0, q1: x.q, r0: 0, r1: x.r, volume: 0, preco: 0, mix: 0, tipo: "novo" }); }
  for (const k of perdidosL) { const x = b.get(k)!; detalhe.push({ sku: k, nome: x.nome, q0: x.q, q1: 0, r0: x.r, r1: 0, volume: 0, preco: 0, mix: 0, tipo: "perdido" }); }
  const r0 = [...b.values()].reduce((s, x) => s + x.r, 0), r1 = [...a.values()].reduce((s, x) => s + x.r, 0);
  return { r0, r1, volume, preco, mix, novos, perdidos, detalhe };
}

/** Ponte da variação do lucro entre dois resultados. */
export function ponteLucro(b: Resultado, a: Resultado, incluirFixas: boolean, ateContribuicaoAposSimples = false) {
  const itens = [
    { item: "Faturamento", valor: a.faturamento - b.faturamento },
    { item: "Custo", valor: -(a.custo - b.custo) },
    { item: "Simples", valor: -(a.simples - b.simples) },
    ...(ateContribuicaoAposSimples ? [] : [{ item: "Despesas variáveis", valor: -(a.despesasVariaveis - b.despesasVariaveis) }]),
    { item: "Cancelamentos", valor: 0 },
    ...(incluirFixas && !ateContribuicaoAposSimples ? [{ item: "Despesas fixas", valor: -(a.despesasFixas - b.despesasFixas) }] : []),
  ];
  const maior = itens.reduce((m, x) => (Math.abs(x.valor) > Math.abs(m.valor) ? x : m), itens[0]!);
  return { itens, maior: maior.item, total: itens.reduce((s, x) => s + x.valor, 0) };
}

/** AH% acumulada a partir do primeiro mês (primeiro = 0%). */
export function ahAcumulada(serie: number[]) {
  const b = serie[0] ?? 0;
  return serie.map((v, i) => (i === 0 ? 0 : b !== 0 ? ((v - b) / Math.abs(b)) * 100 : 0));
}
