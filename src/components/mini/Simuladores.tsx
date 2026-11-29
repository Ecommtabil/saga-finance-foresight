import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { pontoEquilibrio, resultado } from "@/lib/mini/engine";
import { brl, pct } from "@/lib/mini/format";
import type { Base } from "./useAnalise";
import { NAVY, Painel } from "./ui";

function S({ rot, val, min, max, step, on, fmt }: { rot: string; val: number; min: number; max: number; step: number; on: (v: number) => void; fmt: string }) {
  return (
    <div><div className="mb-1 flex justify-between text-xs"><span className="font-medium">{rot}</span><span className="tabular-nums">{fmt}</span></div><Slider aria-label={rot} value={[val]} min={min} max={max} step={step} onValueChange={(v) => on(v[0]!)} /></div>
  );
}

export function Simuladores({ base, meses, empresaId }: { base: Base; meses: string[]; empresaId: string | null }) {
  const r = useMemo(() => resultado(base.vendas, base.despesas, base.ctx, empresaId, meses), [base, meses, empresaId]);
  const f = r.faturamento || 1;
  const inicial = { fat: 0, custo: (r.custo / f) * 100, dv: (r.despesasVariaveis / f) * 100, fixasModo: "R$" as "R$" | "%", fixas: r.despesasFixas, fixasPct: 0, simples: (r.simples / f) * 100 };
  const [s, setS] = useState(inicial);
  const [chave, setChave] = useState("");
  const k = `${meses.join()}|${empresaId}`;
  if (k !== chave) { setChave(k); setS(inicial); }

  const fat = r.faturamento * (1 + s.fat / 100);
  const simples = fat * s.simples / 100, custo = fat * s.custo / 100, dv = fat * s.dv / 100;
  const fixas = s.fixasModo === "R$" ? s.fixas : r.despesasFixas * (1 + s.fixasPct / 100);
  const lb = fat - simples - custo, mc = lb - dv, ll = mc - fixas;
  const pe = pontoEquilibrio(fixas, mc, fat, r.unidades * (1 + s.fat / 100)).pe;
  const linhas: Array<[string, number, number | null]> = [
    ["Faturamento", r.faturamento, fat], ["(−) Simples", r.simples, simples], ["(=) Receita Líquida", r.receitaLiquida, fat - simples], ["(−) Custos", r.custo, custo],
    ["(=) Lucro Bruto", r.lucroBruto, lb], ["(−) Despesas Variáveis", r.despesasVariaveis, dv], ["(=) Margem de Contribuição", r.margemContribuicao, mc],
    ["(−) Despesas Fixas", r.despesasFixas, fixas], ["(=) Lucro Líquido", r.lucroLiquido, ll], ["Ponto de Equilíbrio", r.pontoEquilibrio ?? Number.NaN, pe],
  ];
  return (
    <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
      <Painel titulo="Premissas">
        <div className="space-y-5">
          <S rot="Faturamento" val={s.fat} min={-50} max={100} step={1} on={(v) => setS({ ...s, fat: v })} fmt={`${s.fat > 0 ? "+" : ""}${s.fat}%`} />
          <S rot="Custo (% do faturamento)" val={s.custo} min={0} max={100} step={0.5} on={(v) => setS({ ...s, custo: v })} fmt={pct(s.custo)} />
          <S rot="Despesas variáveis (% do faturamento)" val={s.dv} min={0} max={60} step={0.5} on={(v) => setS({ ...s, dv: v })} fmt={pct(s.dv)} />
          <div>
            <div className="mb-1 flex gap-1 text-xs">{(["R$", "%"] as const).map((m) => <button key={m} type="button" onClick={() => setS({ ...s, fixasModo: m })} className={`rounded border px-2 ${s.fixasModo === m ? "bg-amber-400 font-semibold" : ""}`}>{m}</button>)}</div>
            {s.fixasModo === "R$"
              ? <S rot="Despesas fixas (R$)" val={s.fixas} min={0} max={Math.max(1000, r.despesasFixas * 3)} step={100} on={(v) => setS({ ...s, fixas: v })} fmt={brl(s.fixas)} />
              : <S rot="Despesas fixas (variação %)" val={s.fixasPct} min={-50} max={100} step={1} on={(v) => setS({ ...s, fixasPct: v })} fmt={`${s.fixasPct > 0 ? "+" : ""}${s.fixasPct}%`} />}
          </div>
          <S rot="Alíquota do Simples" val={s.simples} min={0} max={33} step={0.1} on={(v) => setS({ ...s, simples: v })} fmt={pct(s.simples)} />
          <Button variant="outline" className="w-full" onClick={() => setS(inicial)}>Restaurar premissas base</Button>
        </div>
      </Painel>
      <Painel titulo="DRE Base × Simulado">
        <table className="w-full text-sm tabular-nums">
          <thead><tr className="text-white" style={{ background: NAVY }}>{["Conta", "Base", "Simulado", "Δ R$", "Δ %"].map((h, i) => <th key={h} className={`px-2 py-1.5 ${i ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
          <tbody>{linhas.map(([n, b, x]) => { const d = x === null || !Number.isFinite(b) ? null : x - b; const forte = n.startsWith("(=)");
            return <tr key={n} className={`border-b ${forte ? "bg-slate-50 font-semibold" : ""} ${n.includes("Lucro Líquido") ? "bg-amber-50" : ""}`}>
              <td className="px-2 py-1">{n}</td><td className="px-2 py-1 text-right">{brl(b)}</td><td className="px-2 py-1 text-right">{brl(x)}</td>
              <td className={`px-2 py-1 text-right ${d === null ? "" : d < 0 ? "text-red-700" : d > 0 ? "text-green-700" : ""}`}>{brl(d)}</td>
              <td className="px-2 py-1 text-right">{d !== null && b ? pct((d / Math.abs(b)) * 100) : "N/D"}</td></tr>; })}</tbody>
        </table>
      </Painel>
    </div>
  );
}
