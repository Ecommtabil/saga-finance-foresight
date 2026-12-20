import { useEffect, useState, type ReactNode } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { Fatia } from "@/lib/precificacao/engine";
import { corFatia, pct1 } from "@/lib/precificacao/cores";
import { brl } from "@/lib/simples/formato";

const CAMPO_BASE = "rounded-md border border-via-border bg-via-input px-2 text-via-ink outline-hidden placeholder:text-via-muted/60 focus:border-via-gold focus:ring-2 focus:ring-via-gold/30";
export const CAMPO = `${CAMPO_BASE} h-8 text-xs`;
export const CAMPO_GRANDE = `${CAMPO_BASE} h-9 text-sm`;

const formatar = (v: number | null, casas: number) => (v === null || (v === 0 && casas === 2) ? "" : v.toLocaleString("pt-BR", { minimumFractionDigits: casas === 2 ? 2 : 0, maximumFractionDigits: 2 }));

/** Campo numérico pt-BR (vírgula decimal). `casas=2` para R$, `1` para %, `0` para quantidade. Vazio devolve null. */
export function CampoNum({ valor, onChange, rotulo, casas = 2, placeholder, className = "w-24", grande = false }: {
  valor: number | null; onChange: (v: number | null) => void; rotulo: string; casas?: 0 | 1 | 2; placeholder?: string; className?: string; grande?: boolean;
}) {
  const [texto, setTexto] = useState(formatar(valor, casas));
  const [foco, setFoco] = useState(false);
  useEffect(() => { if (!foco) setTexto(formatar(valor, casas)); }, [valor, foco, casas]);
  return (
    <input
      aria-label={rotulo} inputMode="decimal" value={texto} placeholder={placeholder ?? (casas === 2 ? "0,00" : "0")}
      onFocus={() => setFoco(true)} onBlur={() => setFoco(false)}
      onChange={(ev) => {
        const t = ev.target.value.replace(/[^\d,]/g, "").replace(/(,.*),/g, "$1");
        setTexto(t);
        onChange(t === "" ? null : Number(t.replace(",", ".")) || 0);
      }}
      className={`${grande ? CAMPO_GRANDE : CAMPO} text-right tabular-nums ${className}`}
    />
  );
}

export function Kpi({ titulo, valor, nota, tom = "neutro" }: { titulo: string; valor: string; nota?: string; tom?: "neutro" | "bom" | "ruim" }) {
  const cor = tom === "bom" ? "text-via-good" : tom === "ruim" ? "text-via-bad" : "text-via-ink";
  return (
    <div className="min-w-0 rounded-lg border border-via-border bg-via-surface p-3">
      <p className="text-[11px] font-medium uppercase tracking-wide text-via-muted">{titulo}</p>
      <p className={`mt-1 truncate text-lg font-bold tabular-nums ${cor}`}>{valor}</p>
      {nota && <p className="mt-0.5 text-[11px] text-via-muted">{nota}</p>}
    </div>
  );
}

export function Legenda({ fatias }: { fatias: Fatia[] }) {
  return (
    <ul className="min-w-0 space-y-1.5 text-xs">
      {fatias.map((f) => (
        <li key={f.chave} className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: corFatia(f.chave) }} />
          <span className="min-w-0 text-via-text">{f.rotulo}</span>
          <span className="tabular-nums text-via-muted">{brl(f.valor)}</span>
          <span className="w-12 text-right font-semibold tabular-nums text-via-ink">{pct1(f.pct)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Pizza (rosca) da composição, com legenda em valores e percentuais. */
export function Pizza({ fatias, titulo, centro, rotulo }: { fatias: Fatia[]; titulo: string; centro: string; rotulo: string }) {
  return (
    <figure className="grid items-center gap-4 sm:grid-cols-[200px_minmax(0,1fr)]" aria-label={rotulo}>
      <div className="relative mx-auto h-[200px] w-[200px]" data-pizza>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={fatias} dataKey="valor" nameKey="rotulo" innerRadius={58} outerRadius={96} paddingAngle={1} stroke="#fff" strokeWidth={1} isAnimationActive={false}>
              {fatias.map((f) => <Cell key={f.chave} fill={corFatia(f.chave)} />)}
            </Pie>
            <Tooltip formatter={(v: number, n: string) => [brl(v), n]} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] uppercase tracking-wide text-via-muted">{titulo}</span>
          <span className="text-sm font-bold tabular-nums text-via-ink">{centro}</span>
        </div>
      </div>
      <Legenda fatias={fatias} />
    </figure>
  );
}

export function Barras({ fatias }: { fatias: Fatia[] }) {
  return (
    <ul className="space-y-2.5">
      {fatias.map((f) => (
        <li key={f.chave}>
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="min-w-0 truncate text-via-text">{f.rotulo}</span>
            <span className="shrink-0 tabular-nums text-via-muted">{brl(f.valor)} · <b className="text-via-ink">{pct1(f.pct)}</b></span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-via-sub"><div className="h-2 rounded-full" style={{ width: `${Math.min(100, f.pct)}%`, background: corFatia(f.chave) }} /></div>
        </li>
      ))}
    </ul>
  );
}

export function Painel({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="min-w-0 rounded-xl border border-via-border bg-via-surface p-4">
      <h3 className="mb-3 text-sm font-semibold text-via-ink">{titulo}</h3>
      {children}
    </section>
  );
}

export function Alertas({ itens }: { itens: string[] }) {
  if (!itens.length) return null;
  return <ul className="space-y-1 rounded-lg border border-via-warn/30 bg-via-warn/10 px-3 py-2 text-xs text-via-warn" role="status">{itens.map((a) => <li key={a}>{a}</li>)}</ul>;
}
