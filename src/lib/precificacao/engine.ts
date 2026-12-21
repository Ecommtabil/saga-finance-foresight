/**
 * Precificação Inteligente — motor puro (sem React, sem navegador).
 * Percentuais são guardados em pontos (18 = 18%). Telas, Excel e PDF leem daqui.
 */
export type Atividade = "industria" | "revenda" | "servico";
export const ATIVIDADES: Atividade[] = ["industria", "revenda", "servico"];
export const NOME_ATIVIDADE: Record<Atividade, string> = { industria: "Indústria", revenda: "Revenda", servico: "Serviço" };

export type Regime = "simples" | "mei" | "presumido" | "real";
export const REGIMES: Regime[] = ["simples", "mei", "presumido", "real"];
export const NOME_REGIME: Record<Regime, string> = {
  simples: "Simples Nacional", mei: "MEI", presumido: "Lucro Presumido", real: "Lucro Real",
};

/** Tributos sobre a venda. Cada regime usa um subconjunto (CAMPOS_REGIME). */
export type ChaveImposto = "das" | "dasMensal" | "faturamentoMensal" | "icms" | "iss" | "pis" | "cofins" | "ipi" | "irpj" | "csll" | "outros";
export interface CampoImposto { chave: ChaveImposto; rotulo: string; tipo: "pct" | "moeda"; /** Ponto de partida; o usuário ajusta à realidade da empresa. */ padrao: number }
export const ROTULO_IMPOSTO: Record<ChaveImposto, string> = {
  das: "DAS", dasMensal: "DAS mensal", faturamentoMensal: "Faturamento mensal", icms: "ICMS", iss: "ISS", pis: "PIS", cofins: "COFINS",
  ipi: "IPI", irpj: "IRPJ", csll: "CSLL", outros: "Outros tributos",
};
const campo = (chave: ChaveImposto, padrao: number, rotulo = `${ROTULO_IMPOSTO[chave]} (%)`, tipo: "pct" | "moeda" = "pct"): CampoImposto => ({ chave, rotulo, tipo, padrao });
const OUTROS = campo("outros", 0, "Outros tributos sobre a venda (%)");
export const CAMPOS_REGIME: Record<Regime, CampoImposto[]> = {
  simples: [campo("das", 6, "DAS — alíquota efetiva (%)"), OUTROS],
  mei: [campo("dasMensal", 0, "DAS mensal fixo (R$)", "moeda"), campo("faturamentoMensal", 0, "Faturamento médio mensal (R$)", "moeda"), OUTROS],
  presumido: [campo("icms", 18), campo("iss", 0), campo("pis", 0.65), campo("cofins", 3), campo("ipi", 0), campo("irpj", 1.2), campo("csll", 1.08), OUTROS],
  real: [campo("icms", 18), campo("iss", 0), campo("pis", 1.65), campo("cofins", 7.6), campo("ipi", 0), OUTROS],
};
export const NOTA_REGIME: Record<Regime, string> = {
  simples: "Use a alíquota efetiva do DAS da empresa. ICMS-ST ou DIFAL pagos à parte entram em Outros tributos.",
  mei: "O DAS do MEI é um valor fixo por mês; o sistema converte em percentual dividindo pelo faturamento médio mensal.",
  presumido: "PIS e COFINS cumulativos; IRPJ e CSLL calculados sobre a receita pela presunção de lucro (comércio: 1,20% e 1,08%). Ajuste o ICMS ao seu estado.",
  real: "PIS e COFINS não cumulativos. IRPJ e CSLL incidem sobre o lucro apurado e por isso não entram no preço. Ajuste o ICMS ao seu estado.",
};

