import type { ReactNode } from "react";
import { Info } from "lucide-react";
import { Line, LineChart, ResponsiveContainer } from "recharts";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

export const NAVY = "#0d1b3e", NAVY2 = "#1a2f5c", OURO = "#d4a017", VERDE = "#15803d", VERMELHO = "#b91c1c";
export const COR_MKT: Record<string, string> = { "Mercado Livre": "#f5c400", Shopee: "#ee4d2d", Amazon: "#232f3e", "TikTok Shop": "#25f4ee", Magalu: "#0086ff", Shein: "#111111", Outros: "#94a3b8" };
const EXTRAS = ["#7c3aed", "#0891b2", "#65a30d", "#db2777", "#ea580c", "#475569"];
export const corMkt = (m: string, i = 0) => COR_MKT[m] ?? EXTRAS[i % EXTRAS.length]!;
export const corValor = (v: number | null | undefined) => (v == null ? "" : v < 0 ? "text-red-700" : v > 0 ? "text-green-700" : "");

export function Dica({ texto }: { texto: string }) {
  return (
    <TooltipProvider delayDuration={100}><Tooltip><TooltipTrigger asChild>
      <button type="button" aria-label="Como é calculado" className="text-slate-400 hover:text-slate-600"><Info className="h-3.5 w-3.5" /></button>
    </TooltipTrigger><TooltipContent className="max-w-xs text-xs">{texto}</TooltipContent></Tooltip></TooltipProvider>
  );
}

export function Kpi({ titulo, valor, sub, dica, serie, tom }: { titulo: string; valor: string; sub?: ReactNode; dica: string; serie?: number[]; tom?: "pos" | "neg" }) {
  return (
    <div className="min-w-0 rounded-xl border bg-white p-3 shadow-sm">
      <div className="flex items-center justify-between gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><span className="truncate">{titulo}</span><Dica texto={dica} /></div>
      <div className={`mt-1 truncate text-lg font-bold tabular-nums ${tom === "neg" ? "text-red-700" : tom === "pos" ? "text-green-700" : "text-slate-900"}`}>{valor}</div>
      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0 truncate text-xs text-slate-500">{sub}</div>
        {serie && serie.length > 1 && (
          <div className="h-7 w-20 shrink-0"><ResponsiveContainer><LineChart data={serie.map((v, i) => ({ i, v }))}><Line type="monotone" dataKey="v" stroke={NAVY2} strokeWidth={1.5} dot={false} isAnimationActive={false} /></LineChart></ResponsiveContainer></div>
        )}
      </div>
    </div>
  );
}

export function Painel({ titulo, children, acoes }: { titulo: string; children: ReactNode; acoes?: ReactNode }) {
  return (
    <section className="rounded-xl border bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-xl px-4 py-2 text-sm font-semibold text-white" style={{ background: NAVY2 }}>{titulo}<div className="flex items-center gap-2">{acoes}</div></div>
      <div className="p-4">{children}</div>
    </section>
  );
}

export function Vazio({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed bg-white p-10 text-center text-sm text-slate-500">{children}</div>;
}
