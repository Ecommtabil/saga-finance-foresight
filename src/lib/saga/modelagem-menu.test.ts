import { describe, expect, it } from "vitest";
import { modelagemVisivel } from "./modelagem-menu";

describe("visibilidade da Modelagem Financeira", () => {
  it("no modo completo, exibe somente a Modelagem Financeira Completa", () => {
    expect(modelagemVisivel("completa", "completa")).toBe(true);
    expect(modelagemVisivel("basica", "completa")).toBe(false);
  });

  it("no modo básico, exibe somente a Modelagem Financeira Básica", () => {
    expect(modelagemVisivel("basica", "basica")).toBe(true);
    expect(modelagemVisivel("completa", "basica")).toBe(false);
  });

  it("sem modo selecionado, não exibe nenhuma das modelagens", () => {
    expect(modelagemVisivel("completa", null)).toBe(false);
    expect(modelagemVisivel("basica", null)).toBe(false);
  });
});
