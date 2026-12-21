import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { dadosParaIa, type AnaliseIa as Analise, type ProjetoIa } from "@/lib/precificacao/analise-ia";
import { analisarMargemComIa } from "@/lib/precificacao/analise-ia.functions";
import { usePrecificacao } from "@/lib/precificacao/store";
import { lerEstado } from "@/lib/workspaces";
import { AnaliseIaHistorico, CHAVE_HISTORICO_IA } from "./AnaliseIaHistorico";
import { AnaliseIaTexto } from "./AnaliseIaTexto";

/** Projeto local ativo (só no navegador). */
function projetoAtivo(): ProjetoIa {
  const e = lerEstado();
  return { id: e.ativoId.slice(0, 80), nome: (e.projetos.find((p) => p.id === e.ativoId)?.nome ?? "").slice(0, 120) };
}

export function AnaliseIa() {
  const { empresa, produtos } = usePrecificacao();
  const [conectado, setConectado] = useState<boolean | null>(null);
  const [feita, setFeita] = useState<{ analise: Analise; base: string; salva: boolean } | null>(null);
  const [projeto, setProjeto] = useState<ProjetoIa | null>(null);
  const qc = useQueryClient();
  const [erro, setErro] = useState<string | null>(null);
  useEffect(() => {
    setProjeto(projetoAtivo());
    void supabase.auth.getSession().then(({ data }) => setConectado(Boolean(data.session)));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setConectado(Boolean(s)));
    return () => data.subscription.unsubscribe();
  }, []);
  const dados = dadosParaIa(empresa, produtos);
  const base = JSON.stringify(dados);
  const chamar = useServerFn(analisarMargemComIa);
  const gerar = useMutation({
    mutationFn: async () => {
      if (!dados) throw new Error("sem dados");
      return { r: await chamar({ data: { dados, projeto: projetoAtivo() } }), base };
    },
    onMutate: () => setErro(null),
    onSuccess: ({ r, base: b }) => { if (r.ok) { setFeita({ analise: r.analise, base: b, salva: r.salva }); void qc.invalidateQueries({ queryKey: CHAVE_HISTORICO_IA }); } else setErro(r.erro); },
    onError: () => setErro("Não foi possível gerar a análise com IA agora. Tente novamente em instantes."),
  });
  const a = feita?.analise;
  return (
    <section aria-labelledby="ia-titulo" className="rounded-xl border border-via-border bg-via-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-64">
          <h3 id="ia-titulo" className="flex items-center gap-2 text-sm font-semibold text-via-ink"><Sparkles className="h-4 w-4 text-via-gold" aria-hidden />Análise com IA</h3>
          <p className="mt-1 text-xs text-via-muted">Resumo dos produtos abaixo, dentro e acima da margem e dos principais fatores, escrito pela IA a partir dos números desta aba. Cada análise gerada fica salva para consulta.</p>
        </div>
        {conectado === false ? (
          <Link to="/auth" search={{ redirect: "/calculadoras/precificacao?aba=margem" }} className="inline-flex items-center gap-2 rounded-md border border-via-border bg-via-surface px-3 py-2 text-sm font-medium text-via-ink hover:bg-via-sub">Entrar para usar a IA</Link>
        ) : (
          <button type="button" disabled={!dados || gerar.isPending || conectado === null} onClick={() => gerar.mutate()}
            className="inline-flex items-center gap-2 rounded-md bg-via-ink px-3 py-2 text-sm font-medium text-via-on-ink hover:bg-via-ink/90 disabled:opacity-50">
            {gerar.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Sparkles className="h-4 w-4 text-via-gold" aria-hidden />}
            {gerar.isPending ? "Gerando análise…" : a ? "Gerar novamente" : "Gerar análise com IA"}
          </button>
        )}
      </div>
      {!dados && <p className="mt-3 text-xs text-via-muted">Informe o preço de mercado de pelo menos um produto para gerar a análise.</p>}
      {conectado === false && <p className="mt-3 text-xs text-via-muted">A análise com IA fica disponível depois de entrar na sua conta.</p>}
      {gerar.isPending && <p className="mt-3 text-xs text-via-muted" role="status">A IA está lendo os números. Isso pode levar até um minuto.</p>}
      {erro && <p className="mt-3 rounded-lg border border-via-bad/30 bg-via-bad/10 px-3 py-2 text-xs text-via-bad" role="alert">{erro}</p>}
      {a && (
        <div className="mt-4 space-y-4" data-testid="analise-ia">
          {feita.base !== base && <p className="rounded-lg border border-via-warn/30 bg-via-warn/10 px-3 py-2 text-xs text-via-warn" role="status">Os dados mudaram depois desta análise. Gere novamente para atualizar.</p>}
          {dados && dados.produtosOmitidos > 0 && <p className="text-xs text-via-muted">A análise considerou os {dados.produtos.length} produtos mais distantes da margem desejada.</p>}
          {!feita.salva && <p className="rounded-lg border border-via-warn/30 bg-via-warn/10 px-3 py-2 text-xs text-via-warn" role="alert">A análise foi gerada, mas não foi possível salvá-la no histórico.</p>}
          <AnaliseIaTexto a={a} />
          <p className="text-[11px] text-via-muted">Texto gerado por IA a partir dos números calculados pelo sistema. Confira antes de decidir.</p>
        </div>
      )}
      {conectado && projeto && <AnaliseIaHistorico projeto={projeto} />}
    </section>
  );
}
