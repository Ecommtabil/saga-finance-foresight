import { expect, test } from "vitest";
import { montarDreCpc51 } from "./dre-cpc51";
import type { DadosImportados } from "./types";

function base(): DadosImportados {
  return {
    modo: "completa", empresaPlanilha: "Empresa teste", anos: [2026, 2027], balanco: null,
    dre: { receitaBruta: [1000, 1200], deducoes: [-100, -120], receitaLiquida: [900, 1080], cmv: [-400, -480], lucroBruto: [500, 600], despOperacionais: [-200, -230], ebitda: [300, 370], depreciacao: [-30, -40], ebit: [270, 330], resultadoFinanceiro: [-50, 20], lair: [220, 350], impostos: [-44, -70], lucroLiquido: [176, 280] },
    premissas: { selic: 0, cdi: 0, ipca: 0, rf: 0, beta: 1, erp: 0, aliquotaIR: 0.2, custoDivida: 0, dividaTotal: 0, equityMercado: 0, crescimentoPerp: 0, crescimentoProj: 0 },
    contasExtrasDre: [{ id: "aluguel", nome: "Aluguel", contaPai: "despOperacionais", valores: [-60, -70] }],
  };
}

test("CPC 51 apresenta as cinco categorias na ordem requerida sem alterar a base", () => {
  const dados = base();
  const antes = structuredClone(dados);
  expect(montarDreCpc51(dados).filter((linha) => linha.categoria).map((linha) => linha.categoria)).toEqual(["operacional", "investimento", "financiamento", "tributos", "descontinuadas"]);
  expect(dados).toEqual(antes);
});

test("preserva resultados importados e a conta Aluguel sem recalcular o lucro", () => {
  const linhas = montarDreCpc51(base());
  expect(linhas.find((linha) => linha.id === "resultado-operacional")?.values).toEqual([270, 330]);
  expect(linhas.find((linha) => linha.id === "antes-tributos")?.values).toEqual([220, 350]);
  expect(linhas.find((linha) => linha.id === "resultado-periodo")?.values).toEqual([176, 280]);
  expect(linhas.find((linha) => linha.label === "(-) Aluguel")?.values).toEqual([-60, -70]);
});

test("não classifica o resultado financeiro pelo sinal nem inventa zero para dados ausentes", () => {
  const linhas = montarDreCpc51(base());
  expect(linhas.find((linha) => linha.id === "financeiro-nao-classificado")?.values).toEqual([-50, 20]);
  for (const id of ["resultado-investimento", "resultado-financiamento", "antes-financiamento-tributos", "continuadas", "resultado-descontinuadas"]) {
    expect(linhas.find((linha) => linha.id === id)?.values).toEqual([null, null]);
  }
});