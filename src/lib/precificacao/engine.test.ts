import { describe, expect, it } from "vitest";
import { analisarMargem, calcularCusto, calcularDre, calcularPreco, empresaPadrao, impostosVendaEmpresa, normalizarEmpresa, normalizarProduto, produtoVazio, relatorioMargens, sugestaoRegime, type EmpresaPreco, type Produto, type Regime } from "./engine";
import { dadosParaIa, esquemaDadosIa, registroDaAnalise } from "./analise-ia";
import { gerarPlanilha, lerNumero, lerPlanilha, lerRegime, mesclarProdutos } from "./excel";

const empresa = (x: Partial<EmpresaPreco> = {}): EmpresaPreco => ({ ...empresaPadrao(), impostosVenda: { das: 10 }, ...x });
const doRegime = (regime: Regime): EmpresaPreco => ({ ...empresaPadrao(), regime, ...sugestaoRegime(regime) });
const semImpostos = { ...empresaPadrao().compoeCusto, icms: false, pisCofins: false, ipi: false };
const produto = (x: Partial<Produto> = {}): Produto => ({
  ...produtoVazio("p1"), nome: "Teste", aquisicao: 40, icmsCompraPct: 10, freteCompra: 5, embalagem: 2, maoDeObra: 2, outrosCustos: 1,
  comissaoPct: 5, taxasPct: 5, freteVendaPct: 0, despesaFixaPct: 10, margemPct: 20, ...x,
});

describe("custo", () => {
  it("inclui os impostos da compra no custo", () => {
    const c = calcularCusto(produto(), empresa());
    expect(c.custoUnitario).toBeCloseTo(50, 10);
    expect(c.creditoExcluido).toBe(0);
    expect(c.componentes.find((x) => x.chave === "icms")?.valor).toBeCloseTo(4, 10);
  });
  it("exclui os impostos da compra do custo", () => {
    const c = calcularCusto(produto(), empresa({ compoeCusto: semImpostos }));
    expect(c.custoUnitario).toBeCloseTo(46, 10);
    expect(c.creditoExcluido).toBeCloseTo(4, 10);
    expect(c.custoBruto).toBeCloseTo(50, 10);
    expect(c.componentes.some((x) => x.chave === "icms")).toBe(false);
    expect(c.excluidos.map((x) => x.chave)).toEqual(["icms"]);
  });
  it("componentes somam o custo unitário", () => {
    const c = calcularCusto(produto(), empresa());
    expect(c.componentes.reduce((s, x) => s + x.valor, 0)).toBeCloseTo(c.custoUnitario, 10);
    expect(c.componentes.reduce((s, x) => s + x.pct, 0)).toBeCloseTo(100, 8);
  });
  it("só os itens marcados compõem o custo", () => {
    const c = calcularCusto(produto(), empresa({ compoeCusto: { ...empresaPadrao().compoeCusto, frete: false, embalagem: false } }));
    expect(c.custoUnitario).toBeCloseTo(43, 10);
    expect(c.foraDoCusto).toBeCloseTo(7, 10);
    expect(c.creditoExcluido).toBe(0);
    expect(c.custoBruto).toBeCloseTo(50, 10);
  });
  it("separa ICMS, PIS/COFINS e IPI da compra", () => {
    const c = calcularCusto(produto({ icmsCompraPct: 10, pisCofinsCompraPct: 5, ipiCompraPct: 5 }), doRegime("real"));
    // Lucro Real: ICMS (4) e PIS/COFINS (2) são crédito; IPI (2) fica no custo.
    expect(c.creditoExcluido).toBeCloseTo(6, 10);
    expect(c.custoUnitario).toBeCloseTo(44, 10);
  });
});

