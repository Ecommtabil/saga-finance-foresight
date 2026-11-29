import { useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Download, Presentation, Settings, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMini, usePacote } from "@/lib/mini/data";
import { baixarModeloVendas, lerVendas, type ResultadoImportacao } from "@/lib/mini/import";
import { rotuloMes, rotuloMesLongo } from "@/lib/mini/format";
import { useBase } from "@/components/mini/useAnalise";
import { NAVY, NAVY2, OURO, Vazio } from "@/components/mini/ui";
import { DreGerencial } from "@/components/mini/DreGerencial";
import { DreDetalhado } from "@/components/mini/DreDetalhado";
import { AnaliseGerencial } from "@/components/mini/AnaliseGerencial";
import { Produtos } from "@/components/mini/Produtos";
import { PvmMini } from "@/components/mini/PvmMini";
import { Simuladores } from "@/components/mini/Simuladores";
import { ParametrosDialog } from "@/components/mini/ParametrosDialog";

export const Route = createFileRoute("/_authenticated/saga-mini/$clienteId")({
  head: () => ({ meta: [{ title: "Saga Mini — Cliente" }] }),
  component: ClientePage,
});

function ClientePage() {
  const { clienteId } = Route.useParams();
  const { data: pacote, isLoading, error } = usePacote(clienteId);
  const base = useBase(pacote);
  const api = useMini(clienteId);
  const [periodo, setPeriodo] = useState<string | "total">("total");
  const [empresa, setEmpresa] = useState<string | null>(null);
  const [params, setParams] = useState(false);
  const [previa, setPrevia] = useState<ResultadoImportacao | null>(null);
  const [ppt, setPpt] = useState(false);
  const arq = useRef<HTMLInputElement>(null);
  const meses = useMemo(() => (!base ? [] : periodo === "total" ? base.meses : [periodo]), [base, periodo]);
  const [comp, setComp] = useState("");
  const [gerando, setGerando] = useState(false);

  if (isLoading) return <p className="text-sm text-slate-500">Carregando…</p>;
  if (error || !pacote || !base) return <p className="text-sm text-red-700">Cliente não encontrado. <Link to="/saga-mini" className="underline">Voltar</Link></p>;
  const multi = base.empresas.length > 1;
  const empAtiva = multi ? empresa : null;

  return (
    <div className="-m-6 min-h-full bg-slate-50">
      <div className="sticky top-0 z-20 space-y-2 px-4 py-3 text-white shadow" style={{ background: NAVY }}>
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/saga-mini" aria-label="Voltar aos clientes" className="rounded p-1 hover:bg-white/10"><ArrowLeft className="h-4 w-4" /></Link>
          <h1 className="mr-auto text-lg font-bold">{pacote.cliente.nome}</h1>
          <Button size="sm" variant="ghost" className="text-white hover:bg-white/10" onClick={baixarModeloVendas}><Download className="mr-1 h-4 w-4" />Baixar modelo</Button>
          <Button size="sm" variant="ghost" className="text-white hover:bg-white/10" onClick={() => arq.current?.click()}><Upload className="mr-1 h-4 w-4" />Importar vendas</Button>
          <input ref={arq} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return;
            try { setPrevia(lerVendas(await f.arrayBuffer())); } catch { toast.error("Não foi possível ler a planilha."); } }} />
          <Button size="sm" variant="ghost" className="text-white hover:bg-white/10" onClick={() => setParams(true)}><Settings className="mr-1 h-4 w-4" />Parâmetros</Button>
          <Button size="sm" className="bg-amber-400 text-slate-900 hover:bg-amber-300" disabled={!base.meses.length} onClick={() => { setComp(periodo === "total" ? `${rotuloMesLongo(base.meses[0]!)} a ${rotuloMesLongo(base.meses.at(-1)!)}` : rotuloMesLongo(periodo)); setPpt(true); }}><Presentation className="mr-1 h-4 w-4" />Apresentação</Button>
        </div>
        {base.meses.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 text-xs">
            {base.meses.map((m) => <button key={m} type="button" onClick={() => setPeriodo(m)} className="rounded px-2 py-1" style={periodo === m ? { background: OURO, color: "#111", fontWeight: 600 } : { background: NAVY2 }}>{rotuloMes(m)}</button>)}
            <button type="button" onClick={() => setPeriodo("total")} className="rounded px-2 py-1" style={periodo === "total" ? { background: OURO, color: "#111", fontWeight: 600 } : { background: NAVY2 }}>Período Total</button>
            {multi && (
              <div className="ml-auto flex gap-1">
                {[{ id: null as string | null, nome: "Consolidado" }, ...base.empresas].map((e) => <button key={e.id ?? "c"} type="button" onClick={() => setEmpresa(e.id)} className="rounded px-2 py-1" style={empresa === e.id ? { background: OURO, color: "#111", fontWeight: 600 } : { background: NAVY2 }}>{e.nome}</button>)}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="p-4">
        {!base.vendas.length ? (
          <Vazio>Nenhuma venda importada. Clique em <strong>Baixar modelo</strong>, preencha no Excel e use <strong>Importar vendas</strong>.</Vazio>
        ) : (
          <Tabs defaultValue="dre">
            <TabsList className="mb-3 flex-wrap">
              <TabsTrigger value="dre">DRE Gerencial</TabsTrigger>
              {multi && <TabsTrigger value="detalhado">DRE Detalhado</TabsTrigger>}
              <TabsTrigger value="gerencial">Análise Gerencial</TabsTrigger>
              <TabsTrigger value="produto">Análise por Produto</TabsTrigger>
              <TabsTrigger value="pvm">Preço, Volume e Mix</TabsTrigger>
              <TabsTrigger value="sim">Simuladores</TabsTrigger>
            </TabsList>
            <TabsContent value="dre"><DreGerencial base={base} meses={meses} empresaId={empAtiva} /></TabsContent>
            {multi && <TabsContent value="detalhado"><DreDetalhado base={base} meses={meses} /></TabsContent>}
            <TabsContent value="gerencial"><AnaliseGerencial base={base} meses={meses} empresaId={empAtiva} /></TabsContent>
            <TabsContent value="produto"><Produtos key={empAtiva ?? "c"} base={base} meses={meses} empresaInicial={empAtiva} /></TabsContent>
            <TabsContent value="pvm"><PvmMini base={base} meses={meses} /></TabsContent>
            <TabsContent value="sim"><Simuladores base={base} meses={meses} empresaId={empAtiva} /></TabsContent>
          </Tabs>
        )}
      </div>

      <ParametrosDialog key={`${params}-${base.meses.at(-1) ?? ""}`} open={params} onOpenChange={setParams} pacote={pacote} meses={base.meses} />

      <Dialog open={!!previa} onOpenChange={(v) => !v && setPrevia(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Conferir importação</DialogTitle><DialogDescription>Aba lida: {previa?.aba}</DialogDescription></DialogHeader>
          {previa && (
            <div className="space-y-1 text-sm">
              <p><strong>{previa.linhas.length}</strong> linhas de venda · lojas: {previa.empresas.join(", ") || "—"}</p>
              <p>Meses no arquivo: {previa.meses.map(rotuloMes).join(", ") || "—"}</p>
              <p className="text-xs text-slate-500">Só esses meses serão substituídos; os demais permanecem.</p>
              {previa.semCusto > 0 && <p className="text-amber-700">{previa.semCusto} linha(s) sem custo serão marcadas como "Custo não cadastrado".</p>}
              {previa.ignoradas > 0 && <p className="text-amber-700">{previa.ignoradas} linha(s) ignoradas por falta de data ou receita.</p>}
              {previa.avisos.map((a) => <p key={a} className="text-red-700">{a}</p>)}
            </div>
          )}
          <DialogFooter><Button disabled={!previa?.linhas.length || api.importarVendas.isPending} onClick={() => previa && api.importarVendas.mutate({ linhas: previa.linhas, meses: previa.meses, empresas: base.empresas }, {
            onSuccess: () => { toast.success("Vendas importadas."); setPrevia(null); }, onError: (e) => toast.error(e.message) })}>{api.importarVendas.isPending ? "Importando…" : "Importar"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={ppt} onOpenChange={setPpt}>
        <DialogContent>
          <DialogHeader><DialogTitle>Exportar apresentação (PowerPoint)</DialogTitle><DialogDescription>Usa o período selecionado na barra superior: {periodo === "total" ? "Período Total" : rotuloMes(periodo)}.</DialogDescription></DialogHeader>
          <div><Label htmlFor="ppt-comp">Texto da competência</Label><Input id="ppt-comp" value={comp} onChange={(e) => setComp(e.target.value)} placeholder="Setembro 2026" /></div>
          <DialogFooter><Button disabled={gerando || !comp.trim()} onClick={async () => {
            setGerando(true);
            try { const { gerarPptx } = await import("@/lib/mini/pptx"); await gerarPptx({ cliente: pacote.cliente.nome, competencia: comp.trim(), meses, vendas: base.vendas, despesas: base.despesas, ctx: base.ctx, empresas: base.empresas }); setPpt(false); }
            catch (e) { toast.error(e instanceof Error ? e.message : "Falha ao gerar a apresentação."); } finally { setGerando(false); }
          }}>{gerando ? "Gerando…" : "Gerar .pptx"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
