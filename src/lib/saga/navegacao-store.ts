import { create } from "zustand";
import { alternarFavorito, registrarVisita } from "./navegacao";

// Recentes acompanham o projeto ativo (chave "saga.*"); favoritas valem para todos os projetos.
const CHAVE_RECENTES = "saga.nav.recentes";
const CHAVE_FAVORITOS = "sagapref.nav.favoritos";

function ler(chave: string): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(chave) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}
function gravar(chave: string, valor: string[]) {
  try { localStorage.setItem(chave, JSON.stringify(valor)); } catch { /* armazenamento indisponível */ }
}

interface EstadoNav {
  carregado: boolean;
  recentes: string[];
  favoritos: string[];
  buscaAberta: boolean;
  carregar: () => void;
  visitar: (url: string) => void;
  favoritar: (url: string) => void;
  definirBusca: (aberta: boolean) => void;
}

export const useNavegacao = create<EstadoNav>((set, get) => ({
  carregado: false,
  recentes: [],
  favoritos: [],
  buscaAberta: false,
  carregar: () => set({ carregado: true, recentes: ler(CHAVE_RECENTES), favoritos: ler(CHAVE_FAVORITOS) }),
  visitar: (url) => {
    const recentes = registrarVisita(get().recentes, url);
    if (recentes === get().recentes) return;
    gravar(CHAVE_RECENTES, recentes);
    set({ recentes });
  },
  favoritar: (url) => {
    const favoritos = alternarFavorito(get().favoritos, url);
    gravar(CHAVE_FAVORITOS, favoritos);
    set({ favoritos });
  },
  definirBusca: (buscaAberta) => set({ buscaAberta }),
}));
