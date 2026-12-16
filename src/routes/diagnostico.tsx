import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Download,
  TrendingUp,
  TrendingDown,
  Minus,
  ArrowUpDown,
  ArrowDownWideNarrow,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader } from "@/components/saga/PageHeader";
import { classificarScore, montarDiagnostico, PESOS_PADRAO, type ScoredSecao, parametrosDoDiagnostico } from "@/lib/saga/diagnostico-montar";
import { EmptyState } from "@/components/saga/EmptyState";
import { INDICADORES_BASICOS } from "@/lib/saga/basico";
import { useSaga } from "@/lib/saga/context";
import {
  margens,
  indicadoresLiquidez,
  indicadoresEndividamento,
  indicadoresRentabilidade,
} from "@/lib/saga/calculations";
import { fmtNum, fmtPct, fmtMult, safeDiv } from "@/lib/saga/formatters";
import { gerarDiagnosticoPDF, type DiagSecao } from "@/lib/saga/diagnostico-pdf";
import { mediaScores, scorePonderado, type StatusDiagnostico } from "@/lib/saga/diagnostico-score";

import { usePersistedState } from "@/hooks/use-persisted-state";
import { ReferenciasDiagnosticoEditor } from "@/components/saga/ReferenciasDiagnostico";
import { avaliarReferencia, normalizarReferencias, referenciasPadrao, textoReferencia, type ReferenciasDiagnostico } from "@/lib/saga/diagnostico-referencias";