/** Itens que o usuário marca para compor (ou não) o custo. A mercadoria sempre compõe. */
export type ItemCusto = "icms" | "pisCofins" | "ipi" | "frete" | "embalagem" | "maoDeObra" | "outros";
export const ITENS_CUSTO: Array<{ chave: ItemCusto; rotulo: string; imposto: boolean }> = [
  { chave: "icms", rotulo: "ICMS da compra", imposto: true },
  { chave: "pisCofins", rotulo: "PIS/COFINS da compra", imposto: true },
  { chave: "ipi", rotulo: "IPI da compra", imposto: true },
  { chave: "frete", rotulo: "Frete de compra", imposto: false },
  { chave: "embalagem", rotulo: "Embalagem", imposto: false },
  { chave: "maoDeObra", rotulo: "Mão de obra", imposto: false },
  { chave: "outros", rotulo: "Outros custos", imposto: false },
];
const custoCom = (icms: boolean, pisCofins: boolean): Record<ItemCusto, boolean> => ({ icms, pisCofins, ipi: true, frete: true, embalagem: true, maoDeObra: true, outros: true });
/** Imposto desmarcado = crédito recuperável (sai do custo). Sugestão por regime; o usuário altera. */
const SUGESTAO_CUSTO: Record<Regime, Record<ItemCusto, boolean>> = {
  simples: custoCom(true, true), mei: custoCom(true, true), presumido: custoCom(false, true), real: custoCom(false, false),
};
export const TOLERANCIA_PADRAO = 2;

export interface EmpresaPreco {
  razaoSocial: string;
  cnpj: string;
  regime: Regime;
  atividade: Atividade;
  /** Valores dos campos de CAMPOS_REGIME[regime]. */
  impostosVenda: Partial<Record<ChaveImposto, number>>;
  /** true = o item entra no custo do produto. */
  compoeCusto: Record<ItemCusto, boolean>;
  /** Faixa (em pontos percentuais) em torno da margem desejada considerada "dentro da margem". */
  toleranciaMargemPp: number;
}

export function sugestaoRegime(regime: Regime, atividade: Atividade = "revenda"): Pick<EmpresaPreco, "impostosVenda" | "compoeCusto"> {
  return {
    impostosVenda: Object.fromEntries(CAMPOS_REGIME[regime].map((c) => [c.chave, c.padrao])),
    compoeCusto: { ...SUGESTAO_CUSTO[regime], ipi: !(atividade === "industria" && (regime === "presumido" || regime === "real")) },
  };
}
export const empresaPadrao = (): EmpresaPreco => ({ razaoSocial: "", cnpj: "", regime: "simples", atividade: "revenda", ...sugestaoRegime("simples"), toleranciaMargemPp: TOLERANCIA_PADRAO });

const numero = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
const objeto = (v: unknown): Record<string, unknown> | null => (v !== null && typeof v === "object" ? (v as Record<string, unknown>) : null);

/** Completa uma empresa salva ou importada, inclusive do formato antigo (alíquota única e Incluir/Excluir). */
export function normalizarEmpresa(bruto: unknown): EmpresaPreco {
  const r = objeto(bruto) ?? {};
  const regime = REGIMES.find((x) => x === r["regime"]) ?? "simples";
  const atividade = ATIVIDADES.find((x) => x === r["atividade"]) ?? "revenda";
  const { impostosVenda, compoeCusto } = sugestaoRegime(regime, atividade);
  const venda = objeto(r["impostosVenda"]);
  const antiga = numero(r["impostoVendaPadrao"]);
  if (venda) {
    for (const c of CAMPOS_REGIME[regime]) { const v = numero(venda[c.chave]); if (v !== null) impostosVenda[c.chave] = v; }
  } else if (antiga !== null) {
    // Formato antigo: preserva o total informado em um único campo.
    for (const c of CAMPOS_REGIME[regime]) impostosVenda[c.chave] = 0;
    impostosVenda[regime === "simples" ? "das" : "outros"] = antiga;
  }
  const custo = objeto(r["compoeCusto"]);
  if (custo) {
    for (const i of ITENS_CUSTO) { const v = custo[i.chave]; if (typeof v === "boolean") compoeCusto[i.chave] = v; }
  } else if (typeof r["impostosNoCusto"] === "boolean") {
    for (const i of ITENS_CUSTO) compoeCusto[i.chave] = i.imposto ? r["impostosNoCusto"] : true;
  }
  return {
    razaoSocial: typeof r["razaoSocial"] === "string" ? r["razaoSocial"] : "",
    cnpj: typeof r["cnpj"] === "string" ? r["cnpj"] : "",
    regime, atividade, impostosVenda, compoeCusto,
    toleranciaMargemPp: numero(r["toleranciaMargemPp"]) ?? TOLERANCIA_PADRAO,
  };
}

