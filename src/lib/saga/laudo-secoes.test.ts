import * as XLSX from "xlsx";
import { expect, test } from "vitest";
import { writeFileSync } from "node:fs";
import { gerarPlanilhaModelo } from "@/lib/saga/template";
import { lerPlanilha } from "@/lib/saga/parser";
import { gerarLaudoTresPdf } from "@/lib/saga/laudo-tres-pdf";
import { montarDiagnostico, PESOS_PADRAO } from "@/lib/saga/diagnostico-montar";
import { normalizarReferencias, referenciasPadrao } from "@/lib/saga/diagnostico-referencias";

async function modelo() {
  const wb = XLSX.read(await gerarPlanilhaModelo("completa").arrayBuffer());
  return lerPlanilha(new File([XLSX.write(wb, { type: "array", bookType: "xlsx" })], "m.xlsx"), "completa");
}

test("laudo só com as seções marcadas tem menos páginas", async () => {
  const d = await modelo();
  const diagnostico = montarDiagnostico(d, null, normalizarReferencias(referenciasPadrao), PESOS_PADRAO).resumoDiagnostico;
  const pags = async (secoes: Parameters<typeof gerarLaudoTresPdf>[2]["secoes"]) => {
    const b = gerarLaudoTresPdf(d, null, { nomeArquivo: "x", diagnostico, secoes, apenasGerar: true })!;
    const buf = Buffer.from(await b.arrayBuffer());
    if (process.env["LAUDO_OUT"]) writeFileSync(process.env["LAUDO_OUT"], buf);
    return (buf.toString("latin1").match(/\/Type \/Page[^s]/g) ?? []).length;
  };
  const so = await pags({ tres: false, indicadores: false, diagnostico: false, premissas: true, demonstrativos: false });
  const tudo = await pags({ tres: true, indicadores: true, diagnostico: true, premissas: true, demonstrativos: true });
  expect(so).toBe(2);
  expect(tudo).toBeGreaterThan(6);
});