describe("impostos por regime", () => {
  it("soma os tributos de cada regime", () => {
    expect(impostosVendaEmpresa(doRegime("simples")).total).toBeCloseTo(6, 10);
    expect(impostosVendaEmpresa(doRegime("presumido")).total).toBeCloseTo(18 + 0.65 + 3 + 1.2 + 1.08, 10);
    expect(impostosVendaEmpresa(doRegime("real")).total).toBeCloseTo(18 + 1.65 + 7.6, 10);
    expect(impostosVendaEmpresa(doRegime("real")).itens.map((i) => i.chave)).toEqual(["icms", "pis", "cofins"]);
  });
  it("MEI converte o DAS fixo em percentual do faturamento", () => {
    const e = { ...doRegime("mei"), impostosVenda: { dasMensal: 80, faturamentoMensal: 8000, outros: 0.5 } };
    expect(impostosVendaEmpresa(e).total).toBeCloseTo(1.5, 10);
    expect(impostosVendaEmpresa(doRegime("mei")).total).toBe(0);
  });
  it("crédito na compra segue o regime", () => {
    expect(doRegime("simples").compoeCusto).toMatchObject({ icms: true, pisCofins: true });
    expect(doRegime("presumido").compoeCusto).toMatchObject({ icms: false, pisCofins: true });
    expect(doRegime("real").compoeCusto).toMatchObject({ icms: false, pisCofins: false, ipi: true });
  });
  it("converte dados do formato antigo sem mudar o resultado", () => {
    const e = normalizarEmpresa({ razaoSocial: "X", regime: "presumido", impostosNoCusto: false, impostoVendaPadrao: 16 });
    expect(impostosVendaEmpresa(e).total).toBeCloseTo(16, 10);
    expect(e.compoeCusto).toMatchObject({ icms: false, pisCofins: false, ipi: false, frete: true });
    expect(normalizarProduto({ id: "a", impostoCompraPct: 12 }).icmsCompraPct).toBe(12);
  });
});

describe("preço", () => {
  it("preço sugerido = custo ÷ (1 − percentuais)", () => {
    // 10 + 5 + 5 + 0 + 10 + 20 = 50% → 50 ÷ 0,5 = 100
    const r = calcularPreco(produto(), empresa());
    expect(r.precoSugerido).toBeCloseTo(100, 10);
    expect(r.markup).toBeCloseTo(2, 10);
    expect(r.lucroUnitario).toBeCloseTo(20, 10);
    expect(r.margemReal).toBeCloseTo(20, 10);
    expect(r.origem).toBe("sugerido");
    expect(r.composicao.reduce((s, x) => s + x.valor, 0)).toBeCloseTo(100, 10);
  });
  it("imposto do produto substitui o padrão da empresa", () => {
    expect(calcularPreco(produto({ impostoVendaPct: 0 }), empresa()).precoSugerido).toBeCloseTo(50 / 0.6, 10);
  });
  it("preço praticado define a margem real", () => {
    const r = calcularPreco(produto({ precoPraticado: 80 }), empresa());
    expect(r.origem).toBe("mercado");
    expect(r.lucroUnitario).toBeCloseTo(80 - 50 - 80 * 0.3, 10);
    expect(r.margemReal).toBeCloseTo(7.5, 10);
    expect(r.alertas.some((a) => a.includes("abaixo do sugerido"))).toBe(true);
  });
  it("prejuízo não entra na pizza e gera alerta", () => {
    const r = calcularPreco(produto({ precoPraticado: 60 }), empresa());
    expect(r.lucroUnitario).toBeLessThan(0);
    expect(r.composicao.some((x) => x.chave === "lucro")).toBe(false);
    expect(r.alertas.some((a) => a.includes("prejuízo"))).toBe(true);
  });
  it("percentuais ≥ 100% não têm preço", () => {
    const r = calcularPreco(produto({ margemPct: 80 }), empresa());
    expect(r.precoSugerido).toBeNull();
    expect(r.precoEmUso).toBeNull();
  });
});

describe("produtos dentro, acima e abaixo da margem", () => {
  // custo 50, encargos 30%, margem desejada 20% → sugerido 100
  it("classifica pela margem obtida no preço de mercado", () => {
    expect(analisarMargem(produto({ precoPraticado: 100 }), empresa())).toMatchObject({ situacao: "dentro", precoSugerido: 100 });
    const abaixo = analisarMargem(produto({ precoPraticado: 80 }), empresa());
    expect(abaixo.situacao).toBe("abaixo");
    expect(abaixo.margemMercado).toBeCloseTo(7.5, 10);
    expect(abaixo.diferencaPp).toBeCloseTo(-12.5, 10);
    expect(abaixo.diferencaPreco).toBeCloseTo(-20, 10);
    const acima = analisarMargem(produto({ precoPraticado: 125 }), empresa());
    expect(acima.situacao).toBe("acima");
    expect(acima.margemMercado).toBeCloseTo(30, 10);
  });
  it("a tolerância define a faixa dentro da margem", () => {
    // 97: margem 18,45% → 1,55 p.p. abaixo
    expect(analisarMargem(produto({ precoPraticado: 97 }), empresa({ toleranciaMargemPp: 2 })).situacao).toBe("dentro");
    expect(analisarMargem(produto({ precoPraticado: 97 }), empresa({ toleranciaMargemPp: 1 })).situacao).toBe("abaixo");
  });
  it("sem preço de mercado não classifica, mas calcula o sugerido", () => {
    expect(analisarMargem(produto(), empresa())).toMatchObject({ situacao: "semPreco", precoSugerido: 100, precoMercado: null });
  });
  it("conta os produtos por situação", () => {
    const r = relatorioMargens([produto({ precoPraticado: 80 }), produto({ precoPraticado: 100 }), produto({ precoPraticado: 125 }), produto()], empresa());
    expect(r.contagem).toEqual({ abaixo: 1, dentro: 1, acima: 1, semPreco: 1 });
  });
});

