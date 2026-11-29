import { createFileRoute } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import { PageHeader } from "@/components/saga/PageHeader";
import { EmptyState } from "@/components/saga/EmptyState";
import { LaudoTresDemonstracoes } from "@/components/saga/LaudoTresDemonstracoes";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { useSaga } from "@/lib/saga/context";
import { usePersistedState } from "@/hooks/use-persisted-state";
import { montarDiagnostico, PESOS_PADRAO } from "@/lib/saga/diagnostico-montar";
import { normalizarReferencias, referenciasPadrao, type ReferenciasDiagnostico } from "@/lib/saga/diagnostico-referencias";
import { ORDEM_SECOES, SECOES_PADRAO, type SecoesLaudo } from "@/lib/saga/laudo-secoes";

export const Route = createFileRoute("/laudo")({
  head: () => ({
    meta: [
      { title: "Laudo — SAGA" },
      { name: "description", content: "Laudo personalizável: escolha as análises que entram no PDF." },
    ],
  }),
  component: LaudoPage,
});

function LaudoPage() {
  const { dados, empresa } = useSaga();
  const [secoes, setSecoes] = usePersistedState<SecoesLaudo>("saga.laudo.secoes", SECOES_PADRAO);
  const [refs] = usePersistedState<ReferenciasDiagnostico>("saga.diagnostico.referencias", referenciasPadrao);
  const [pesos] = usePersistedState<number[]>("saga.diagnostico.pesos", PESOS_PADRAO);
  if (!dados) return <><PageHeader titulo="Laudo" /><EmptyState titulo="Laudo indisponível" /></>;
  const sec = { ...SECOES_PADRAO, ...secoes };
  const diagnostico = montarDiagnostico(dados, null, normalizarReferencias(refs), pesos).resumoDiagnostico;
  return (
    <div className="space-y-6">
      <PageHeader titulo="Laudo" subtitulo="Marque as análises que devem entrar no laudo. A ordem do PDF segue a lista abaixo." />
      <Card>
        <CardContent className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
          {ORDEM_SECOES.map((o, i) => (
            <label key={o.chave} className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 hover:bg-muted/40">
              <Checkbox
                checked={sec[o.chave]}
                onCheckedChange={(v) => setSecoes({ ...sec, [o.chave]: v === true })}
                aria-label={o.titulo}
                className="mt-0.5"
              />
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-sm font-medium">
                  {i + 1}. {o.titulo}
                  {i === 0 && <Lock className="h-3 w-3 text-muted-foreground" aria-label="Sempre a primeira seção" />}
                </span>
                <span className="block text-xs text-muted-foreground">{o.descricao}</span>
              </span>
            </label>
          ))}
        </CardContent>
      </Card>
      <LaudoTresDemonstracoes dados={dados} empresa={empresa ?? null} diagnostico={diagnostico} secoes={sec} />
    </div>
  );
}
