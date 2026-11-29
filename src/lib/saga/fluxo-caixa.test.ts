import { describe, it, expect } from "vitest";
import { fluxoCaixaDireto, fluxoCaixaIndireto } from "./calculations";
import type { DadosImportados } from "./types";

function dados(capex?: (number | null)[]): DadosImportados {
  // Ano 2: LL 100, depr 20, ΔCR +30, ΔEst +10, ΔForn +15, ΔANC +50, Δempr +5, dividendos 20 → Δcaixa 10
  return {
    modo: "completa", empresaPlanilha: "T", anos: [2023, 2024],
    dre: {
      receitaBruta: [0, 1100], deducoes: [0, -100], receitaLiquida: [0, 1000], cmv: [0, -600], lucroBruto: [0, 400],
      despOperacionais: [0, -200], ebitda: [0, 200], depreciacao: [0, -20], ebit: [0, 180], resultadoFinanceiro: [0, -30],
      lair: [0, 150], impostos: [0, -50], lucroLiquido: [0, 100],
    },
    balanco: {
      caixa: [100, 110], contasReceber: [200, 230], estoques: [100, 110], ativoCirculante: [400, 450],
      ativoNaoCirculante: [600, 650], ativoTotal: [1000, 1100], fornecedores: [150, 165], emprestimosCP: [50, 55],
      passivoCirculante: [200, 220], emprestimosLP: [300, 300], passivoNaoCirculante: [300, 300],
      patrimonioLiquido: [500, 580], passivoTotal: [1000, 1100],
    },
    premissas: {} as DadosImportados["premissas"],
    complementos: capex ? { capex } : undefined,
  };
}

describe("fluxo de caixa direto x indireto", () => {
  it("ambos fecham com a variação de caixa do Balanço", () => {
    const d = dados();
    const dir = fluxoCaixaDireto(d)!;
    const ind = fluxoCaixaIndireto(d)!;
    expect(ind.variacaoBalanco[0]).toBe(10);
    expect(ind.variacao[0]).toBeCloseTo(10);
    expect(dir.variacao[0]).toBeCloseTo(10);
    expect(ind.diferenca[0]).toBeCloseTo(0);
    expect(ind.caixaOp[0]).toBeCloseTo(dir.caixaOp[0]);
  });
  it("usa o capex informado sem quebrar o fechamento", () => {
    const ind = fluxoCaixaIndireto(dados([null, 45]))!;
    expect(ind.capex[0]).toBe(-45);
    expect(ind.outrosInv[0]).toBe(-25);
    expect(ind.variacao[0]).toBeCloseTo(10);
  });
  it("sem capex informado estima por Δ ativo não circulante + depreciação", () => {
    expect(fluxoCaixaIndireto(dados())!.capex[0]).toBe(-70);
  });
});