describe("DRE do produto", () => {
  it("fecha com a margem desejada no preço sugerido", () => {
    const d = calcularDre(produto(), empresa(), { quantidade: 10 });
    expect(d?.receitaBruta).toBeCloseTo(1000, 8);
    expect(d?.receitaLiquida).toBeCloseTo(900, 8);
    expect(d?.margemContribuicao).toBeCloseTo(300, 8);
    expect(d?.resultado).toBeCloseTo(200, 8);
    expect(d?.margem).toBeCloseTo(20, 8);
  });
  it("as linhas de dedução levam da receita ao resultado", () => {
    const d = calcularDre(produto(), empresa(), { quantidade: 7, preco: 90, descontoPct: 10 });
    const soma = d!.linhas.filter((l) => l.tipo === "receita" || l.tipo === "deducao").reduce((s, l) => s + l.total, 0);
    expect(soma).toBeCloseTo(d!.resultado, 8);
    expect(d!.linhas.find((l) => l.chave === "descontos")?.total).toBeCloseTo(-63, 8);
  });
  it("sem preço não há DRE", () => {
    expect(calcularDre(produto({ aquisicao: 0, freteCompra: 0, embalagem: 0, maoDeObra: 0, outrosCustos: 0 }), empresa(), { quantidade: 1 })).toBeNull();
  });
});

describe("planilha", () => {
  it("lê números BR, US e percentuais", () => {
    expect(lerNumero("1.234,56")).toBe(1234.56);
    expect(lerNumero("1,234.56")).toBe(1234.56);
    expect(lerNumero("18%")).toBe(18);
    expect(lerNumero("")).toBeNull();
    expect(lerRegime("Lucro Presumido")).toBe("presumido");
  });
  it("exporta e reimporta os mesmos dados", async () => {
    const p = produto({ codigo: "A1", impostoVendaPct: null, precoPraticado: 99.9, quantidade: 12 });
    const blob = await gerarPlanilha({ ...doRegime("real"), razaoSocial: "Loja X", impostosVenda: { ...doRegime("real").impostosVenda, icms: 12 }, compoeCusto: { ...doRegime("real").compoeCusto, frete: false }, toleranciaMargemPp: 3 }, [p]);
    const lido = await lerPlanilha(await blob.arrayBuffer());
    const { id: _id, ...esperado } = p;
    expect(lido.produtos).toEqual([esperado]);
    expect(lido.empresa).toMatchObject({ razaoSocial: "Loja X", regime: "real", toleranciaMargemPp: 3 });
    expect(lido.empresa?.impostosVenda).toMatchObject({ icms: 12, pis: 1.65, cofins: 7.6 });
    expect(lido.empresa?.compoeCusto).toMatchObject({ icms: false, pisCofins: false, frete: false, embalagem: true });
  });
  it("mescla pelo código e adiciona os novos", () => {
    const { id: _a, ...igual } = produto({ codigo: "A1", aquisicao: 99 });
    const { id: _b, ...novo } = produto({ codigo: "B2", nome: "Outro" });
    const r = mesclarProdutos([produto({ codigo: "a1" })], [igual, novo], () => "novo");
    expect(r).toMatchObject({ novos: 1, atualizados: 1 });
    expect(r.produtos[0]).toMatchObject({ id: "p1", aquisicao: 99 });
    expect(r.produtos[1]?.id).toBe("novo");
  });
});

