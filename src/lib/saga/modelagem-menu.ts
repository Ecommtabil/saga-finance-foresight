import type { Modo } from "./types";

/** As duas modelagens são alternativas: sem modo selecionado, nenhuma aparece. */
export function modelagemVisivel(modelagem: Modo, modoSelecionado: Modo | null): boolean {
  return modelagem === modoSelecionado;
}
