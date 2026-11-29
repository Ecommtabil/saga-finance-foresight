import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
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
import { PreviaPdfPaginada } from "./PreviaPdfPaginada";
import { gerarLaudoTresPdf, type MarcaLaudo, type ResumoDiagnostico } from "@/lib/saga/laudo-tres-pdf";
import { usePersistedState } from "@/hooks/use-persisted-state";
import type { SecoesLaudo, VisaoDreLaudo } from "@/lib/saga/laudo-secoes";
import logoBranco from "@/assets/ecommtabil-logo-branco.png.asset.json";

/** Reduz a imagem para no máx. 600px e converte para PNG (jsPDF aceita PNG/JPEG). */
async function prepararLogo(file: File): Promise<{ logo: string; logoProporcao: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const escala = Math.min(1, 600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * escala)); c.height = Math.max(1, Math.round(img.naturalHeight * escala));
    const contexto = c.getContext("2d");
    if (!contexto) throw new Error("Não foi possível preparar o logo.");
    contexto.drawImage(img, 0, 0, c.width, c.height);
    return { logo: c.toDataURL("image/png"), logoProporcao: c.width / c.height };
  } finally { URL.revokeObjectURL(url); }
}

const COR: Record<Sinal, string> = { bom: "bg-emerald-600", atencao: "bg-amber-500", critico: "bg-red-600", info: "bg-slate-400" };
const TXT: Record<Sinal, string> = { bom: "Saudável", atencao: "Atenção", critico: "Crítico", info: "Informativo" };
const ICONE = { DRE: BarChart3, BP: ShieldCheck, DFC: Database };

