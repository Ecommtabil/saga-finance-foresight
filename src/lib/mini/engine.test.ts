import { describe, expect, it } from "vitest";
import { aliquotaSimples, normalizarNomeDespesa, normalizarVenda, pontoEquilibrio, pvm, resultado, type VendaBruta } from "./engine";

const v = (o: Partial<VendaBruta>): VendaBruta => ({ empresa_id: "A", marketplace: "Shopee", mes: "2026-09", sku: "S1", nome_produto: "P", unidades: 1, receita: 100, custo: 40,
  tarifa_venda: 0, tarifa_envio: 0, receita_envio: 0, cupom: 0, comissao_afiliado: 0, frete_entrega_direta: 0, cancelamentos: 0, ...o });

describe("Saga Mini", () => {
  it("venda cancelada conta zero em tudo", () => {
    const x = normalizarVenda(v({ cancelamentos: -100, tarifa_venda: 10 }));
    expect([x.receita, x.unidades, x.custo, x.tarifa_venda]).toEqual([0, 0, 0, 0]);
  });
  it("taxas negativas viram positivas", () => {
    expect(normalizarVenda(v({ tarifa_venda: -12, cupom: -3 })).tarifa_venda).toBe(12);
  });
  it("alíquota: empresa no mês → geral do mês → padrão", () => {
    const p = [{ empresa_id: null, mes: "2026-09", aliquota_simples_pct: 8 }, { empresa_id: "A", mes: "2026-09", aliquota_simples_pct: 10 }];
    expect(aliquotaSimples(p, 6, "A", "2026-09")).toBe(10);
    expect(aliquotaSimples(p, 6, "B", "2026-09")).toBe(8);
    expect(aliquotaSimples(p, 6, "B", "2026-10")).toBe(6);
  });
  it("despesas variáveis, MC, lucro e ponto de equilíbrio", () => {
    const vs = [normalizarVenda(v({ receita: 1000, custo: 400, unidades: 10, tarifa_venda: 100, tarifa_envio: 50, receita_envio: 20, cupom: 10, comissao_afiliado: 5, frete_entrega_direta: 5 }))];
    const r = resultado(vs, [{ empresa_id: null, mes: "2026-09", nome: "aluguel", valor: 150 }], { params: [], padrao: 10 }, null, ["2026-09"]);
    expect(r.despesasVariaveis).toBe(150); // 100+50−20+10+5+5
    expect(r.margemContribuicao).toBe(350); // 1000−100−400−150
    expect(r.lucroLiquido).toBe(200);
    expect(r.pontoEquilibrio).toBeCloseTo(150 / 0.35);
    expect(r.pontoEquilibrioQtd).toBeCloseTo(150 / 35);
  });
  it("PE é N/D quando MC ≤ 0", () => { expect(pontoEquilibrio(100, -1, 1000, 10).pe).toBeNull(); });
  it("despesas da loja não entram em outra loja; grupo só no consolidado", () => {
    const d = [{ empresa_id: null, mes: "2026-09", nome: "Grupo", valor: 50 }, { empresa_id: "A", mes: "2026-09", nome: "Loja A", valor: 30 }];
    const ctx = { params: [], padrao: 0 };
    expect(resultado([], d, ctx, "B", ["2026-09"]).despesasFixas).toBe(0);
    expect(resultado([], d, ctx, "A", ["2026-09"]).despesasFixas).toBe(30);
    expect(resultado([], d, ctx, null, ["2026-09"]).despesasFixas).toBe(80);
  });
  it("nome de despesa normalizado", () => { expect(normalizarNomeDespesa("  Água   e luz ")).toBe("AGUA E LUZ"); });
  it("PVM reconcilia com a variação da receita", () => {
    const b = [v({ sku: "A", unidades: 10, receita: 100 }), v({ sku: "B", unidades: 5, receita: 100 }), v({ sku: "C", unidades: 1, receita: 30 })].map(normalizarVenda);
    const a = [v({ sku: "A", unidades: 12, receita: 132 }), v({ sku: "B", unidades: 3, receita: 66 }), v({ sku: "D", unidades: 2, receita: 40 })].map(normalizarVenda);
    const r = pvm(b, a);
    expect(r.volume + r.preco + r.mix + r.novos + r.perdidos).toBeCloseTo(r.r1 - r.r0);
  });
});
