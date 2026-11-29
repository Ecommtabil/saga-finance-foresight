import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus, Store, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useClientes, useMini, type Cliente } from "@/lib/mini/data";
import { NAVY } from "@/components/mini/ui";

export const Route = createFileRoute("/_authenticated/saga-mini/")({
  head: () => ({ meta: [{ title: "Saga Mini — DRE Gerencial de marketplaces" }, { name: "description", content: "DRE Gerencial de clientes que vendem em marketplaces." }] }),
  component: Clientes,
});

function Clientes() {
  const { data, isLoading, error } = useClientes();
  const api = useMini();
  const [novo, setNovo] = useState(false);
  const [nome, setNome] = useState(""), [aliq, setAliq] = useState("6");
  const [excluir, setExcluir] = useState<Cliente | null>(null), [confirma, setConfirma] = useState("");

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center gap-3 rounded-xl px-5 py-4 text-white" style={{ background: NAVY }}>
        <Store className="h-6 w-6" /><div><h1 className="text-xl font-bold">Saga Mini</h1><p className="text-xs text-slate-300">DRE Gerencial de clientes que vendem em marketplaces</p></div>
        <Button className="ml-auto bg-amber-400 text-slate-900 hover:bg-amber-300" onClick={() => setNovo(true)}><Plus className="mr-1 h-4 w-4" />Novo cliente</Button>
      </div>
      {isLoading && <p className="text-sm text-slate-500">Carregando clientes…</p>}
      {error && <p className="text-sm text-red-700">Não foi possível carregar os clientes.</p>}
      {data && !data.length && <div className="rounded-xl border border-dashed bg-white p-10 text-center text-sm text-slate-500">Nenhum cliente ainda. Clique em <strong>Novo cliente</strong> para começar.</div>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data?.map((c) => (
          <div key={c.id} className="flex flex-col rounded-xl border bg-white p-4 shadow-sm">
            <Link to="/saga-mini/$clienteId" params={{ clienteId: c.id }} className="text-lg font-semibold text-slate-900 hover:underline">{c.nome}</Link>
            <p className="text-xs text-slate-500">Alíquota padrão do Simples: {String(c.aliquota_simples_padrao).replace(".", ",")}%</p>
            <div className="mt-4 flex gap-2">
              <Button asChild size="sm" className="flex-1" style={{ background: NAVY }}><Link to="/saga-mini/$clienteId" params={{ clienteId: c.id }}>Abrir</Link></Button>
              <Button size="sm" variant="destructive" onClick={() => { setExcluir(c); setConfirma(""); }}><Trash2 className="mr-1 h-4 w-4" />Excluir</Button>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={novo} onOpenChange={setNovo}>
        <DialogContent>
          <DialogHeader><DialogTitle>Novo cliente</DialogTitle><DialogDescription>As lojas são criadas automaticamente a partir da planilha de vendas.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div><Label htmlFor="c-nome">Nome do cliente</Label><Input id="c-nome" value={nome} onChange={(e) => setNome(e.target.value)} /></div>
            <div><Label htmlFor="c-aliq">Alíquota padrão do Simples (%)</Label><Input id="c-aliq" value={aliq} onChange={(e) => setAliq(e.target.value)} /></div>
          </div>
          <DialogFooter><Button disabled={!nome.trim() || api.criarCliente.isPending} onClick={() => api.criarCliente.mutate({ nome: nome.trim(), aliquota: Number(aliq.replace(",", ".")) || 0 }, {
            onSuccess: () => { setNovo(false); setNome(""); toast.success("Cliente criado."); }, onError: (e) => toast.error(e.message) })}>Criar</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!excluir} onOpenChange={(v) => !v && setExcluir(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Excluir cliente</DialogTitle><DialogDescription>Isso apaga o cliente, as lojas, as vendas, as despesas e os parâmetros. Digite <strong>{excluir?.nome}</strong> para confirmar.</DialogDescription></DialogHeader>
          <Input aria-label="Nome do cliente para confirmar" value={confirma} onChange={(e) => setConfirma(e.target.value)} />
          <DialogFooter><Button variant="destructive" disabled={confirma !== excluir?.nome} onClick={() => excluir && api.excluirCliente.mutate(excluir.id, { onSuccess: () => { setExcluir(null); toast.success("Cliente excluído."); }, onError: (e) => toast.error(e.message) })}>Excluir definitivamente</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