export interface Produto {
  id: string;
  codigo: string;
  nome: string;
  categoria: string;
  /** Nome livre da abordagem; não altera a fórmula nem os percentuais. */
  estrategia: string;
  unidade: string;
  /** Valor pago na compra / insumos, por unidade, com impostos. */
  aquisicao: number;
  /** Parcelas do valor de compra que são imposto (%). */
  icmsCompraPct: number;
  pisCofinsCompraPct: number;
  ipiCompraPct: number;
  freteCompra: number;
  embalagem: number;
  maoDeObra: number;
  outrosCustos: number;
  /** null = usa os impostos do regime da empresa. */
  impostoVendaPct: number | null;
  comissaoPct: number;
  taxasPct: number;
  freteVendaPct: number;
  despesaFixaPct: number;
  margemPct: number;
  /** Preço de venda a mercado (o praticado). null = usa o sugerido. */
  precoPraticado: number | null;
  /** Quantidade usada na DRE do produto. */
  quantidade: number;
}

export function produtoVazio(id: string): Produto {
  return {
    id, codigo: "", nome: "", categoria: "", estrategia: "", unidade: "un",
    aquisicao: 0, icmsCompraPct: 0, pisCofinsCompraPct: 0, ipiCompraPct: 0, freteCompra: 0, embalagem: 0, maoDeObra: 0, outrosCustos: 0,
    impostoVendaPct: null, comissaoPct: 0, taxasPct: 0, freteVendaPct: 0, despesaFixaPct: 0, margemPct: 0,
    precoPraticado: null, quantidade: 1,
  };
}

/** Completa um produto salvo; o antigo "impostos na compra" único vira ICMS da compra. */
export function normalizarProduto(bruto: Partial<Produto> & { id: string; impostoCompraPct?: number }): Produto {
  const { impostoCompraPct, ...resto } = bruto;
  const p = { ...produtoVazio(bruto.id), ...resto };
  if (bruto.icmsCompraPct === undefined && typeof impostoCompraPct === "number") p.icmsCompraPct = impostoCompraPct;
  return p;
}

const pos = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);
const pct = (v: number | null | undefined) => Math.min(100, pos(v));

export interface ImpostoVenda { chave: string; rotulo: string; pct: number }
/** Impostos sobre a venda conforme o regime: total e abertura por tributo. */
export function impostosVendaEmpresa(e: EmpresaPreco): { total: number; itens: ImpostoVenda[] } {
  const itens: ImpostoVenda[] = [];
  if (e.regime === "mei") {
    const fat = pos(e.impostosVenda.faturamentoMensal);
    itens.push({ chave: "das", rotulo: "DAS (equivalente)", pct: fat > 0 ? Math.min(100, (pos(e.impostosVenda.dasMensal) / fat) * 100) : 0 });
  }
  for (const c of CAMPOS_REGIME[e.regime]) if (c.tipo === "pct") itens.push({ chave: c.chave, rotulo: ROTULO_IMPOSTO[c.chave], pct: pct(e.impostosVenda[c.chave]) });
  return { total: Math.min(100, itens.reduce((s, i) => s + i.pct, 0)), itens: itens.filter((i) => i.pct > 0) };
}

export type ChaveCusto = "mercadoria" | ItemCusto;
export interface Fatia<K extends string = string> { chave: K; rotulo: string; valor: number; pct: number }

export interface ResultadoCusto {
  /** Valor de compra com impostos + todos os demais valores informados. */
  custoBruto: number;
  impostoCompra: number;
  /** Impostos da compra desmarcados (crédito recuperável). */
  creditoExcluido: number;
  /** Demais itens desmarcados (frete, embalagem, mão de obra, outros). */
  foraDoCusto: number;
  custoUnitario: number;
  componentes: Fatia<ChaveCusto>[];
  /** Itens com valor que ficaram fora do custo. */
  excluidos: Fatia<ItemCusto>[];
}

