import { describe, expect, it } from "vitest";
import { balancoBasico, fluxoCaixaBasico, indicadorDisponivelNoBasico } from "./basico";
import { montarDiagnostico, parametrosDoDiagnostico, PESOS_PADRAO } from "./diagnostico-montar";
import { referenciasPadrao } from "./diagnostico-referencias";
import type { DadosImportados } from "./types";

// Anos 1 e 2 da planilha modelo básica: caixa 80→100, dívida 250→265, PL 470→537.
function dados(capex?: (number | null)[]): DadosImportados {
  return {
    modo: "basica", empresaPlanilha: "T", anos: [2023, 2024],
    dre: {
      receitaBruta: [1000, 1150], deducoes: [-100, -115], receitaLiquida: [900, 1035], cmv: [-450, -500],
      lucroBruto: [450, 535], despOperacionais: [-200, -220], ebitda: [250, 315], depreciacao: [-30, -35],
      ebit: [220, 280], resultadoFinanceiro: [-20, -22], lair: [200, 258], impostos: [-68, -88], lucroLiquido: [132, 170],
    },
    balanco: {
      caixa: [80, 100], contasReceber: [0, 0], estoques: [0, 0], ativoCirculante: [80, 100], ativoNaoCirculante: [0, 0],
      ativoTotal: [800, 902], fornecedores: [0, 0], emprestimosCP: [75, 79.5], passivoCirculante: [75, 79.5],
      emprestimosLP: [175, 185.5], passivoNaoCirculante: [175, 185.5], patrimonioLiquido: [470, 537], passivoTotal: [720, 802],
    },
    premissas: { aliquotaIR: 0.34 } as DadosImportados["premissas"],
    ...(capex ? { complementos: { capex } } : {}),
  };
}

describe("modelagem básica", () => {
  it("balanço mostra caixa, dívida, PL, dívida líquida e capital investido", () => {
    const b = balancoBasico(dados())!;
    expect(b.divida).toEqual([250, 265]);
    expect(b.dividaLiquida).toEqual([170, 165]);
    expect(b.capitalInvestido).toEqual([720, 802]);
  });

  it("fluxo de caixa fecha com a variação do caixa informado", () => {
    const f = fluxoCaixaBasico(dados())!;
    expect(f.geracao[0]).toBe(205);
    expect(f.varDivida[0]).toBe(15);
    expect(f.movPL[0]).toBe(-103);
    expect(f.naoDetalhado[0]).toBe(-97);
    expect(f.geracao[0]! + f.capex[0]! + f.naoDetalhado[0]! + f.caixaFin[0]!).toBe(f.variacaoBalanco[0]);
    expect(f.variacaoBalanco[0]).toBe(20);
  });

  it("capex informado sai da linha não detalhada", () => {
    const f = fluxoCaixaBasico(dados([null, 75]))!;
    expect(f.capex[0]).toBe(-75);
    expect(f.naoDetalhado[0]).toBe(-22);
  });

  it("diagnóstico usa só indicadores calculáveis com dados básicos", () => {
    const { secoes } = montarDiagnostico(dados(), null, referenciasPadrao(), PESOS_PADRAO);
    const titulos = secoes.flatMap((s) => s.cards.map((c) => c.titulo));
    expect(titulos).toEqual([
      "Margem Bruta", "Margem EBITDA", "Margem Operacional", "Margem Líquida", "ROE", "ROIC", "Dívida / PL", "Cobertura de Juros",
    ]);
    expect(secoes.every((s) => s.cards.every((c) => c.score !== null))).toBe(true);
    expect(indicadorDisponivelNoBasico("Liquidez Corrente")).toBe(false);
  });

  it("PDF básico leva só os parâmetros dos 8 indicadores usados", () => {
    const refs = referenciasPadrao();
    const { secoes } = montarDiagnostico(dados(), null, refs, PESOS_PADRAO);
    const p = parametrosDoDiagnostico(secoes, refs, [50, 25, 25]);
    expect(p.limites).toHaveLength(8);
    expect(p.limites.map((l) => l.indicador)).not.toContain("Liquidez Corrente");
    expect(p.limites.find((l) => l.indicador === "Margem Bruta")).toMatchObject({ atencao: "20%", saudavel: "40%" });
    expect(p.limites.find((l) => l.indicador === "Dívida / PL")).toMatchObject({ atencao: "1x", saudavel: "0,5x", direcao: "Quanto menor, melhor" });
    expect(p.pesos.map((x) => x.peso)).toEqual([0.5, 0.25, 0.25]);
  });

  it("no modo completo o diagnóstico mantém os 12 indicadores", () => {
    const { secoes } = montarDiagnostico({ ...dados(), modo: "completa" }, null, referenciasPadrao(), PESOS_PADRAO);
    expect(secoes.flatMap((s) => s.cards)).toHaveLength(12);
  });
});
