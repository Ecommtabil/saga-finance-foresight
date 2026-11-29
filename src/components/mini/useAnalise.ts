import { useMemo } from "react";
import { normalizarVenda, type Contexto } from "@/lib/mini/engine";
import type { Pacote } from "@/lib/mini/data";

export function useBase(p: Pacote | undefined) {
  return useMemo(() => {
    if (!p) return null;
    const vendas = p.vendas.map((v) => normalizarVenda({ ...v, unidades: Number(v.unidades), receita: Number(v.receita), custo: v.custo === null ? null : Number(v.custo) }));
    const meses = [...new Set([...vendas.map((v) => v.mes), ...p.despesas.map((d) => d.mes)])].sort();
    const ctx: Contexto = { params: p.parametros.map((x) => ({ ...x, aliquota_simples_pct: Number(x.aliquota_simples_pct) })), padrao: Number(p.cliente.aliquota_simples_padrao) };
    const despesas = p.despesas.map((d) => ({ ...d, valor: Number(d.valor) }));
    const nomeEmpresa = (id: string) => p.empresas.find((e) => e.id === id)?.nome ?? "—";
    return { vendas, meses, ctx, despesas, empresas: p.empresas, nomeEmpresa, cliente: p.cliente };
  }, [p]);
}
export type Base = NonNullable<ReturnType<typeof useBase>>;
