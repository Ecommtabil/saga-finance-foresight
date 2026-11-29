import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { porProduto } from "@/lib/mini/engine";
import { brl, num, pct } from "@/lib/mini/format";
import type { Base } from "./useAnalise";
import { NAVY, Painel } from "./ui";

const sel = "h-8 rounded-md border bg-white px-2 text-xs";
const situacao = (p: { semCusto: boolean; margemPct: number | null }) => (p.semCusto ? "Custo não cadastrado" : p.margemPct === null ? "N/D" : p.margemPct < 0 ? "Prejuízo" : p.margemPct < 10 ? "Margem baixa" : "Saudável");

export function Produtos({ base, meses, empresaInicial }: { base: Base; meses: string[]; empresaInicial: string | null }) {
  const [emp, setEmp] = useState<string>(empresaInicial ?? "");
  const [busca, setBusca] = useState(""), [forn, setForn] = useState(""), [mkt, setMkt] = useState(""), [sit, setSit] = useState(""), [ord, setOrd] = useState("receita"), [prod, setProd] = useState("");
  const todos = useMemo(() => { const s = new Set(meses); return porProduto(base.vendas.filter((v) => s.has(v.mes) && (!emp || v.empresa_id === emp)), base.ctx); }, [base, meses, emp]);
  const nomes = useMemo(() => [...new Set(todos.map((p) => p.nome))].sort(), [todos]);
  const lista = useMemo(() => {
    const q = busca.toLowerCase();
    const l = todos.filter((p) => (!q || `${p.sku} ${p.nome}`.toLowerCase().includes(q)) && (!forn || p.fornecedor === forn) && (!mkt || p.marketplace === mkt) && (!sit || situacao(p) === sit) && (!prod || p.nome === prod));
    const k: Record<string, (p: (typeof l)[number]) => number> = { receita: (p) => -p.receita, margem: (p) => p.margem, margemPct: (p) => p.margemPct ?? 1e9, unidades: (p) => -p.unidades };
    return l.sort((a, b) => k[ord]!(a) - k[ord]!(b));
  }, [todos, busca, forn, mkt, sit, ord, prod]);
  const idx = nomes.indexOf(prod);
  const maxAbs = Math.max(1, ...lista.map((p) => Math.abs(p.margemPct ?? 0)));
  return (
    <Painel titulo="Análise por Produto">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <select aria-label="Empresa" className={sel} value={emp} onChange={(e) => setEmp(e.target.value)}><option value="">Consolidado</option>{base.empresas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select>
        <Input className="h-8 w-48 text-xs" placeholder="Buscar SKU ou produto" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <div className="flex items-center gap-1">
          <Button size="icon" variant="outline" className="h-8 w-8" aria-label="Produto anterior" disabled={idx <= 0} onClick={() => setProd(nomes[idx - 1]!)}><ChevronLeft className="h-4 w-4" /></Button>
          <select aria-label="Produto" className={`${sel} max-w-56`} value={prod} onChange={(e) => setProd(e.target.value)}><option value="">Todos os produtos</option>{nomes.map((n) => <option key={n}>{n}</option>)}</select>
          <Button size="icon" variant="outline" className="h-8 w-8" aria-label="Próximo produto" disabled={idx >= nomes.length - 1} onClick={() => setProd(nomes[idx + 1]!)}><ChevronRight className="h-4 w-4" /></Button>
        </div>
        <select aria-label="Fornecedor" className={sel} value={forn} onChange={(e) => setForn(e.target.value)}><option value="">Fornecedor</option>{[...new Set(todos.map((p) => p.fornecedor).filter(Boolean))].sort().map((f) => <option key={f}>{f}</option>)}</select>
        <select aria-label="Marketplace" className={sel} value={mkt} onChange={(e) => setMkt(e.target.value)}><option value="">Marketplace</option>{[...new Set(todos.map((p) => p.marketplace))].sort().map((f) => <option key={f}>{f}</option>)}</select>
        <select aria-label="Situação" className={sel} value={sit} onChange={(e) => setSit(e.target.value)}><option value="">Situação</option>{["Saudável", "Margem baixa", "Prejuízo", "Custo não cadastrado"].map((f) => <option key={f}>{f}</option>)}</select>
        <select aria-label="Ordenação" className={sel} value={ord} onChange={(e) => setOrd(e.target.value)}><option value="receita">Maior receita</option><option value="margem">Menor margem R$</option><option value="margemPct">Menor margem %</option><option value="unidades">Mais unidades</option></select>
        <span className="ml-auto text-xs text-slate-500">{lista.length} de {todos.length} produtos</span>
      </div>
      <div className="max-h-[65vh] overflow-auto">
        <table className="w-full min-w-max text-xs tabular-nums">
          <thead className="sticky top-0 text-white" style={{ background: NAVY }}><tr>{["SKU", "Produto", "Fornecedor", "Marketplace", "Unidades", "Receita", "Custo", "Imposto Simples", "Desp. Variáveis", "Margem R$", "Margem %", "Situação"].map((h, i) => <th key={h} className={`px-2 py-1.5 ${i >= 4 && i <= 10 ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
          <tbody>{lista.map((p) => {
            const s = situacao(p);
            return (
              <tr key={p.chave} className="border-b hover:bg-slate-50">
                <td className="px-2 py-1 text-slate-500">{p.sku || "—"}</td><td className="max-w-72 truncate px-2 py-1" title={p.nome}>{p.nome}</td><td className="px-2 py-1">{p.fornecedor || "—"}</td><td className="px-2 py-1">{p.marketplace}</td>
                <td className="px-2 py-1 text-right">{num(p.unidades)}</td><td className="px-2 py-1 text-right">{brl(p.receita)}</td><td className="px-2 py-1 text-right">{p.semCusto && p.custo === 0 ? "N/D" : brl(p.custo)}</td>
                <td className="px-2 py-1 text-right">{brl(p.simples)}</td><td className="px-2 py-1 text-right">{brl(p.dv)}</td>
                <td className={`px-2 py-1 text-right ${p.margem < 0 ? "text-red-700" : "text-green-700"}`}>{brl(p.margem)}</td>
                <td className="px-2 py-1"><div className="flex items-center justify-end gap-2"><div className="h-2 w-16 rounded bg-slate-100"><div className={`h-2 rounded ${(p.margemPct ?? 0) < 0 ? "bg-red-500" : "bg-green-600"}`} style={{ width: `${(Math.abs(p.margemPct ?? 0) / maxAbs) * 100}%` }} /></div><span className="w-12 text-right">{pct(p.margemPct)}</span></div></td>
                <td className={`px-2 py-1 ${s === "Prejuízo" ? "text-red-700" : s === "Custo não cadastrado" ? "text-amber-700" : s === "Saudável" ? "text-green-700" : ""}`}>{s}</td>
              </tr>);
          })}</tbody>
        </table>
      </div>
    </Painel>
  );
}
