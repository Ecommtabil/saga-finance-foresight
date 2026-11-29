import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { aplicarDfcExtrato, gerarModeloParte, importarParte, partesDe, removerParte } from "./importacao-parcial";
import { montarLaudoTres } from "./laudo-tres";
import type { TransacaoOFX } from "./ofx";

const arquivo = (blob: Blob, nome: string) =>
  ({ name: nome, arrayBuffer: () => blob.arrayBuffer() }) as unknown as File;

describe("importação por demonstração", () => {
  it("importa só a DRE e gera laudo parcial apenas com o capítulo DRE", async () => {
    const r = await importarParte(arquivo(gerarModeloParte("completa", "dre"), "dre.xlsx"), "dre", "completa", null);
    expect(partesDe(r.dados)).toEqual({ dre: true, balanco: false, dfc: false, premissas: false, complementos: false });
    expect(r.dados.dre.lucroLiquido[4]).toBe(264);
    const l = montarLaudoTres(r.dados);
    expect(l.capitulos.map((c) => c.sigla)).toEqual(["DRE"]);
    expect(l.faltando).toEqual(["Balanço Patrimonial", "Fluxo de Caixa"]);
  });

  it("acrescenta o balanço sem apagar a DRE e reconstrói o fluxo", async () => {
    const a = await importarParte(arquivo(gerarModeloParte("completa", "dre"), "dre.xlsx"), "dre", "completa", null);
    const b = await importarParte(arquivo(gerarModeloParte("completa", "balanco"), "bp.xlsx"), "balanco", "completa", a.dados);
    expect(b.dados.dre.lucroLiquido[4]).toBe(264);
    expect(b.dados.balanco?.ativoTotal[4]).toBe(1245);
    expect(montarLaudoTres(b.dados).capitulos.map((c) => c.sigla)).toEqual(["DRE", "BP", "DFC"]);
    expect(montarLaudoTres(b.dados).faltando).toEqual([]);
  });

  it("aceita a DFC sozinha pela planilha", async () => {
    const r = await importarParte(arquivo(gerarModeloParte("completa", "dfc"), "dfc.xlsx"), "dfc", "completa", null);
    expect(r.dados.dfc?.fco).toEqual([150, 180, 210, 240, 270]);
    const l = montarLaudoTres(r.dados);
    expect(l.capitulos.map((c) => c.sigla)).toEqual(["DFC"]);
    expect(l.faltando).toEqual(["DRE", "Balanço Patrimonial"]);
  });

  it("a DFC do extrato soma as transações por ano e grupo", () => {
    const tx = (data: string, valor: number, categoria: TransacaoOFX["categoria"]): TransacaoOFX =>
      ({ id: data + valor, data, descricao: "", tipo: "", valor, categoria });
    const r = aplicarDfcExtrato(
      [tx("2024-03-01", 1000, "op_recebimentos"), tx("2024-04-01", -300, "op_fornecedores"), tx("2024-05-01", -200, "inv_capex"), tx("2024-06-01", -50, "fin_juros"), tx("2023-01-01", 500, "op_recebimentos")],
      "completa", null,
    );
    const i = r.dados.anos.indexOf(2024);
    expect(i).toBe(4);
    expect(r.dados.dfc?.fco[4]).toBe(700);
    expect(r.dados.dfc?.fci[4]).toBe(-200);
    expect(r.dados.dfc?.capex[4]).toBe(200);
    expect(r.dados.dfc?.fcf[4]).toBe(-50);
    expect(r.dados.dfc?.fco[3]).toBe(500);
  });

  it("remover a última parte limpa os dados", async () => {
    const r = await importarParte(arquivo(gerarModeloParte("completa", "dre"), "dre.xlsx"), "dre", "completa", null);
    expect(removerParte(r.dados, "dre")).toBeNull();
  });

  it("modelo individual tem uma única aba", async () => {
    const wb = XLSX.read(await gerarModeloParte("completa", "dfc").arrayBuffer());
    expect(wb.SheetNames).toEqual(["DFC"]);
  });
});