export function calcularCusto(p: Produto, e: EmpresaPreco): ResultadoCusto {
  const aquisicao = pos(p.aquisicao);
  const valores: Record<ItemCusto, number> = {
    icms: (aquisicao * pct(p.icmsCompraPct)) / 100,
    pisCofins: (aquisicao * pct(p.pisCofinsCompraPct)) / 100,
    ipi: (aquisicao * pct(p.ipiCompraPct)) / 100,
    frete: pos(p.freteCompra), embalagem: pos(p.embalagem), maoDeObra: pos(p.maoDeObra), outros: pos(p.outrosCustos),
  };
  const impostoCompra = Math.min(aquisicao, valores.icms + valores.pisCofins + valores.ipi);
  const mercadoria = aquisicao - impostoCompra;
  const dentro: Array<[ChaveCusto, string, number]> = [["mercadoria", "Mercadoria / insumos", mercadoria]];
  const fora: Array<[ItemCusto, string, number]> = [];
  let creditoExcluido = 0, foraDoCusto = 0;
  for (const i of ITENS_CUSTO) {
    const v = valores[i.chave];
    if (e.compoeCusto[i.chave]) { dentro.push([i.chave, i.rotulo, v]); continue; }
    fora.push([i.chave, i.rotulo, v]);
    if (i.imposto) creditoExcluido += v; else foraDoCusto += v;
  }
  const custoUnitario = dentro.reduce((s, [, , v]) => s + v, 0);
  const custoBruto = custoUnitario + creditoExcluido + foraDoCusto;
  return {
    custoBruto, impostoCompra, creditoExcluido, foraDoCusto, custoUnitario,
    componentes: dentro.filter(([, , v]) => v > 0).map(([chave, rotulo, valor]) => ({ chave, rotulo, valor, pct: custoUnitario > 0 ? (valor / custoUnitario) * 100 : 0 })),
    excluidos: fora.filter(([, , v]) => v > 0).map(([chave, rotulo, valor]) => ({ chave, rotulo, valor, pct: custoBruto > 0 ? (valor / custoBruto) * 100 : 0 })),
  };
}

export type ChavePreco = "custo" | "impostos" | "comissao" | "taxas" | "frete" | "fixas" | "lucro";
export const ROTULO_PRECO: Record<ChavePreco, string> = {
  custo: "Custo do produto", impostos: "Impostos da venda", comissao: "Comissão", taxas: "Taxas",
  frete: "Frete de venda", fixas: "Despesas fixas", lucro: "Lucro",
};

export interface ResultadoPreco {
  custo: number;
  impostoVendaPct: number;
  /** Abertura dos impostos da venda por tributo (alíquotas); alíquota própria do produto vira uma linha só. */
  impostosVenda: ImpostoVenda[];
  /** Soma dos percentuais sobre o preço, sem a margem. */
  encargosPct: number;
  /** Preço que entrega a margem desejada; null se impossível (percentuais ≥ 100% ou custo zerado). */
  precoSugerido: number | null;
  precoEmUso: number | null;
  origem: "mercado" | "sugerido" | null;
  markup: number | null;
  lucroUnitario: number | null;
  /** Lucro ÷ preço em uso (%). */
  margemReal: number | null;
  /** Preço − custo − despesas variáveis (sem despesas fixas). */
  margemContribuicao: number | null;
  /** Partes positivas do preço em uso; lucro só entra quando há lucro. */
  composicao: Fatia<ChavePreco>[];
  alertas: string[];
}

export function calcularPreco(p: Produto, e: EmpresaPreco): ResultadoPreco {
  const custo = calcularCusto(p, e).custoUnitario;
  const doRegime = impostosVendaEmpresa(e);
  const proprio = p.impostoVendaPct !== null;
  const impostoVendaPct = proprio ? pct(p.impostoVendaPct) : doRegime.total;
  const impostosVenda: ImpostoVenda[] = proprio ? (impostoVendaPct > 0 ? [{ chave: "proprio", rotulo: "Alíquota própria do produto", pct: impostoVendaPct }] : []) : doRegime.itens;
  const partes: Array<[ChavePreco, number]> = [
    ["impostos", impostoVendaPct], ["comissao", pct(p.comissaoPct)], ["taxas", pct(p.taxasPct)],
    ["frete", pct(p.freteVendaPct)], ["fixas", pct(p.despesaFixaPct)],
  ];
  const encargosPct = partes.reduce((s, [, v]) => s + v, 0);
  const total = encargosPct + pct(p.margemPct);
  const alertas: string[] = [];
  if (custo <= 0) alertas.push("Informe o custo do produto na aba Custo.");
  if (total >= 100) alertas.push("Impostos, despesas e margem somam 100% ou mais do preço: não existe preço que atenda.");
  const precoSugerido = custo > 0 && total < 100 ? custo / (1 - total / 100) : null;
  const mercado = pos(p.precoPraticado) > 0 ? pos(p.precoPraticado) : null;
  const precoEmUso = mercado ?? precoSugerido;
  if (precoEmUso === null) {
    return { custo, impostoVendaPct, impostosVenda, encargosPct, precoSugerido, precoEmUso, origem: null, markup: null, lucroUnitario: null, margemReal: null, margemContribuicao: null, composicao: [], alertas };
  }
  const valores = partes.map(([chave, v]) => [chave, (precoEmUso * v) / 100] as [ChavePreco, number]);
  const encargos = valores.reduce((s, [, v]) => s + v, 0);
  const lucroUnitario = precoEmUso - custo - encargos;
  const fixas = valores.find(([c]) => c === "fixas")?.[1] ?? 0;
  if (lucroUnitario < 0) alertas.push("O preço de mercado não cobre custo, impostos e despesas: há prejuízo por unidade.");
  else if (mercado !== null && precoSugerido !== null && mercado < precoSugerido - 0.005) alertas.push("O preço de mercado está abaixo do sugerido: a margem desejada não é atingida.");
  const fatias: Array<[ChavePreco, number]> = [["custo", custo], ...valores, ["lucro", Math.max(0, lucroUnitario)]];
  return {
    custo, impostoVendaPct, impostosVenda, encargosPct, precoSugerido, precoEmUso,
    origem: mercado !== null ? "mercado" : "sugerido",
    markup: custo > 0 ? precoEmUso / custo : null,
    lucroUnitario,
    margemReal: (lucroUnitario / precoEmUso) * 100,
    margemContribuicao: lucroUnitario + fixas,
    composicao: fatias.filter(([, v]) => v > 0).map(([chave, valor]) => ({ chave, rotulo: ROTULO_PRECO[chave], valor, pct: (valor / precoEmUso) * 100 })),
    alertas,
  };
}

