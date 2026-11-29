import { useMemo, useRef, useState } from "react";
import { Download, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMini, type Pacote } from "@/lib/mini/data";
import { baixarModeloDespesas, lerDespesas } from "@/lib/mini/import";
import { brl, rotuloMesLongo } from "@/lib/mini/format";

const hoje = () => new Date().toISOString().slice(0, 7);
const numBr = (s: string) => { const x = Number(s.replace(/\./g, "").replace(",", ".")); return Number.isFinite(x) ? x : null; };

export function ParametrosDialog({ open, onOpenChange, pacote, meses }: { open: boolean; onOpenChange: (v: boolean) => void; pacote: Pacote; meses: string[] }) {
  const api = useMini(pacote.cliente.id);
  const [mes, setMes] = useState(meses.at(-1) ?? hoje());
  const [escopo, setEscopo] = useState<string>("");
  const [novo, setNovo] = useState({ nome: "", valor: "" });
  const arq = useRef<HTMLInputElement>(null);
  const empId = escopo || null;
  const desp = useMemo(() => pacote.despesas.filter((d) => d.mes === mes && d.empresa_id === empId).sort((a, b) => a.nome.localeCompare(b.nome)), [pacote, mes, empId]);
  const aliq = (e: string | null) => pacote.parametros.find((p) => p.mes === mes && p.empresa_id === e)?.aliquota_simples_pct;
  const salvarAliq = (e: string | null, v: string) => {
    const pct = v.trim() === "" ? null : numBr(v);
    if (pct !== null && (pct < 0 || pct > 33)) return toast.error("Alíquota deve ficar entre 0% e 33%.");
    api.salvarAliquota.mutate({ empresa_id: e, mes, pct }, { onError: (x) => toast.error(x.message) });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader><DialogTitle>Parâmetros · {pacote.cliente.nome}</DialogTitle><DialogDescription>Alíquota do Simples e despesas fixas por competência.</DialogDescription></DialogHeader>
        <div className="flex flex-wrap items-end gap-3">
          <div><Label htmlFor="p-mes">Competência</Label><Input id="p-mes" type="month" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} className="w-44" /></div>
          <div><Label htmlFor="p-pad">Alíquota padrão do cliente (%)</Label>
            <Input id="p-pad" className="w-28" defaultValue={String(pacote.cliente.aliquota_simples_padrao).replace(".", ",")} onBlur={(e) => { const v = numBr(e.target.value); if (v !== null) api.atualizarCliente.mutate({ id: pacote.cliente.id, aliquota: v }); }} /></div>
        </div>

        <section className="rounded-lg border p-3">
          <h3 className="mb-2 text-sm font-semibold">Alíquota do Simples em {rotuloMesLongo(mes)}</h3>
          <p className="mb-2 text-xs text-slate-500">Ordem usada: alíquota da empresa no mês → geral do mês → padrão do cliente. Deixe vazio para herdar.</p>
          <div className="grid gap-2 sm:grid-cols-3">
            {[{ id: null as string | null, nome: "Geral do mês" }, ...pacote.empresas].map((e) => (
              <div key={`${mes}-${e.id ?? "g"}`}><Label className="text-xs">{e.nome} (%)</Label>
                <Input placeholder="herdar" defaultValue={aliq(e.id)?.toString().replace(".", ",") ?? ""} onBlur={(ev) => { if (ev.target.value !== (aliq(e.id)?.toString().replace(".", ",") ?? "")) salvarAliq(e.id, ev.target.value); }} /></div>
            ))}
          </div>
        </section>

        <section className="rounded-lg border p-3">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold">Despesas fixas</h3>
            <select aria-label="Escopo da despesa" className="h-8 rounded-md border px-2 text-xs" value={escopo} onChange={(e) => setEscopo(e.target.value)}>
              <option value="">Grupo (todas as lojas)</option>{pacote.empresas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
            </select>
            <div className="ml-auto flex gap-2">
              <Button size="sm" variant="ghost" onClick={baixarModeloDespesas}><Download className="mr-1 h-3.5 w-3.5" />Modelo</Button>
              <Button size="sm" variant="outline" onClick={() => arq.current?.click()}><Upload className="mr-1 h-3.5 w-3.5" />Importar planilha</Button>
              <input ref={arq} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={async (e) => {
                const f = e.target.files?.[0]; e.target.value = ""; if (!f) return;
                const itens = lerDespesas(await f.arrayBuffer());
                if (!itens.length) return toast.error("Nenhuma linha com colunas DESPESA e VALOR.");
                api.importarDespesas.mutate({ empresa_id: empId, mes, itens }, { onSuccess: () => toast.success(`${itens.length} despesas importadas em ${rotuloMesLongo(mes)}.`), onError: (x) => toast.error(x.message) });
              }} />
            </div>
          </div>
          <table className="w-full text-sm"><tbody>
            {desp.map((d) => (
              <tr key={d.id} className="border-b">
                <td className="py-1 pr-2"><Input className="h-8" defaultValue={d.nome} onBlur={(e) => e.target.value !== d.nome && api.salvarDespesa.mutate({ ...d, nome: e.target.value })} /></td>
                <td className="w-40 py-1 pr-2"><Input className="h-8 text-right tabular-nums" defaultValue={String(d.valor).replace(".", ",")} onBlur={(e) => { const v = numBr(e.target.value); if (v !== null && v !== Number(d.valor)) api.salvarDespesa.mutate({ ...d, valor: v }); }} /></td>
                <td className="w-28 py-1 text-right">
                  <Button size="sm" variant="ghost" onClick={() => api.salvarDespesa.mutate({ ...d, valor: 0 })}>Zerar</Button>
                  <Button size="icon" variant="ghost" aria-label={`Excluir ${d.nome}`} onClick={() => api.excluirDespesa.mutate(d.id)}><Trash2 className="h-4 w-4 text-red-600" /></Button>
                </td>
              </tr>
            ))}
            {!desp.length && <tr><td className="py-2 text-xs text-slate-500">Nenhuma despesa nesta competência.</td></tr>}
          </tbody></table>
          <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); const v = numBr(novo.valor); if (!novo.nome.trim() || v === null) return; api.salvarDespesa.mutate({ empresa_id: empId, mes, nome: novo.nome, valor: v }, { onSuccess: () => setNovo({ nome: "", valor: "" }) }); }}>
            <Input placeholder="Nome da despesa" value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} />
            <Input placeholder="Valor" className="w-36" value={novo.valor} onChange={(e) => setNovo({ ...novo, valor: e.target.value })} />
            <Button type="submit">Adicionar</Button>
          </form>
          <p className="mt-2 text-xs text-slate-500">Total da competência neste escopo: <strong>{brl(desp.reduce((s, d) => s + Number(d.valor), 0))}</strong>. Nomes são gravados em maiúsculas, sem acento.</p>
        </section>
      </DialogContent>
    </Dialog>
  );
}
