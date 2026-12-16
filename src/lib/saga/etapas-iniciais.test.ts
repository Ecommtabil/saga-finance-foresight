import { describe, expect, it } from "vitest";
import { etapasIniciais, menusLiberados } from "./etapas-iniciais";

const empresa = { nome: "Empresa Teste" };
const dados = { anos: [2024] };

describe("etapas iniciais", () => {
  it("segue a ordem cadastro, tipo de dados, importação e índices econômicos", () => {
    expect(etapasIniciais({ empresa: null, modo: null, dados: null }).map((e) => e.titulo)).toEqual([
      "Cadastro da Empresa", "Tipo de Dados", "Importação", "Índices Econômicos",
    ]);
  });

  it("cada etapa só libera depois da anterior", () => {
    const lib = (e: Parameters<typeof etapasIniciais>[0]) => etapasIniciais(e).map((x) => x.liberada);
    expect(lib({ empresa: null, modo: null, dados: null })).toEqual([true, false, false, false]);
    expect(lib({ empresa, modo: null, dados: null })).toEqual([true, true, false, false]);
    expect(lib({ empresa, modo: "basica", dados: null })).toEqual([true, true, true, false]);
    expect(lib({ empresa, modo: "completa", dados })).toEqual([true, true, true, true]);
  });

  it("os outros menus só aparecem depois da escolha do tipo de dados", () => {
    expect(menusLiberados({ empresa: null, modo: null, dados: null })).toBe(false);
    expect(menusLiberados({ empresa, modo: null, dados: null })).toBe(false);
    expect(menusLiberados({ empresa: null, modo: "completa", dados: null })).toBe(false);
    expect(menusLiberados({ empresa, modo: "basica", dados: null })).toBe(true);
  });
});