export const Route = createFileRoute("/diagnostico")({
  head: () => ({
    meta: [
      { title: "Diagnóstico — SAGA" },
      { name: "description", content: "Diagnóstico financeiro consolidado: lucratividade, gestão e endividamento." },
      { property: "og:title", content: "Diagnóstico — SAGA" },
      { property: "og:description", content: "Painel de diagnóstico com semáforo de saúde financeira." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DiagnosticoPage,
});

type Status = StatusDiagnostico;

const STATUS_STYLE: Record<Status, { dot: string; label: string; text: string }> = {
  bom: { dot: "bg-emerald-500", label: "Saudável", text: "text-emerald-700" },
  atencao: { dot: "bg-amber-500", label: "Atenção", text: "text-amber-700" },
  ruim: { dot: "bg-red-500", label: "Crítico", text: "text-red-700" },
  neutro: { dot: "bg-muted-foreground", label: "—", text: "text-muted-foreground" },
};


function ScoreGauge({ score }: { score: number }) {
  const c = classificarScore(score);
  const size = 168;
  const stroke = 14;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          className="fill-none stroke-muted"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circ - dash}`}
          className={`fill-none ${c.anel} transition-all`}
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className={`text-4xl font-bold tabular-nums ${c.cor}`}>
          {fmtNum(score, 1)}
        </span>
        <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
          de 100
        </span>
      </div>
    </div>
  );
}

function ScoreSummary({
  secoes,
  pesos,
}: {
  secoes: ScoredSecao[];
  pesos: number[];
}) {
  const secoesScore = secoes.map((s) => ({
    titulo: s.titulo,
    score: mediaScores(s.cards),
  }));
  const overall = scorePonderado(secoesScore.map((s, i) => ({
    score: s.score, peso: pesos[i] ?? 0,
  }))) ?? 0;
  const c = classificarScore(overall);
  const totalCards = secoes.reduce((acc, s) => acc + s.cards.length, 0);
  const cont = { bom: 0, atencao: 0, ruim: 0, neutro: 0 } as Record<Status, number>;
  secoes.forEach((s) => s.cards.forEach((k) => (cont[k.status] += 1)));
  const totalPesos = pesos.reduce((a, b) => a + b, 0);

  return (
    <Card className={`overflow-hidden border ${c.faixa}`}>
      <CardContent className="p-6">
        <div className="grid gap-6 md:grid-cols-[auto_1fr]">
          <div className="flex flex-col items-center gap-3">
            <ScoreGauge score={overall} />
            <div className="flex items-center gap-2">
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-md bg-white text-lg font-bold shadow-sm ${c.cor}`}
              >
                {c.letra}
              </span>
              <span className={`text-sm font-semibold ${c.cor}`}>{c.rotulo}</span>
            </div>
          </div>
          <div className="space-y-4">
            <div>
              <div className="text-xs uppercase tracking-wider text-muted-foreground">
                Score Financeiro Consolidado
              </div>
              <p className="mt-1 text-sm text-foreground/80">
                Nota geral calculada a partir de <b>{totalCards}</b> indicadores nas
                três dimensões do diagnóstico, ponderada pelos pesos ajustáveis
                abaixo. A nota segue uma curva gradual: 40 no limite de atenção e
                70 no limite saudável. Desempenhos melhores continuam ganhando
                pontos, aproximando-se de 100 sem atingir o teto tão cedo.
                Indicadores indisponíveis não entram na média.
              </p>
              <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" /> {cont.bom} saudáveis
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-amber-500" /> {cont.atencao} em atenção
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-red-500" /> {cont.ruim} críticos
                </span>
                {cont.neutro > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-muted-foreground" /> {cont.neutro} indisponíveis
                  </span>
                )}
              </div>
            </div>
            <div className="grid gap-3 xl:grid-cols-3">
              {secoesScore.map((s, i) => {
                const sc = s.score ?? 0;
                const cs = classificarScore(sc);
                const pesoRel = totalPesos > 0 ? (pesos[i] / totalPesos) * 100 : 0;
                return (
                  <div key={s.titulo} className="rounded-md border bg-white p-3">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="min-w-0 break-words text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        {s.titulo}
                      </span>
                      <span className={`text-xs font-semibold ${cs.cor}`}>
                        {cs.letra}
                      </span>
                    </div>
                    <div className="mt-1 flex items-baseline gap-1">
                      <span className={`text-xl font-bold tabular-nums ${cs.cor}`}>
                        {fmtNum(s.score, 1)}
                      </span>
                      <span className="text-[10px] text-muted-foreground">/100</span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={`h-full rounded-full ${
                          sc >= 70
                            ? "bg-emerald-500"
                            : sc >= 55
                              ? "bg-amber-500"
                              : sc >= 40
                                ? "bg-orange-500"
                                : "bg-red-500"
                        }`}
                        style={{ width: `${Math.max(0, Math.min(100, sc))}%` }}
                      />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[10px] text-muted-foreground">
                      <span>{cs.rotulo}</span>
                      <span className="tabular-nums">peso {pesoRel.toFixed(0)}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Ajuste os pesos na aba <b>Parâmetros</b> para refletir a prioridade
              do seu negócio.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ParametrosTab({
  pesos,
  onPesosChange,
  secoes,
  referencias,
  onReferenciasChange,
  basico = false,
}: {
  pesos: number[];
  onPesosChange: (i: number, v: number) => void;
  secoes: ScoredSecao[];
  referencias: ReferenciasDiagnostico;
  onReferenciasChange: (referencias: ReferenciasDiagnostico) => void;
  basico?: boolean;
}) {
  const [inverso, setInverso] = useState(false);
  const rotulos = ["Lucratividade", "Gestão", "Endividamento"];
  const descricoes = [
    "Peso das margens (Bruta, EBITDA, Operacional e Líquida) no score final.",
    basico ? "Peso dos retornos (ROE e ROIC) no score final." : "Peso dos retornos (ROE, ROA, ROIC) e giro do ativo no score final.",
    basico ? "Peso da dívida sobre o patrimônio e da cobertura de juros no score final." : "Peso da estrutura de capital, cobertura de juros e liquidez no score final.",
  ];
  const total = pesos.reduce((a, b) => a + b, 0) || 1;

  const ranking = secoes
    .flatMap((sec) =>
      sec.cards
        .filter((c) => c.score !== null)
        .map((c) => ({
          titulo: c.titulo,
          secao: sec.titulo,
          status: c.status,
          score: c.score ?? 0,
        })),
    )
    .sort((a, b) => (inverso ? a.score - b.score : b.score - a.score));

  return (
    <div className="space-y-6">
      <ReferenciasDiagnosticoEditor referencias={referencias} onSalvar={onReferenciasChange} {...(basico ? { apenas: INDICADORES_BASICOS } : {})} />
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Parâmetros do Score</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <p className="text-sm text-muted-foreground">
            Defina a importância relativa de cada dimensão do diagnóstico. O Score
            Financeiro Consolidado é recalculado em tempo real usando média
            ponderada. Os valores abaixo são normalizados para 100%.
          </p>
          <div className="space-y-5">
            {rotulos.map((rot, i) => {
              const rel = (pesos[i] / total) * 100;
              return (
                <div key={rot} className="space-y-2">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <div className="text-sm font-medium">{rot}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {descricoes[i]}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-semibold tabular-nums">
                        {pesos[i]}
                      </div>
                      <div className="text-[10px] uppercase text-muted-foreground">
                        {rel.toFixed(0)}% do total
                      </div>
                    </div>
                  </div>
                  <Slider
                    value={[pesos[i]]}
                    min={0}
                    max={100}
                    step={1}
                    onValueChange={(v) => onPesosChange(i, v[0])}
                    aria-label={`Peso ${rot}`}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between border-t pt-4">
            <span className="text-xs text-muted-foreground">
              Soma bruta dos pesos: <b className="tabular-nums">{total}</b>
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onPesosChange(0, 34);
                onPesosChange(1, 33);
                onPesosChange(2, 33);
              }}
            >
              Redefinir padrão
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">Ranking dos Indicadores</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Ordenação por score individual ({inverso ? "mais críticos primeiro" : "maior score primeiro"}).
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setInverso((v) => !v)}
              className="shrink-0"
            >
              {inverso ? (
                <ArrowDownWideNarrow className="mr-2 h-4 w-4" />
              ) : (
                <ArrowUpDown className="mr-2 h-4 w-4" />
              )}
              {inverso ? "Maior primeiro" : "Críticos primeiro"}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {ranking.map((item, i) => {
              const s = STATUS_STYLE[item.status];
              return (
                <div
                  key={`${item.secao}-${item.titulo}`}
                  className="flex items-center gap-3 rounded-md border px-3 py-2.5 transition-colors hover:bg-muted/40"
                >
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground">
                    {i + 1}
                  </div>
                  <div
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${s.dot}`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium">
                        {item.titulo}
                      </span>
                      <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                        {item.secao}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={`h-full rounded-full ${
                          item.score >= 70
                            ? "bg-emerald-500"
                            : item.score >= 55
                              ? "bg-amber-500"
                              : item.score >= 40
                                ? "bg-orange-500"
                                : "bg-red-500"
                        }`}
                        style={{ width: `${item.score}%` }}
                      />
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className={`text-sm font-bold tabular-nums ${s.text}`}>
                      {fmtNum(item.score, 1)}
                    </div>
                    <div className="text-[10px] text-muted-foreground">/100</div>
                  </div>
                </div>
              );
            })}
            {ranking.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Nenhum indicador disponível para o período selecionado.
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function IndicadorCard({
  titulo,
  valor,
  status,
  interpretacao,
  referencia,
  delta,
  deltaLabel,
  pctPoints,
  score,
}: {
  titulo: string;
  valor: string;
  status: Status;
  score: number | null;
  interpretacao: string;
  referencia: string;
  delta?: number;
  deltaLabel?: string;
  pctPoints?: boolean;
}) {
  const s = STATUS_STYLE[status];
  const hasDelta = delta !== undefined && isFinite(delta);
  const deltaPositive = hasDelta && delta > 0.0001;
  const deltaNegative = hasDelta && delta < -0.0001;
  const DeltaIcon = deltaPositive ? TrendingUp : deltaNegative ? TrendingDown : Minus;
  const deltaText = hasDelta
    ? pctPoints
      ? `${delta > 0 ? "+" : ""}${(delta * 100).toFixed(1)} p.p.`
      : `${delta > 0 ? "+" : ""}${delta.toFixed(2)}`
    : null;
  const semaforoAceso: Record<Status, "top" | "mid" | "bot" | null> = {
    ruim: "top",
    atencao: "mid",
    bom: "bot",
    neutro: null,
  };
  const aceso = semaforoAceso[status];
  return (
    <Card className="h-full">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {titulo}
          </CardTitle>
          <span className={`flex items-center gap-1.5 text-[10px] font-medium ${s.text}`}>
            <span className={`h-2 w-2 rounded-full ${s.dot}`} />
            {s.label}
          </span>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-start gap-3">
          <div className="flex flex-col items-center gap-1 rounded-md bg-neutral-900 p-1.5 shadow-inner">
            <span
              className={`h-2.5 w-2.5 rounded-full transition-all ${
                aceso === "top"
                  ? "bg-red-500 shadow-[0_0_6px_2px_rgba(239,68,68,0.7)]"
                  : "bg-red-500/15"
              }`}
            />
            <span
              className={`h-2.5 w-2.5 rounded-full transition-all ${
                aceso === "mid"
                  ? "bg-amber-400 shadow-[0_0_6px_2px_rgba(251,191,36,0.7)]"
                  : "bg-amber-400/15"
              }`}
            />
            <span
              className={`h-2.5 w-2.5 rounded-full transition-all ${
                aceso === "bot"
                  ? "bg-emerald-500 shadow-[0_0_6px_2px_rgba(16,185,129,0.7)]"
                  : "bg-emerald-500/15"
              }`}
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2">
              <div className="text-2xl font-semibold tabular-nums">{valor}</div>
              {hasDelta && (
                <span
                  className={`inline-flex items-center gap-0.5 text-[11px] font-medium tabular-nums ${
                    deltaPositive
                      ? "text-emerald-700"
                      : deltaNegative
                        ? "text-red-700"
                        : "text-muted-foreground"
                  }`}
                  title={deltaLabel}
                >
                  <DeltaIcon className="h-3 w-3" />
                  {deltaText}
                </span>
              )}
            </div>
            <div className="mt-1 flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
              <span>Score</span>
              <span className={`font-semibold tabular-nums ${s.text}`}>
                {fmtNum(score, 1)}
              </span>
              <span>/100</span>
            </div>
            {deltaLabel && hasDelta && (
              <p className="mt-0.5 text-[10px] text-muted-foreground">{deltaLabel}</p>
            )}
          </div>
        </div>
        <p className="mt-2 text-xs text-foreground/80">{interpretacao}</p>
        <p className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground">
          Referência: {referencia}
        </p>
      </CardContent>
    </Card>
  );
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-3 rounded-md bg-primary px-3 py-2 text-xs font-semibold uppercase tracking-wider text-primary-foreground">
        {titulo}
      </div>
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">{children}</div>
    </section>
  );
}

function DiagnosticoPage() {
  const { dados, modo, empresa } = useSaga();
  const anosDisponiveis = dados?.anos ?? [];
  const [anoSelecionado, setAnoSelecionado] = useState<number | null>(
    anosDisponiveis.length ? anosDisponiveis[anosDisponiveis.length - 1] : null,
  );
  const [referenciasSalvas, setReferencias] = usePersistedState<ReferenciasDiagnostico>("saga.diagnostico.referencias", referenciasPadrao);
  const referencias = normalizarReferencias(referenciasSalvas);
  const [pesos, setPesos] = usePersistedState<number[]>("saga.diagnostico.pesos", PESOS_PADRAO);
  const atualizarPeso = (i: number, v: number) =>
    setPesos((prev) => prev.map((p, idx) => (idx === i ? v : p)));
  if (!dados) {
    return (
      <>
        <PageHeader titulo="Diagnóstico" />
        <EmptyState titulo="Diagnóstico indisponível" />
      </>
    );
  }

  const { secoes, resumoDiagnostico, anoAtual, anoAnterior } = montarDiagnostico(dados, anoSelecionado, referencias, pesos, modo ?? dados.modo);

  const exportar = () => {
    gerarDiagnosticoPDF({
      empresa: empresa?.nome || "Empresa",
      anoBase: anoAtual,
      secoes,
      ...(modo === "basica"
        ? {
            observacao:
              "Modelagem Financeira Básica: diagnóstico calculado com os 8 indicadores disponíveis a partir de DRE, caixa, dívida total e patrimônio líquido.",
            parametros: parametrosDoDiagnostico(secoes, referencias, pesos),
          }
        : {}),
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        titulo="Diagnóstico"
        subtitulo={`Leitura do período ${anoAtual}${anoAnterior !== null ? ` (variações vs ${anoAnterior})` : ""}.`}
        action={
          <div className="flex items-center gap-2">
            <Select
              value={String(anoAtual)}
              onValueChange={(v) => setAnoSelecionado(Number(v))}
            >
              <SelectTrigger className="h-9 w-[140px]">
                <SelectValue placeholder="Período" />
              </SelectTrigger>
              <SelectContent>
                {anosDisponiveis.map((a) => (
                  <SelectItem key={a} value={String(a)}>
                    {a}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button onClick={exportar} size="sm">
              <Download className="mr-2 h-4 w-4" />
              Exportar PDF
            </Button>
          </div>
        }
      />

      <Tabs defaultValue="diagnostico" className="w-full">
        <TabsList>
          <TabsTrigger value="diagnostico">Diagnóstico</TabsTrigger>
          <TabsTrigger value="parametros">Parâmetros</TabsTrigger>
        </TabsList>
        <TabsContent value="diagnostico" className="mt-4 space-y-6">
          <ScoreSummary secoes={secoes} pesos={pesos} />
          {secoes.map((sec) => (
            <Secao key={sec.titulo} titulo={sec.titulo}>
              {sec.cards.map((c) => (
                <IndicadorCard
                  key={c.titulo}
                  titulo={c.titulo}
                  valor={c.valor}
                  status={c.status}
                  score={c.score}
                  interpretacao={c.interpretacao}
                  referencia={c.referencia}
                  delta={c.delta}
                  deltaLabel={c.deltaLabel}
                  pctPoints={c.pctPoints}
                />
              ))}
            </Secao>
          ))}
          {modo === "basica" && (
            <p className="text-xs text-muted-foreground">
              Diagnóstico adaptado à Modelagem Financeira Básica: considera apenas os indicadores calculáveis com DRE, caixa, dívida total e patrimônio líquido.
            </p>
          )}
        </TabsContent>
        <TabsContent value="parametros" className="mt-4">
          <ParametrosTab
            pesos={pesos}
            onPesosChange={atualizarPeso}
            secoes={secoes}
            referencias={referencias}
            onReferenciasChange={setReferencias}
            basico={modo === "basica"}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}