export type SituacaoMargem = "abaixo" | "dentro" | "acima" | "semPreco";
export const SITUACOES: SituacaoMargem[] = ["abaixo", "dentro", "acima", "semPreco"];
export const NOME_SITUACAO: Record<SituacaoMargem, string> = {
  abaixo: "Abaixo da margem", dentro: "Dentro da margem", acima: "Acima da margem", semPreco: "Sem preço de mercado",
};
export interface AnaliseMargem {
  estrategia: string;
  produtoId: string;
  nome: string;
  codigo: string;
  custo: number;
  margemDesejada: number;
  precoSugerido: number | null;
  precoMercado: number | null;
  /** Margem obtida vendendo ao preço de mercado (%). */
  margemMercado: number | null;
  /** Margem a mercado − margem desejada, em pontos percentuais. */
  diferencaPp: number | null;
  /** Preço de mercado − preço sugerido (R$). */
  diferencaPreco: number | null;
  situacao: SituacaoMargem;
}

/** Compara a margem do preço de mercado com a desejada, com a tolerância da empresa. */
export function analisarMargem(p: Produto, e: EmpresaPreco): AnaliseMargem {
  const r = calcularPreco(p, e);
  const base = { estrategia: p.estrategia, produtoId: p.id, nome: p.nome, codigo: p.codigo, custo: r.custo, margemDesejada: pct(p.margemPct), precoSugerido: r.precoSugerido };
  if (r.origem !== "mercado" || r.precoEmUso === null || r.margemReal === null) {
    return { ...base, precoMercado: null, margemMercado: null, diferencaPp: null, diferencaPreco: null, situacao: "semPreco" };
  }
  const diferencaPp = r.margemReal - base.margemDesejada;
  const tol = pos(e.toleranciaMargemPp) + 1e-9;
  return {
    ...base, precoMercado: r.precoEmUso, margemMercado: r.margemReal, diferencaPp,
    diferencaPreco: r.precoSugerido === null ? null : r.precoEmUso - r.precoSugerido,
    situacao: diferencaPp < -tol ? "abaixo" : diferencaPp > tol ? "acima" : "dentro",
  };
}

export interface RelatorioMargens { itens: AnaliseMargem[]; contagem: Record<SituacaoMargem, number>; tolerancia: number }
export function relatorioMargens(produtos: Produto[], e: EmpresaPreco): RelatorioMargens {
  const itens = produtos.map((p) => analisarMargem(p, e));
  const contagem: Record<SituacaoMargem, number> = { abaixo: 0, dentro: 0, acima: 0, semPreco: 0 };
  for (const i of itens) contagem[i.situacao]++;
  return { itens, contagem, tolerancia: pos(e.toleranciaMargemPp) };
}

