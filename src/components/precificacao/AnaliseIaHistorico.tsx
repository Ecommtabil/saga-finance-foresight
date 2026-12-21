import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, History, Loader2, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { esquemaAnaliseIa, esquemaDadosIa, type ProjetoIa } from "@/lib/precificacao/analise-ia";
import { pct1 } from "@/lib/precificacao/cores";
import { brl } from "@/lib/simples/formato";
import { AnaliseIaTexto } from "./AnaliseIaTexto";

export const CHAVE_HISTORICO_IA = ["precificacao-analises"] as const;
const LIMITE = 50;
const dataHora = (iso: string) => new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
const produtosTxt = (n: number) => `${n} ${n === 1 ? "produto" : "produtos"}`;

async function listar(projetoId: string | null) {
  let q = supabase.from("precificacao_analises").select("id, created_at, projeto_id, projeto_nome, qtd_produtos")
    .order("created_at", { ascending: false }).order("id").limit(LIMITE);
  if (projetoId) q = q.eq("projeto_id", projetoId);
  const { data, error } = await q;
  if (error) throw error;
  return data;
}

async function abrir(id: string) {
  const { data, error } = await supabase.from("precificacao_analises").select("dados, analise").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const dados = esquemaDadosIa.safeParse(data.dados);
  const analise = esquemaAnaliseIa.safeParse(data.analise);
  return dados.success && analise.success ? { dados: dados.data, analise: analise.data } : null;
}

function Detalhe({ id }: { id: string }) {
  const q = useQuery({ queryKey: [...CHAVE_HISTORICO_IA, "detalhe", id], queryFn: () => abrir(id), staleTime: Infinity });
  if (q.isPending) return <p className="text-xs text-via-muted" role="status">Abrindo a análise…</p>;
  if (q.isError || !q.data) return <p className="text-xs text-via-bad" role="alert">Não foi possível abrir esta análise.</p>;
  const { dados, analise } = q.data;
  return (
    <div className="space-y-4">
      <AnaliseIaTexto a={analise} />
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wide text-via-muted">Produtos considerados ({dados.produtos.length})</h4>
        <p className="mt-1 text-xs text-via-muted">
          {dados.regime} · impostos da venda {pct1(dados.impostosVendaPct)} · tolerância {pct1(dados.toleranciaPp).replace("%", " p.p.")}
          {dados.produtosOmitidos > 0 ? ` · ${dados.produtosOmitidos} produtos ficaram de fora por limite` : ""}
        </p>
        <div className="mt-2 overflow-x-auto rounded-lg border border-via-border">
          <table className="via-table w-full min-w-[640px] text-sm">
            <thead>
              <tr><th>Produto</th><th>Situação</th><th>Custo</th><th>Margem desejada</th><th>Preço sugerido</th><th>Preço de mercado</th><th>Margem no mercado</th></tr>
            </thead>
            <tbody>
              {dados.produtos.map((p, i) => (
                <tr key={`${p.nome}-${i}`}>
                  <td className="font-medium text-via-ink">{p.nome}</td>
                  <td>{p.situacao}</td>
                  <td>{brl(p.custo)}</td>
                  <td>{pct1(p.margemDesejadaPct)}</td>
                  <td>{p.precoSugerido === null ? "—" : brl(p.precoSugerido)}</td>
                  <td>{p.precoMercado === null ? "—" : brl(p.precoMercado)}</td>
                  <td className={p.diferencaPp !== null && p.diferencaPp < 0 ? "text-via-bad" : ""}>{p.margemMercadoPct === null ? "—" : pct1(p.margemMercadoPct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/** Histórico das análises com IA salvas na conta do usuário, por projeto. */
export function AnaliseIaHistorico({ projeto }: { projeto: ProjetoIa }) {
  const qc = useQueryClient();
  const [todos, setTodos] = useState(false);
  const [aberta, setAberta] = useState<string | null>(null);
  const [excluir, setExcluir] = useState<string | null>(null);
  const lista = useQuery({ queryKey: [...CHAVE_HISTORICO_IA, "lista", todos ? null : projeto.id], queryFn: () => listar(todos ? null : projeto.id) });
  const remover = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("precificacao_analises").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { setExcluir(null); void qc.invalidateQueries({ queryKey: CHAVE_HISTORICO_IA }); },
  });
  const itens = lista.data ?? [];
  return (
    <div className="mt-5 border-t border-via-border pt-4" data-testid="historico-ia">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="flex items-center gap-2 text-sm font-semibold text-via-ink"><History className="h-4 w-4 text-via-muted" aria-hidden />Análises salvas</h4>
        <label className="flex items-center gap-2 text-xs text-via-text">
          <input type="checkbox" checked={todos} onChange={(e) => setTodos(e.target.checked)} className="h-3.5 w-3.5 accent-via-ink" />
          Mostrar de todos os projetos
        </label>
      </div>
      {lista.isPending && <p className="mt-3 text-xs text-via-muted" role="status">Carregando análises salvas…</p>}
      {lista.isError && <p className="mt-3 text-xs text-via-bad" role="alert">Não foi possível carregar as análises salvas.</p>}
      {lista.isSuccess && itens.length === 0 && (
        <p className="mt-3 text-xs text-via-muted">{todos ? "Nenhuma análise salva ainda." : `Nenhuma análise salva no projeto ${projeto.nome || "atual"} ainda.`} Cada análise gerada fica guardada aqui.</p>
      )}
      {remover.isError && <p className="mt-3 text-xs text-via-bad" role="alert">Não foi possível excluir a análise.</p>}
      <ul className="mt-3 space-y-2">
        {itens.map((it) => {
          const ab = aberta === it.id;
          return (
            <li key={it.id} className="rounded-lg border border-via-border">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-2">
                <button type="button" aria-expanded={ab} onClick={() => setAberta(ab ? null : it.id)} className="flex min-w-0 items-center gap-2 rounded-md px-1 py-1 text-left hover:bg-via-sub">
                  <ChevronDown className={`h-4 w-4 shrink-0 text-via-muted transition-transform ${ab ? "rotate-180" : ""}`} aria-hidden />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-via-ink">{dataHora(it.created_at)}</span>
                    <span className="block truncate text-xs text-via-muted">{it.projeto_nome} · {produtosTxt(it.qtd_produtos)}</span>
                  </span>
                </button>
                {excluir === it.id ? (
                  <span className="flex shrink-0 items-center gap-1">
                    <button type="button" disabled={remover.isPending} onClick={() => remover.mutate(it.id)} className="inline-flex items-center gap-1 rounded-md bg-via-bad px-2 py-1 text-xs font-medium text-via-on-ink disabled:opacity-50">
                      {remover.isPending && <Loader2 className="h-3 w-3 animate-spin" aria-hidden />}Confirmar exclusão
                    </button>
                    <button type="button" onClick={() => setExcluir(null)} className="rounded-md px-2 py-1 text-xs text-via-text hover:bg-via-sub">Cancelar</button>
                  </span>
                ) : (
                  <button type="button" aria-label={`Excluir análise de ${dataHora(it.created_at)}`} onClick={() => setExcluir(it.id)} className="shrink-0 rounded-md p-1.5 text-via-muted hover:bg-via-sub hover:text-via-bad">
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </button>
                )}
              </div>
              {ab && <div className="border-t border-via-border p-3"><Detalhe id={it.id} /></div>}
            </li>
          );
        })}
      </ul>
      {itens.length === LIMITE && <p className="mt-2 text-[11px] text-via-muted">Mostrando as {LIMITE} análises mais recentes.</p>}
    </div>
  );
}
