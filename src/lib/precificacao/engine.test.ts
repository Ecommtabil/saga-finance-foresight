import { describe, expect, it } from "vitest";
import { calcularCusto, calcularDre, calcularPreco, empresaPadrao, produtoVazio, type EmpresaPreco, type Produto } from "./engine";
import { gerarPlanilha, lerNumero, lerPlanilha, lerRegime, mesclarProdutos } from "./excel";

const empresa = (x: Partial<EmpresaPreco> = {}): EmpresaPreco => ({ ...empresaPadrao(), impostoVendaPadrao: 10, impostosNoCusto: true, ...x });
const produto = (x: Partial<Produto> = {}): Produto => ({
  ...produtoVazio("p1"), nome: "Teste", aquisicao: 40, impostoCompraPct: 10, freteCompra: 5, embalagem: 2, maoDeObra: 2, outrosCustos: 1,
  comissaoPct: 5, taxasPct: 5, freteVendaPct: 0, despesaFixaPct: 10, margemPct: 20, ...x,
});

describe("custo", () => {
  it("inclui os impostos da compra no custo", () => {
    const c = calcularCusto(produto(), empresa());
    expect(c.custoUnitario).toBeCloseTo(50, 10);
    expect(c.creditoExcluido).toBe(0);
    expect(c.componentes.find((x) => x.chave === "impostos")?.valor).toBeCloseTo(4, 10);
  });
  it("exclui os impostos da compra do custo", () => {
    const c = calcularCusto(produto(), empresa({ impostosNoCusto: false }));
    expect(c.custoUnitario).toBeCloseTo(46, 10);
    expect(c.creditoExcluido).toBeCloseTo(4, 10);
    expect(c.custoBruto).toBeCloseTo(50, 10);
    expect(c.componentes.some((x) => x.chave === "impostos")).toBe(false);
  });
  it("componentes somam o custo unitário", () => {
    const c = calcularCusto(produto(), empresa());
    expect(c.componentes.reduce((s, x) => s + x.valor, 0)).toBeCloseTo(c.custoUnitario, 10);
    expect(c.componentes.reduce((s, x) => s + x.pct, 0)).toBeCloseTo(100, 8);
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
    expect(r.origem).toBe("praticado");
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
    const blob = await gerarPlanilha(empresa({ razaoSocial: "Loja X", regime: "real", impostosNoCusto: false }), [p]);
    const lido = await lerPlanilha(await blob.arrayBuffer());
    const { id: _id, ...esperado } = p;
    expect(lido.produtos).toEqual([esperado]);
    expect(lido.empresa).toMatchObject({ razaoSocial: "Loja X", regime: "real", impostosNoCusto: false, impostoVendaPadrao: 10 });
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