export interface OperacaoDre {
  quantidade: number;
  /** Preço unitário desta operação; vazio usa o preço praticado ou o sugerido. */
  preco?: number | null;
  descontoPct?: number;
}
export type TipoLinhaDre = "receita" | "deducao" | "subtotal" | "resultado";
export interface LinhaDre { chave: string; rotulo: string; tipo: TipoLinhaDre; unitario: number; total: number; /** % da receita bruta. */ pct: number }
export interface ResultadoDre {
  quantidade: number;
  precoUnitario: number;
  receitaBruta: number;
  receitaLiquida: number;
  margemContribuicao: number;
  resultado: number;
  /** Resultado ÷ receita bruta (%). */
  margem: number;
  linhas: LinhaDre[];
  /** Destino de cada real da receita bruta (partes positivas). */
  composicao: Fatia[];
}

export function calcularDre(p: Produto, e: EmpresaPreco, op: OperacaoDre): ResultadoDre | null {
  const preco = calcularPreco(p, e);
  const precoUnitario = pos(op.preco) > 0 ? pos(op.preco) : preco.precoEmUso;
  if (precoUnitario === null) return null;
  const quantidade = pos(op.quantidade);
  const base = precoUnitario * (1 - pct(op.descontoPct) / 100);
  const u = {
    bruta: precoUnitario,
    descontos: precoUnitario - base,
    impostos: (base * preco.impostoVendaPct) / 100,
    custo: preco.custo,
    comissao: (base * pct(p.comissaoPct)) / 100,
    taxas: (base * pct(p.taxasPct)) / 100,
    frete: (base * pct(p.freteVendaPct)) / 100,
    fixas: (base * pct(p.despesaFixaPct)) / 100,
  };
  const liquida = base - u.impostos;
  const lucroBruto = liquida - u.custo;
  const mc = lucroBruto - u.comissao - u.taxas - u.frete;
  const resultado = mc - u.fixas;
  const def: Array<[string, string, TipoLinhaDre, number]> = [
    ["receitaBruta", "Receita bruta", "receita", u.bruta],
    ["descontos", "(−) Descontos", "deducao", -u.descontos],
    ["impostos", "(−) Impostos sobre vendas", "deducao", -u.impostos],
    ["receitaLiquida", "Receita líquida", "subtotal", liquida],
    ["custo", "(−) Custo dos produtos vendidos", "deducao", -u.custo],
    ["lucroBruto", "Lucro bruto", "subtotal", lucroBruto],
    ["comissao", "(−) Comissões", "deducao", -u.comissao],
    ["taxas", "(−) Taxas (cartão / marketplace)", "deducao", -u.taxas],
    ["frete", "(−) Frete de venda", "deducao", -u.frete],
    ["margemContribuicao", "Margem de contribuição", "subtotal", mc],
    ["fixas", "(−) Despesas fixas rateadas", "deducao", -u.fixas],
    ["resultado", "Resultado da operação", "resultado", resultado],
  ];
  // `|| 0` evita o zero negativo ("-R$ 0,00") nas deduções zeradas.
  const linhas = def.map(([chave, rotulo, tipo, v]) => { const unitario = v || 0; return { chave, rotulo, tipo, unitario, total: unitario * quantidade || 0, pct: (unitario / precoUnitario) * 100 || 0 }; });
  const fat: Array<[string, string, number]> = [
    ["custo", ROTULO_PRECO.custo, u.custo], ["impostos", ROTULO_PRECO.impostos, u.impostos], ["comissao", ROTULO_PRECO.comissao, u.comissao],
    ["taxas", ROTULO_PRECO.taxas, u.taxas], ["frete", ROTULO_PRECO.frete, u.frete], ["fixas", ROTULO_PRECO.fixas, u.fixas],
    ["descontos", "Descontos", u.descontos], ["lucro", ROTULO_PRECO.lucro, Math.max(0, resultado)],
  ];
  return {
    quantidade, precoUnitario,
    receitaBruta: precoUnitario * quantidade,
    receitaLiquida: liquida * quantidade,
    margemContribuicao: mc * quantidade,
    resultado: resultado * quantidade,
    margem: (resultado / precoUnitario) * 100,
    linhas,
    composicao: fat.filter(([, , v]) => v > 0).map(([chave, rotulo, v]) => ({ chave, rotulo, valor: v * quantidade, pct: (v / precoUnitario) * 100 })),
  };
}
