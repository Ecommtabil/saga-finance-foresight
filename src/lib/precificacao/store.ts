import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { empresaPadrao, produtoVazio, type EmpresaPreco, type Produto } from "./engine";

export interface OperacaoSalva { produtoId: string | null; preco: number | null; descontoPct: number }

interface EstadoPreco {
  empresa: EmpresaPreco;
  produtos: Produto[];
  operacao: OperacaoSalva;
  definirEmpresa: (p: Partial<EmpresaPreco>) => void;
  adicionarProduto: () => string;
  atualizarProduto: (id: string, p: Partial<Produto>) => void;
  removerProduto: (id: string) => void;
  definirProdutos: (produtos: Produto[]) => void;
  definirOperacao: (p: Partial<OperacaoSalva>) => void;
}

// Chave "saga.*" acompanha o projeto ativo (projetos locais).
export const CHAVE_PRECO = "saga.precificacao.v1";

export const usePrecificacao = create<EstadoPreco>()(
  persist(
    (set) => ({
      empresa: empresaPadrao(),
      produtos: [],
      operacao: { produtoId: null, preco: null, descontoPct: 0 },
      definirEmpresa: (p) => set((s) => ({ empresa: { ...s.empresa, ...p } })),
      adicionarProduto: () => {
        const id = crypto.randomUUID();
        set((s) => ({ produtos: [...s.produtos, produtoVazio(id)] }));
        return id;
      },
      atualizarProduto: (id, p) => set((s) => ({ produtos: s.produtos.map((x) => (x.id === id ? { ...x, ...p } : x)) })),
      removerProduto: (id) => set((s) => ({
        produtos: s.produtos.filter((x) => x.id !== id),
        operacao: s.operacao.produtoId === id ? { ...s.operacao, produtoId: null, preco: null } : s.operacao,
      })),
      definirProdutos: (produtos) => set({ produtos }),
      definirOperacao: (p) => set((s) => ({ operacao: { ...s.operacao, ...p } })),
    }),
    {
      name: CHAVE_PRECO,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => ({ empresa: s.empresa, produtos: s.produtos, operacao: s.operacao }),
      merge: (persistido, atual) => {
        const p = (persistido ?? {}) as Partial<EstadoPreco>;
        return {
          ...atual, ...p,
          empresa: { ...empresaPadrao(), ...(p.empresa ?? {}) },
          produtos: (p.produtos ?? []).map((x) => ({ ...produtoVazio(x.id), ...x })),
          operacao: { ...atual.operacao, ...(p.operacao ?? {}) },
        };
      },
    },
  ),
);
