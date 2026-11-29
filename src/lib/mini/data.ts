import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { normalizarNomeDespesa, type DespesaFixa, type Parametro, type VendaBruta } from "./engine";
import type { LinhaImportada } from "./import";

export interface Cliente { id: string; nome: string; aliquota_simples_padrao: number; created_at: string }
export interface Empresa { id: string; cliente_id: string; nome: string }
export interface DespesaRow extends DespesaFixa { id: string }
export interface ParamRow extends Parametro { id: string }
export interface Pacote { cliente: Cliente; empresas: Empresa[]; vendas: VendaBruta[]; despesas: DespesaRow[]; parametros: ParamRow[] }

const chk = <T,>(r: { data: T | null; error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); return r.data as T; };

async function todas<T>(tabela: "mini_vendas" | "mini_despesas_fixas", clienteId: string): Promise<T[]> {
  const out: T[] = []; const passo = 1000;
  for (let de = 0; ; de += passo) {
    const r = await supabase.from(tabela).select("*").eq("cliente_id", clienteId).range(de, de + passo - 1);
    const d = chk(r) as unknown as T[]; out.push(...d); if (d.length < passo) break;
  }
  return out;
}

export const qk = { clientes: ["mini", "clientes"] as const, pacote: (id: string) => ["mini", "pacote", id] as const };

export function useClientes() {
  return useQuery({ queryKey: qk.clientes, queryFn: async () => chk(await supabase.from("mini_clientes").select("*").order("created_at", { ascending: false })) as Cliente[] });
}

export function usePacote(clienteId: string) {
  return useQuery({
    queryKey: qk.pacote(clienteId),
    queryFn: async (): Promise<Pacote> => {
      const [c, e, p] = await Promise.all([
        supabase.from("mini_clientes").select("*").eq("id", clienteId).single(),
        supabase.from("mini_empresas").select("*").eq("cliente_id", clienteId).order("nome"),
        supabase.from("mini_parametros").select("*").eq("cliente_id", clienteId),
      ]);
      const [vendas, despesas] = await Promise.all([todas<VendaBruta>("mini_vendas", clienteId), todas<DespesaRow>("mini_despesas_fixas", clienteId)]);
      return { cliente: chk(c) as Cliente, empresas: chk(e) as Empresa[], parametros: chk(p) as ParamRow[], vendas, despesas };
    },
  });
}

export function useMini(clienteId?: string) {
  const qc = useQueryClient();
  const inval = () => { qc.invalidateQueries({ queryKey: qk.clientes }); if (clienteId) qc.invalidateQueries({ queryKey: qk.pacote(clienteId) }); };
  const m = <A,>(fn: (a: A) => Promise<unknown>) => useMutation({ mutationFn: fn, onSuccess: inval });
  return {
    criarCliente: m(async (a: { nome: string; aliquota: number }) => chk(await supabase.from("mini_clientes").insert({ nome: a.nome, aliquota_simples_padrao: a.aliquota }).select().single())),
    excluirCliente: m(async (id: string) => chk(await supabase.from("mini_clientes").delete().eq("id", id))),
    atualizarCliente: m(async (a: { id: string; aliquota: number }) => chk(await supabase.from("mini_clientes").update({ aliquota_simples_padrao: a.aliquota }).eq("id", a.id))),
    importarVendas: m(async (a: { linhas: LinhaImportada[]; meses: string[]; empresas: Empresa[] }) => {
      const cid = clienteId!; const mapa = new Map(a.empresas.map((e) => [e.nome.toLowerCase(), e.id]));
      const novas = [...new Set(a.linhas.map((l) => l.empresa))].filter((n) => !mapa.has(n.toLowerCase()));
      if (novas.length) for (const e of chk(await supabase.from("mini_empresas").insert(novas.map((nome) => ({ cliente_id: cid, nome }))).select()) as Empresa[]) mapa.set(e.nome.toLowerCase(), e.id);
      chk(await supabase.from("mini_vendas").delete().eq("cliente_id", cid).in("mes", a.meses));
      const rows = a.linhas.map(({ empresa, ...l }) => ({ ...l, cliente_id: cid, empresa_id: mapa.get(empresa.toLowerCase())! }));
      for (let i = 0; i < rows.length; i += 500) chk(await supabase.from("mini_vendas").insert(rows.slice(i, i + 500)));
    }),
    salvarAliquota: m(async (a: { empresa_id: string | null; mes: string; pct: number | null }) => {
      let q = supabase.from("mini_parametros").delete().eq("cliente_id", clienteId!).eq("mes", a.mes);
      q = a.empresa_id ? q.eq("empresa_id", a.empresa_id) : q.is("empresa_id", null);
      chk(await q);
      if (a.pct !== null) chk(await supabase.from("mini_parametros").insert({ cliente_id: clienteId!, empresa_id: a.empresa_id, mes: a.mes, aliquota_simples_pct: a.pct }));
    }),
    salvarDespesa: m(async (a: { id?: string; empresa_id: string | null; mes: string; nome: string; valor: number }) => {
      const row = { cliente_id: clienteId!, empresa_id: a.empresa_id, mes: a.mes, nome: normalizarNomeDespesa(a.nome), valor: Math.abs(a.valor) };
      chk(a.id ? await supabase.from("mini_despesas_fixas").update(row).eq("id", a.id) : await supabase.from("mini_despesas_fixas").insert(row));
    }),
    excluirDespesa: m(async (id: string) => chk(await supabase.from("mini_despesas_fixas").delete().eq("id", id))),
    importarDespesas: m(async (a: { empresa_id: string | null; mes: string; itens: Array<{ nome: string; valor: number }> }) => {
      if (!a.itens.length) return;
      chk(await supabase.from("mini_despesas_fixas").insert(a.itens.map((i) => ({ cliente_id: clienteId!, empresa_id: a.empresa_id, mes: a.mes, nome: normalizarNomeDespesa(i.nome), valor: Math.abs(i.valor) }))));
    }),
  };
}
