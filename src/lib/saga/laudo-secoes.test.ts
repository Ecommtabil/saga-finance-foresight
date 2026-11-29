import * as XLSX from "xlsx";
import { expect, test } from "vitest";
import { writeFileSync } from "node:fs";
import { gerarPlanilhaModelo } from "@/lib/saga/template";
import { lerPlanilha } from "@/lib/saga/parser";
import { gerarLaudoTresPdf } from "@/lib/saga/laudo-tres-pdf";
import { montarDiagnostico, PESOS_PADRAO } from "@/lib/saga/diagnostico-montar";
import { normalizarReferencias, referenciasPadrao } from "@/lib/saga/diagnostico-referencias";
import { normalizarVisaoDreLaudo, tabelasDemonstrativos } from "@/lib/saga/laudo-secoes";
import { montarDreCpc51 } from "@/lib/saga/dre-cpc51";
import { fmtNum } from "@/lib/saga/formatters";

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

test("DRE CPC 51 exporta os mesmos resultados e dados ausentes da apresentação", async () => {
  const dados = await modelo();
  const tabela = tabelasDemonstrativos(dados, "cpc51")[0];
  if (!tabela) throw new Error("DRE ausente");
  const linhas = montarDreCpc51(dados);
  const lucro = linhas.findIndex((l) => l.id === "resultado-periodo");
  const financiamento = linhas.findIndex((l) => l.id === "resultado-financiamento");
  expect(tabela.body[lucro]?.slice(1)).toEqual(dados.dre.lucroLiquido.map((v) => fmtNum(v)));
  expect(tabela.body[financiamento]?.slice(1)).toEqual(["—", "—", "—", "—", "—"]);
  expect(tabela.grupos).toHaveLength(5);
  const pdf = gerarLaudoTresPdf(dados, null, { nomeArquivo: "cpc51", visaoDre: "cpc51", apenasGerar: true, secoes: { tres: false, indicadores: false, diagnostico: false, premissas: false, demonstrativos: true } });
  if (!pdf) throw new Error("PDF ausente");
  const buf = Buffer.from(await pdf.arrayBuffer());
  expect((buf.toString("latin1").match(/\/Type \/Page[^s]/g) ?? []).length).toBeGreaterThanOrEqual(3);
});

test("visões atuais mantêm os valores; analítica preserva contas filhas", async () => {
  const d = await modelo();
  d.contasExtrasDre = [{ id: "aluguel", nome: "Aluguel", contaPai: "despOperacionais", valores: [-10, -12, -15, -18, -20] }];
  expect(tabelasDemonstrativos(d)).toEqual(tabelasDemonstrativos(d, "gerencial"));
  const analitica = tabelasDemonstrativos(d, "analitico")[0];
  expect(analitica?.body.find((l) => l[0]?.includes("Aluguel"))?.slice(1)).toEqual([-10, -12, -15, -18, -20].map((v) => fmtNum(v)));
  expect(tabelasDemonstrativos(d, "cpc51").slice(1)).toEqual(tabelasDemonstrativos(d).slice(1));
  expect(normalizarVisaoDreLaudo(undefined)).toBe("gerencial");
  expect(normalizarVisaoDreLaudo("cpc51")).toBe("cpc51");
});
