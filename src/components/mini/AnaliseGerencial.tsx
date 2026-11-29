import { useMemo, useState } from "react";
import { Area, Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ahAcumulada, resultado, type Resultado } from "@/lib/mini/engine";
import { pct, pp, rotuloMes } from "@/lib/mini/format";
import type { Base } from "./useAnalise";
import { NAVY, NAVY2, OURO, Painel, corMkt } from "./ui";

const METRICAS: Array<{ id: string; nome: string; f: (r: Resultado) => number }> = [
  { id: "fat", nome: "Faturamento", f: (r) => r.faturamento },
  { id: "custo", nome: "Custos", f: (r) => r.custo },
  { id: "dv", nome: "Despesas Variáveis", f: (r) => r.despesasVariaveis },
  { id: "df", nome: "Despesas Fixas", f: (r) => r.despesasFixas },
  { id: "lb", nome: "Lucro Bruto", f: (r) => r.lucroBruto },
  { id: "mc", nome: "Margem de Contribuição", f: (r) => r.margemContribuicao },
  { id: "ll", nome: "Lucro Líquido", f: (r) => r.lucroLiquido },
  { id: "un", nome: "Unidades", f: (r) => r.unidades },
];

export function AnaliseGerencial({ base, meses, empresaId }: { base: Base; meses: string[]; empresaId: string | null }) {
  const [a, setA] = useState("fat"), [b, setB] = useState("custo");
  const porMes = useMemo(() => meses.map((m) => resultado(base.vendas, base.despesas, base.ctx, empresaId, [m])), [base, meses, empresaId]);
  const mA = METRICAS.find((x) => x.id === a)!, mB = METRICAS.find((x) => x.id === b)!;
  const ahA = ahAcumulada(porMes.map(mA.f)), ahB = ahAcumulada(porMes.map(mB.f));
  const tesoura = meses.map((m, i) => ({ mes: rotuloMes(m), A: ahA[i]!, B: ahB[i]!, faixa: [Math.min(ahA[i]!, ahB[i]!), Math.max(ahA[i]!, ahB[i]!)] }));
  const dif = meses.length ? ahA[meses.length - 1]! - ahB[meses.length - 1]! : 0;

  const mkts = useMemo(() => [...new Set(base.vendas.filter((v) => empresaId === null || v.empresa_id === empresaId).map((v) => v.marketplace))].sort(), [base, empresaId]);
  const part = meses.map((m) => {
    const row: Record<string, number | string> = { mes: rotuloMes(m) };
    for (const k of mkts) row[k] = base.vendas.filter((v) => v.mes === m && v.marketplace === k && (empresaId === null || v.empresa_id === empresaId)).reduce((s, v) => s + v.receita, 0);
    return row;
  });
  const margem = (v: number, r: Resultado) => (r.faturamento ? (v / r.faturamento) * 100 : null);
  const linhasAv: Array<[string, (r: Resultado) => number]> = [["Simples", (r) => r.simples], ["Custos", (r) => r.custo], ["Despesas Variáveis", (r) => r.despesasVariaveis], ["Despesas Fixas", (r) => r.despesasFixas], ["Lucro Líquido", (r) => r.lucroLiquido]];
  const Cab = () => <thead><tr className="text-white" style={{ background: NAVY }}><th className="px-2 py-1 text-left">Indicador</th>{meses.map((m) => <th key={m} className="px-2 py-1 text-right">{rotuloMes(m)}</th>)}</tr></thead>;

  return (
    <div className="space-y-4">
      <Painel titulo="Gráfico Tesoura (AH% acumulada desde o primeiro mês)" acoes={
        <div className="flex gap-2">
          {[[a, setA], [b, setB]].map(([val, set], i) => (
            <Select key={i} value={val as string} onValueChange={set as (v: string) => void}>
              <SelectTrigger className="h-7 w-48 bg-white text-xs text-slate-900"><SelectValue /></SelectTrigger>
              <SelectContent>{METRICAS.map((m) => <SelectItem key={m.id} value={m.id}>{i === 0 ? "A: " : "B: "}{m.nome}</SelectItem>)}</SelectContent>
            </Select>
          ))}
        </div>}>
        {meses.length < 2 ? <p className="text-sm text-amber-700">Selecione pelo menos 2 meses para ver a tesoura.</p> : (
          <>
            <div className="h-72"><ResponsiveContainer><ComposedChart data={tesoura}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="mes" fontSize={11} /><YAxis fontSize={11} tickFormatter={(v) => `${v.toFixed(0)}%`} />
              <Tooltip formatter={(v: unknown) => (Array.isArray(v) ? null : pct(Number(v)))} />
              <Area dataKey="faixa" fill={OURO} fillOpacity={0.18} stroke="none" legendType="none" isAnimationActive={false} />
              <Line dataKey="A" name={mA.nome} stroke={NAVY} strokeWidth={2} />
              <Line dataKey="B" name={mB.nome} stroke="#dc2626" strokeWidth={2} /><Legend />
            </ComposedChart></ResponsiveContainer></div>
            <p className="mt-2 text-sm">Diferença no último mês: <strong className={dif >= 0 ? "text-green-700" : "text-red-700"}>{pp(dif)}</strong> ({mA.nome} vs {mB.nome}).</p>
          </>
        )}
      </Painel>
      <Painel titulo="Participação por marketplace no faturamento">
        <div className="h-64"><ResponsiveContainer><BarChart data={part} stackOffset="expand">
          <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="mes" fontSize={11} /><YAxis fontSize={11} tickFormatter={(v) => `${(v * 100).toFixed(0)}%`} />
          <Tooltip formatter={(v: unknown, n: unknown, it: { payload?: Record<string, number> }) => { const tot = mkts.reduce((s, k) => s + Number(it.payload?.[k] ?? 0), 0); return [tot ? pct((Number(v) / tot) * 100) : "N/D", String(n)]; }} />
          <Legend />{mkts.map((k, i) => <Bar key={k} dataKey={k} stackId="a" fill={corMkt(k, i)} />)}
        </BarChart></ResponsiveContainer></div>
      </Painel>
      <div className="grid gap-4 xl:grid-cols-3">
        <Painel titulo="Margens"><div className="overflow-x-auto"><table className="w-full text-xs tabular-nums"><Cab /><tbody>
          {([["Margem Bruta", (r: Resultado) => r.lucroBruto], ["Margem de Contribuição", (r: Resultado) => r.margemContribuicao], ["Margem Líquida", (r: Resultado) => r.lucroLiquido]] as const).map(([n, f]) => (
            <tr key={n} className="border-b"><td className="px-2 py-1">{n}</td>{porMes.map((r, i) => <td key={i} className="px-2 py-1 text-right">{pct(margem(f(r), r))}</td>)}</tr>))}
        </tbody></table></div></Painel>
        <Painel titulo="Análise Vertical (% do faturamento)"><div className="overflow-x-auto"><table className="w-full text-xs tabular-nums"><Cab /><tbody>
          {linhasAv.map(([n, f]) => <tr key={n} className="border-b"><td className="px-2 py-1">{n}</td>{porMes.map((r, i) => <td key={i} className="px-2 py-1 text-right">{pct(margem(f(r), r))}</td>)}</tr>)}
        </tbody></table></div></Painel>
        <Painel titulo="Análise Horizontal (vs mês anterior)"><div className="overflow-x-auto"><table className="w-full text-xs tabular-nums"><Cab /><tbody>
          {[["Faturamento", (r: Resultado) => r.faturamento] as const, ...linhasAv].map(([n, f]) => (
            <tr key={n} className="border-b"><td className="px-2 py-1">{n}</td>{porMes.map((r, i) => { const ant = i ? f(porMes[i - 1]!) : 0; return <td key={i} className="px-2 py-1 text-right">{i && ant ? pct(((f(r) - ant) / Math.abs(ant)) * 100) : "N/D"}</td>; })}</tr>))}
        </tbody></table></div></Painel>
      </div>
      <span className="hidden" style={{ color: NAVY2 }} />
    </div>
  );
}
