import * as XLSX from "xlsx";
import { expect, test } from "vitest";
import { gerarPlanilhaModelo } from "@/lib/saga/template";
import { lerPlanilha } from "@/lib/saga/parser";
import { fluxoLaudo, montarLaudoTres } from "@/lib/saga/laudo-tres";

async function modelo(semComplementos = false) {
  const wb = XLSX.read(await gerarPlanilhaModelo("completa").arrayBuffer());
  if (semComplementos) { delete wb.Sheets["Complementos"]; wb.SheetNames = wb.SheetNames.filter((n) => n !== "Complementos"); }
  return lerPlanilha(new File([XLSX.write(wb, { type: "array", bookType: "xlsx" })], "m.xlsx"), "completa");
}

test("lê a aba Complementos", async () => {
  const d = await modelo();
  expect(d.complementos?.crescimentoMercado).toBeCloseTo(0.06);
  expect(d.complementos?.regimeTributario).toBe("Lucro Presumido");
  expect(d.complementos?.capex).toEqual([60, 75, 90, 95, 110]);
});

test("FCO = lucro + depreciação − variação da NCG (último ano do modelo)", async () => {
  const d = await modelo();
  const u = fluxoLaudo(d).at(-1)!;
  // LL 264 + depr 50 − ΔNCG ((200+145−108) − (180+130−98) = 25) = 289
  expect(u.fco).toBe(289);
  expect(u.capex).toBe(110);
  expect(u.financiamento).toBe(20 - 30);
});

test("sem complementos: capex estimado e itens de mercado como não informados", async () => {
  const d = await modelo(true);
  const l = montarLaudoTres(d);
  expect(fluxoLaudo(d).at(-1)!.capex).toBe(700 - 640 + 50);
  expect(l.capitulos[0].itens.find((i) => i.pergunta.startsWith("Market"))!.resposta).toBe("Não informado");
  expect(l.capitulos.map((c) => c.sigla)).toEqual(["DRE", "BP", "DFC"]);
});

test("dívida líquida / EBITDA do modelo", async () => {
  const l = montarLaudoTres(await modelo());
  const item = l.capitulos[1].itens[1];
  // (70+255−200)/480 = 0,26x
  expect(item.resposta).toBe("0,3x");
  expect(item.sinal).toBe("bom");
});
