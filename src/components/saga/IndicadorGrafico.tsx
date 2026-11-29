import { useState } from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fmtNum, fmtPctTable } from "@/lib/saga/formatters";

export interface SerieIndicador {
  name: string;
  data: number[];
  significado: (valor: number) => string;
}

/** One metric per chart: never overlay unlike ratios or hide values behind hover. */
export function IndicadorGrafico({ titulo, anos, series, anoIdx, unidade = "x", semBaseInicial = false }: {
  titulo: string;
  anos: number[];
  series: SerieIndicador[];
  anoIdx: number;
  unidade?: "%" | "x" | "dias";
  semBaseInicial?: boolean;
}) {
  const [selecionada, setSelecionada] = useState(series[0]?.name ?? "");
  const serie = series.find((s) => s.name === selecionada) ?? series[0];
  if (!serie) return null;
  const formato = (v: number) => unidade === "%" ? fmtPctTable(v, 1) : `${fmtNum(v, unidade === "dias" ? 0 : 2)} ${unidade}`;
  const valor = serie.data[anoIdx];
  const anterior = anoIdx > 0 ? serie.data[anoIdx - 1] : undefined;
  const disponivel = valor !== undefined && Number.isFinite(valor) && !(semBaseInicial && anoIdx === 0);
  const delta = disponivel && anterior !== undefined && Number.isFinite(anterior) && !(semBaseInicial && anoIdx === 1) ? valor - anterior : undefined;
  const Movimento = delta === undefined || delta === 0 ? Minus : delta > 0 ? ArrowUpRight : ArrowDownRight;
  const chartData = anos.map((ano, i) => ({ ano: String(ano), valor: semBaseInicial && i === 0 ? null : serie.data[i], selecionado: i === anoIdx }));
  return (
    <Card className="min-w-0 rounded-lg shadow-none">
      <CardHeader className="gap-3 pb-3">
        <CardTitle className="text-base">{titulo}</CardTitle>
        <Select value={serie.name} onValueChange={setSelecionada}>
          <SelectTrigger aria-label={`Indicador de ${titulo}`} className="w-full text-left"><SelectValue /></SelectTrigger>
          <SelectContent>{series.map((s) => <SelectItem key={s.name} value={s.name}>{s.name}</SelectItem>)}</SelectContent>
        </Select>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs text-muted-foreground">{anos[anoIdx]}</p>
            <p className="text-3xl font-semibold tabular-nums">{disponivel ? formato(valor) : "—"}</p>
          </div>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Movimento className="h-4 w-4 shrink-0" />
            <span className="tabular-nums">{delta === undefined ? "Sem comparação anterior" : `${delta > 0 ? "+" : delta < 0 ? "−" : ""}${fmtNum(Math.abs(delta) * (unidade === "%" ? 100 : 1), unidade === "dias" ? 0 : 1)} ${unidade === "%" ? "p.p." : unidade} vs. ${anos[anoIdx - 1]}`}</span>
          </div>
        </div>
        <p className="mt-3 min-h-16 text-sm leading-relaxed text-muted-foreground">{disponivel ? serie.significado(valor) : "Sem período anterior para calcular esta variação."}</p>
        <div className="mt-3 h-52 w-full" role="img" aria-label={`${serie.name}: evolução por ano; ${anos[anoIdx]}: ${disponivel ? formato(valor) : "sem base anterior"}`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 28, right: 18, left: 18, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
              <XAxis dataKey="ano" axisLine={false} tickLine={false} tickMargin={10} fontSize={12} stroke="var(--muted-foreground)" />
              <YAxis hide domain={[(min: number) => Math.min(0, min), (max: number) => Math.max(0, max)]} padding={{ top: 18, bottom: 18 }} />
              <ReferenceLine y={0} stroke="var(--border)" />
              <Tooltip cursor={{ fill: "var(--muted)" }} content={({ active, payload, label }) => {
                const v = payload?.[0]?.value;
                if (!active || typeof v !== "number") return null;
                return <div className="max-w-64 rounded-md border bg-popover p-3 text-xs text-popover-foreground shadow-md"><p className="font-medium">{serie.name} · {label}</p><p className="mt-1 tabular-nums">{formato(v)}</p></div>;
              }} />
              <Bar dataKey="valor" name={serie.name} maxBarSize={42} radius={[4, 4, 0, 0]} isAnimationActive={false}>
                {chartData.map((d) => <Cell key={d.ano} fill={typeof d.valor === "number" && d.valor < 0 ? "var(--destructive)" : d.selecionado ? "var(--chart-1)" : "var(--chart-2)"} />)}
                <LabelList dataKey="valor" position="top" fill="var(--foreground)" fontSize={11} formatter={(v: unknown) => typeof v === "number" && Number.isFinite(v) ? formato(v) : "—"} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{serie.name} · {unidade === "%" ? "percentual" : unidade === "dias" ? "dias" : "vezes"}</p>
      </CardContent>
    </Card>
  );
}

export const porCemReais = (destino: string) => (valor: number) => `Para cada R$ 100 de receita líquida, R$ ${fmtNum(valor * 100, 2)} ${destino}.`;