describe("dados para a análise com IA", () => {
  it("envia os números do motor, só de produtos com preço de mercado", () => {
    const d = dadosParaIa(empresa(), [produto({ id: "a", nome: "A", precoPraticado: 80 }), produto({ id: "b", nome: "B", precoPraticado: 125 }), produto({ id: "c", nome: "C" })]);
    expect(d?.contagem).toEqual({ abaixo: 1, dentro: 0, acima: 1, semPreco: 1 });
    expect(d?.produtos.map((p) => p.nome)).toEqual(["A", "B"]);
    expect(d?.produtos[0]).toMatchObject({ situacao: "Abaixo da margem", precoSugerido: 100, margemMercadoPct: 7.5, diferencaPp: -12.5 });
    expect(esquemaDadosIa.safeParse(d).success).toBe(true);
  });
  it("sem preço de mercado não há o que analisar", () => {
    expect(dadosParaIa(empresa(), [produto()])).toBeNull();
  });
  it("o histórico guarda o projeto e os produtos considerados", () => {
    const d = dadosParaIa(empresa(), [produto({ id: "a", nome: "A", precoPraticado: 80 }), produto({ id: "b", nome: "B", precoPraticado: 125 }), produto({ id: "c", nome: "C" })]);
    if (!d) throw new Error("sem dados");
    const analise = { resumo: "r", abaixo: "", dentro: "", acima: "", fatores: [], recomendacoes: [] };
    const reg = registroDaAnalise({ id: "p1", nome: " Loja Sul " }, d, analise);
    expect(reg).toMatchObject({ projeto_id: "p1", projeto_nome: "Loja Sul", qtd_produtos: 2, analise });
    expect(reg.dados.produtos.map((p) => p.nome)).toEqual(["A", "B"]);
  });
});


describe("atividade e estratégia", () => {
  it.each(["real", "presumido"] as const)("sugere crédito de IPI na indústria em %s e o mesmo motor desconta do custo", (regime) => {
    const e = empresa({ regime, atividade: "industria", ...sugestaoRegime(regime, "industria") });
    const p = produto({ aquisicao: 100, icmsCompraPct: 0, ipiCompraPct: 5, freteCompra: 0, embalagem: 0, maoDeObra: 0, outrosCustos: 0 });
    expect(e.compoeCusto.ipi).toBe(false);
    expect(calcularCusto(p, e).custoUnitario).toBe(95);
    expect(calcularCusto(p, e).creditoExcluido).toBe(5);
  });
  it.each(["simples", "mei"] as const)("não sugere crédito de IPI para indústria em %s", (regime) => {
    expect(sugestaoRegime(regime, "industria").compoeCusto.ipi).toBe(true);
  });
  it.each(["revenda", "servico"] as const)("mantém IPI no custo na sugestão de %s", (atividade) => {
    expect(sugestaoRegime("real", atividade).compoeCusto.ipi).toBe(true);
  });
  it("preserva escolhas salvas e completa dados legados sem mudar o custo", () => {
    const e = normalizarEmpresa({ ...empresa(), atividade: "industria", regime: "real", compoeCusto: { ...empresa().compoeCusto, ipi: true } });
    expect(e.compoeCusto.ipi).toBe(true);
    const { atividade: _atividade, ...legado } = empresa();
    expect(normalizarEmpresa(legado).atividade).toBe("revenda");
    const { estrategia: _estrategia, ...antigo } = produto();
    expect(normalizarProduto(antigo).estrategia).toBe("");
    expect(calcularPreco(normalizarProduto(antigo), normalizarEmpresa(legado)).precoSugerido).toBe(100);
  });
  it("o nome identifica a estratégia sem alterar os cálculos de preço", () => {
    const p = produto({ estrategia: "Premium" });
    expect(calcularPreco(p, empresa())).toEqual(calcularPreco(produto(), empresa()));
    expect(analisarMargem(p, empresa()).estrategia).toBe("Premium");
  });
  it("Excel preserva atividade, estratégia e escolha de crédito de IPI", async () => {
    const e = empresa({ regime: "real", atividade: "industria", ...sugestaoRegime("real", "industria") });
    const p = produto({ estrategia: "Penetração de mercado" });
    const blob = await gerarPlanilha(e, [p]);
    const lido = await lerPlanilha(await blob.arrayBuffer());
    expect(lido.empresa).toMatchObject({ atividade: "industria", regime: "real", compoeCusto: { ipi: false } });
    expect(lido.produtos[0]?.estrategia).toBe("Penetração de mercado");
  });
});
