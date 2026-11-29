import { useMemo, useState } from "react";
import { BarChart3, Database, FileText, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { DadosImportados, Empresa } from "@/lib/saga/types";
import { montarLaudoTres, type Sinal } from "@/lib/saga/laudo-tres";
import { gerarLaudoTresPdf, type ResumoDiagnostico } from "@/lib/saga/laudo-tres-pdf";

const COR: Record<Sinal, string> = { bom: "bg-emerald-600", atencao: "bg-amber-500", critico: "bg-red-600", info: "bg-slate-400" };
const TXT: Record<Sinal, string> = { bom: "Saudável", atencao: "Atenção", critico: "Crítico", info: "Informativo" };
const ICONE = { DRE: BarChart3, BP: ShieldCheck, DFC: Database };

export function LaudoTresDemonstracoes({ dados, empresa, diagnostico }: { dados: DadosImportados; empresa: Empresa | null; diagnostico?: ResumoDiagnostico }) {
  const laudo = useMemo(() => montarLaudoTres(dados, empresa?.moeda ?? "R$"), [dados, empresa?.moeda]);
  const [aberto, setAberto] = useState(false);
  const [arquivo, setArquivo] = useState(`Laudo_3_Demonstracoes_${(empresa?.nome || "empresa").replace(/\s+/g, "_")}`);
  const [resp, setResp] = useState("");
  const [obs, setObs] = useState("");
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
        <div className="min-w-0">
          <h2 className="text-2xl font-bold tracking-tight">Três demonstrações, uma história</h2>
          <p className="text-sm text-muted-foreground">Resultado, estrutura e caixa · exercício {laudo.ano}</p>
        </div>
        <Button onClick={() => setAberto(true)}><FileText className="mr-2 h-4 w-4" />Gerar laudo em PDF</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {laudo.capitulos.map((c) => {
          const I = ICONE[c.sigla];
          return (
            <a key={c.sigla} href={`#laudo-${c.sigla}`} className="rounded-xl border-2 border-teal-600/40 bg-card p-5 text-center transition-colors hover:border-teal-600">
              <div className="text-2xl font-bold text-teal-700">{c.sigla}</div>
              <I className="mx-auto my-3 h-10 w-10 rounded-full bg-teal-600 p-2 text-white" />
              <div className="font-semibold">{c.pergunta}</div>
              <span className={cn("mt-3 inline-block rounded-full px-3 py-0.5 text-xs font-medium text-white", COR[c.sinal])}>{TXT[c.sinal]}</span>
            </a>
          );
        })}
      </div>
      <div className="rounded-lg bg-amber-100 px-4 py-3 text-sm font-semibold text-amber-950">Olhar uma só esconde o problema que está na outra.</div>

      {laudo.capitulos.map((c) => (
        <section key={c.sigla} id={`laudo-${c.sigla}`} className="space-y-3 scroll-mt-20">
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-teal-600 px-4 py-1 text-sm font-bold text-white">{c.sigla}</span>
            <h3 className="text-lg font-semibold">{c.titulo}</h3>
            <span className="text-sm text-muted-foreground">· {c.tema}</span>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {c.itens.map((it) => (
              <Card key={it.pergunta} className="overflow-hidden">
                <CardContent className="flex gap-3 p-4">
                  <div className={cn("w-1 shrink-0 rounded-full", COR[it.sinal])} />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-medium">{it.pergunta}</span>
                      <span className="text-[11px] uppercase text-muted-foreground">{TXT[it.sinal]}{it.estimado ? " · estimado" : ""}</span>
                    </div>
                    <div className="font-semibold tabular-nums">{it.resposta}</div>
                    <p className="text-sm text-muted-foreground">{it.texto}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      ))}
      {!dados.balanco && <p className="text-sm text-muted-foreground">Balanço e Fluxo de Caixa exigem o modo Contabilidade Completa.</p>}

      <Card><CardContent className="space-y-2 p-5">
        <h3 className="font-semibold">Conclusão</h3>
        <ul className="list-disc space-y-1 pl-5 text-sm">{laudo.conclusao.map((t) => <li key={t}>{t}</li>)}</ul>
      </CardContent></Card>

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Laudo — Três demonstrações</DialogTitle>
            <DialogDescription>Relatório A4 com capa, os três capítulos, a conclusão e, ao final, o resumo dos indicadores do Diagnóstico.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div><Label htmlFor="l3-arq">Nome do arquivo</Label><Input id="l3-arq" value={arquivo} onChange={(e) => setArquivo(e.target.value)} /></div>
            <div><Label htmlFor="l3-resp">Responsável (opcional)</Label><Input id="l3-resp" value={resp} onChange={(e) => setResp(e.target.value)} /></div>
            <div><Label htmlFor="l3-obs">Observações na capa (opcional)</Label><Textarea id="l3-obs" value={obs} onChange={(e) => setObs(e.target.value)} /></div>
          </div>
          <DialogFooter>
            <Button onClick={() => { gerarLaudoTresPdf(dados, empresa, { nomeArquivo: arquivo, responsavel: resp, observacoes: obs, diagnostico }); setAberto(false); }}>Baixar PDF</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
