import { createFileRoute } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import { PageHeader } from "@/components/saga/PageHeader";
import { EmptyState } from "@/components/saga/EmptyState";
import { LaudoTresDemonstracoes } from "@/components/saga/LaudoTresDemonstracoes";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useSaga } from "@/lib/saga/context";
import { usePersistedState } from "@/hooks/use-persisted-state";
import { montarDiagnostico, PESOS_PADRAO } from "@/lib/saga/diagnostico-montar";
import { normalizarReferencias, referenciasPadrao, type ReferenciasDiagnostico } from "@/lib/saga/diagnostico-referencias";
import { ORDEM_SECOES, SECOES_PADRAO, VISOES_DRE_LAUDO, normalizarVisaoDreLaudo, type VisaoDreLaudo, type SecoesLaudo } from "@/lib/saga/laudo-secoes";

export const Route = createFileRoute("/laudo")({
  head: () => ({
    meta: [
      { title: "Laudo — SAGA" },
      { name: "description", content: "Laudo personalizável: escolha as análises que entram no PDF." },
      { property: "og:title", content: "Laudo personalizável — SAGA" },
      { property: "og:description", content: "Análises e demonstrações no PDF, incluindo DRE gerencial, analítica e CPC 51 / IFRS 18." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LaudoPage,
});

function LaudoPage() {
  const { dados, empresa } = useSaga();
  const [secoes, setSecoes] = usePersistedState<SecoesLaudo>("saga.laudo.secoes", SECOES_PADRAO);
  const [visaoDre, setVisaoDre] = usePersistedState<VisaoDreLaudo>("saga.laudo.dre.visao", "gerencial");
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
      {sec.demonstrativos && <div className="max-w-lg space-y-2">
        <Label htmlFor="laudo-dre-visao">Apresentação da DRE nas demonstrações</Label>
        <Select value={normalizarVisaoDreLaudo(visaoDre)} onValueChange={(valor) => setVisaoDre(normalizarVisaoDreLaudo(valor))}>
          <SelectTrigger id="laudo-dre-visao"><SelectValue /></SelectTrigger>
          <SelectContent>{VISOES_DRE_LAUDO.map((v) => <SelectItem key={v.valor} value={v.valor}>{v.titulo}</SelectItem>)}</SelectContent>
        </Select>
        {visaoDre === "cpc51" && <p className="text-sm text-muted-foreground">Prévia CPC 51: dados não segregados permanecem com travessão. A classificação das contas precisa de revisão; o PDF não atesta conformidade.</p>}
      </div>}
      <LaudoTresDemonstracoes dados={dados} empresa={empresa ?? null} diagnostico={diagnostico} secoes={sec} visaoDre={normalizarVisaoDreLaudo(visaoDre)} />
    </div>
  );
}