export function LaudoTresDemonstracoes({ dados, empresa, diagnostico, secoes, visaoDre = "gerencial" }: { dados: DadosImportados; empresa: Empresa | null; diagnostico?: ResumoDiagnostico; secoes: SecoesLaudo; visaoDre?: VisaoDreLaudo }) {
  const laudo = useMemo(() => montarLaudoTres(dados, empresa?.moeda ?? "R$"), [dados, empresa?.moeda]);
  const [aberto, setAberto] = useState(false);
  const [arquivo, setArquivo] = useState(`Laudo_${(empresa?.nome || "empresa").replace(/\s+/g, "_")}`);
  const [resp, setResp] = usePersistedState<string>("saga.laudo3.responsavel", "");
  const [marca, setMarca] = usePersistedState<MarcaLaudo>("saga.laudo3.marca", {});
  const [erroLogo, setErroLogo] = useState<string | null>(null);
  const [obs, setObs] = useState("");
  const [previa, setPrevia] = useState<Blob | null>(null);
  const [logoPadrao, setLogoPadrao] = useState<{ logo: string; logoProporcao: number } | null>(null);
  const usarLogoPadrao = marca.logoEcommtabil !== false;
  useEffect(() => {
    if (!aberto || !usarLogoPadrao || logoPadrao) return;
    let ativo = true;
    void (async () => {
      try {
        const resposta = await fetch(logoBranco.url);
        if (!resposta.ok) throw new Error("Falha ao carregar logo.");
        const logo = await prepararLogo(new File([await resposta.blob()], "logo.png", { type: "image/png" }));
        if (ativo) { setLogoPadrao(logo); setErroLogo(null); }
      } catch {
        if (ativo) setErroLogo("Não foi possível carregar o logo Ecommtabil. Reabra esta janela para tentar novamente.");
      }
    })();
    return () => { ativo = false; };
  }, [aberto, usarLogoPadrao, logoPadrao]);
  const marcaPdf: MarcaLaudo = usarLogoPadrao ? { ...marca, ...logoPadrao, logoBranco: true } : marca;
  const logoCarregando = usarLogoPadrao && !logoPadrao;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-tight">{secoes.tres ? "Três demonstrações, uma história" : "Prévia do conteúdo"}</h2>
          <p className="text-sm text-muted-foreground">{secoes.tres ? `Resultado, estrutura e caixa · exercício ${laudo.ano}` : "As seções marcadas acima entram no PDF."}</p>
        </div>
        <Button onClick={() => setAberto(true)} disabled={!Object.values(secoes).some(Boolean)}><FileText className="mr-2 h-4 w-4" />Gerar laudo em PDF</Button>
      </div>
      {secoes.tres && <>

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
      {laudo.faltando.length > 0 && (
        <div className="rounded-lg border border-dashed px-4 py-3 text-sm text-muted-foreground">
          <strong className="text-foreground">Laudo parcial.</strong> Não importado: {laudo.faltando.join(", ")}.{" "}
          Importe essas partes em <Link to="/upload" className="underline">Importação</Link> para completar o laudo.
        </div>
      )}

      <Card><CardContent className="space-y-2 p-5">
        <h3 className="font-semibold">Conclusão</h3>
        <ul className="list-disc space-y-1 pl-5 text-sm">{laudo.conclusao.map((t) => <li key={t}>{t}</li>)}</ul>
      </CardContent></Card>
      </>}

      <Dialog open={aberto} onOpenChange={(v) => { setAberto(v); if (!v) setPrevia(null); }}>
        <DialogContent className={previa ? "max-w-4xl" : undefined}>
          <DialogHeader>
            <DialogTitle>Laudo personalizado</DialogTitle>
            <DialogDescription>Relatório A4 com capa e as seções marcadas, na ordem do menu Laudo.</DialogDescription>
          </DialogHeader>
          {previa ? <PreviaPdfPaginada blob={previa} /> : <div className="space-y-3">
            <div><Label htmlFor="l3-arq">Nome do arquivo</Label><Input id="l3-arq" value={arquivo} onChange={(e) => setArquivo(e.target.value)} /></div>
            <div>
              <Label htmlFor="l3-logo">Logotipo (opcional)</Label>
              <div className="mt-1 flex items-center gap-3">
                {(usarLogoPadrao || marca.logo) && <img src={usarLogoPadrao ? logoBranco.url : marca.logo} alt="Logotipo" className="h-12 max-w-[120px] rounded border bg-sidebar object-contain p-1" />}
                <Input id="l3-logo" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={async (e) => {
                  const f = e.target.files?.[0]; if (!f) return;
                  setErroLogo(null);
                  try { const r = await prepararLogo(f); setMarca((m) => ({ ...m, ...r, logoEcommtabil: false, logoBranco: false })); } catch { setErroLogo("Não foi possível ler essa imagem. Use PNG ou JPG."); }
                }} />
                {(usarLogoPadrao || marca.logo) && <Button type="button" variant="ghost" size="sm" onClick={() => setMarca(({ logo, logoProporcao, ...m }) => ({ ...m, logoEcommtabil: false, logoBranco: false }))}>Remover</Button>}
              </div>
              {!usarLogoPadrao && <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => setMarca((m) => ({ ...m, logoEcommtabil: true }))}>Usar logo Ecommtabil</Button>}
              {erroLogo && <p className="mt-1 text-xs text-destructive">{erroLogo}</p>}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><Label htmlFor="l3-resp">Responsável (opcional)</Label><Input id="l3-resp" value={resp} onChange={(e) => setResp(e.target.value)} /></div>
              <div><Label htmlFor="l3-cargo">Cargo / registro</Label><Input id="l3-cargo" placeholder="Contador · CRC" value={marca.cargo ?? ""} onChange={(e) => setMarca((m) => ({ ...m, cargo: e.target.value }))} /></div>
              <div><Label htmlFor="l3-email">E-mail</Label><Input id="l3-email" type="email" value={marca.email ?? ""} onChange={(e) => setMarca((m) => ({ ...m, email: e.target.value }))} /></div>
              <div><Label htmlFor="l3-tel">Telefone</Label><Input id="l3-tel" value={marca.telefone ?? ""} onChange={(e) => setMarca((m) => ({ ...m, telefone: e.target.value }))} /></div>
            </div>
            <div><Label htmlFor="l3-obs">Observações na capa (opcional)</Label><Textarea id="l3-obs" value={obs} onChange={(e) => setObs(e.target.value)} /></div>
          </div>}
          <DialogFooter>
            {previa
              ? <>
                  <Button variant="outline" onClick={() => setPrevia(null)}>Voltar e editar</Button>
                  <Button variant="outline" onClick={() => imprimirPdf(previa)}>Imprimir</Button>
                </>
              : <Button variant="outline" disabled={logoCarregando} onClick={() => setPrevia(gerarLaudoTresPdf(dados, empresa, { nomeArquivo: arquivo, responsavel: resp, observacoes: obs, diagnostico, marca: marcaPdf, secoes, visaoDre, apenasGerar: true }) ?? null)}>Pré-visualizar</Button>}
            <Button disabled={logoCarregando} onClick={() => { gerarLaudoTresPdf(dados, empresa, { nomeArquivo: arquivo, responsavel: resp, observacoes: obs, diagnostico, marca: marcaPdf, secoes, visaoDre }); setAberto(false); setPrevia(null); }}>Baixar PDF</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Imprime o próprio PDF (mesma paginação, rodapés e assinatura) via iframe oculto. */
function imprimirPdf(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const f = document.createElement("iframe");
  f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  f.src = url;
  f.onload = () => {
    try { f.contentWindow?.focus(); f.contentWindow?.print(); }
    catch { window.open(url, "_blank"); }
  };
  document.body.appendChild(f);
  setTimeout(() => { f.remove(); URL.revokeObjectURL(url); }, 120_000);
}
