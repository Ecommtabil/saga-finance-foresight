import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { resultado } from "@/lib/mini/engine";
import { linhasDre, type LinhaDre } from "@/lib/mini/dre";
import { brl, num, pct, rotuloMes } from "@/lib/mini/format";
import type { Base } from "./useAnalise";
import { Kpi, NAVY, OURO, Painel } from "./ui";

export function TabelaDre({ linhas, colunas, faturamentos, modo }: { linhas: LinhaDre[]; colunas: string[]; faturamentos: number[]; modo: "AV" | "AH" }) {
  const [abertos, setAbertos] = useState<Set<string>>(new Set());
  const temFilhos = (id: string) => linhas.some((l) => l.pai === id);
  // linhas com zero em todos os períodos ficam ocultas (exceto sínteses)
  const visiveis = linhas.filter((l) => (l.nivel === 0 || abertos.has(l.pai!)) && (l.tipo !== "item" || l.valores.some((v) => v !== 0 && v !== null)));
  const totalIdx = colunas.length - 1;
  const rel = (l: LinhaDre, i: number) => {
    const v = l.valores[i];
    if (v === null || v === undefined) return null;
    if (modo === "AV" || i === totalIdx) return faturamentos[i] ? (v / faturamentos[i]!) * 100 : null;
    const ant = i > 0 ? l.valores[i - 1] : null;
    return ant ? ((v - ant) / Math.abs(ant)) * 100 : null;
  };
  return (
    <div>
      <div className="mb-2 flex gap-2">
        <Button size="sm" variant="outline" onClick={() => setAbertos(new Set(linhas.filter((l) => temFilhos(l.id)).map((l) => l.id)))}>Expandir tudo</Button>
        <Button size="sm" variant="outline" onClick={() => setAbertos(new Set())}>Recolher tudo</Button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-max text-xs tabular-nums">
          <thead><tr className="text-white" style={{ background: NAVY }}>
            <th className="sticky left-0 z-10 px-2 py-1.5 text-left" style={{ background: NAVY }}>Conta</th>
            {colunas.map((c, i) => <th key={c} colSpan={2} className={`px-2 py-1.5 text-right ${i === totalIdx ? "border-l border-white/30" : ""}`}>{c}<span className="ml-1 font-normal opacity-70">{i === totalIdx || modo === "AV" ? "AV%" : "AH%"}</span></th>)}
          </tr></thead>
          <tbody>
            {visiveis.map((l) => {
              const forte = l.tipo === "sintese" || l.tipo === "grupo";
              const bg = l.id === "ll" ? "bg-amber-50" : l.tipo === "sintese" ? "bg-slate-100" : l.tipo === "referencia" ? "bg-slate-50 italic" : "bg-white";
              return (
                <tr key={l.id} className={`border-b ${bg} ${forte ? "font-semibold" : ""}`}>
                  <td className={`sticky left-0 z-10 whitespace-nowrap px-2 py-1 ${bg}`} style={{ paddingLeft: l.nivel ? 24 : 8 }}>
                    {temFilhos(l.id) ? (
                      <button type="button" className="inline-flex items-center gap-1" onClick={() => setAbertos((s) => { const n = new Set(s); n.has(l.id) ? n.delete(l.id) : n.add(l.id); return n; })}>
                        {abertos.has(l.id) ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}{l.rotulo}
                      </button>
                    ) : l.rotulo}
                  </td>
                  {l.valores.map((v, i) => {
                    const r = l.tipo === "referencia" ? null : rel(l, i);
                    const neg = (l.tipo === "sintese" && (v ?? 0) < 0);
                    return [
                      <td key={`v${i}`} className={`px-2 py-1 text-right ${i === totalIdx ? "border-l" : ""} ${neg ? "text-red-700" : ""}`}>{brl(v)}</td>,
                      <td key={`p${i}`} className="px-2 py-1 text-right text-slate-500">{l.tipo === "referencia" ? "" : pct(r)}</td>,
                    ];
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function DreGerencial({ base, meses, empresaId }: { base: Base; meses: string[]; empresaId: string | null }) {
  const [modo, setModo] = useState<"AV" | "AH">("AV");
  const [mesKpi, setMesKpi] = useState<string | "periodo">("periodo");
  const dados = useMemo(() => {
    const porMes = meses.map((m) => resultado(base.vendas, base.despesas, base.ctx, empresaId, [m]));
    const total = resultado(base.vendas, base.despesas, base.ctx, empresaId, meses);
    const cols = [...porMes, total];
    const empresas = empresaId === null && base.empresas.length > 1
      ? base.empresas.map((e) => ({ nome: e.nome, valores: [...meses.map((m) => resultado(base.vendas, [], base.ctx, e.id, [m]).faturamento), resultado(base.vendas, [], base.ctx, e.id, meses).faturamento] }))
      : undefined;
    return { porMes, total, linhas: linhasDre(cols, empresas), cols };
  }, [base, meses, empresaId]);
  const k = mesKpi === "periodo" || !meses.includes(mesKpi) ? dados.total : dados.porMes[meses.indexOf(mesKpi)]!;
  const s = (f: (r: typeof k) => number) => dados.porMes.map(f);
  const mg = (v: number) => (k.faturamento ? pct((v / k.faturamento) * 100) : "N/D");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1 rounded-lg border bg-white px-3 py-2 text-xs">
        <span className="mr-2 font-semibold text-slate-600">KPIs do mês:</span>
        {(["periodo", ...meses] as const).map((m) => (
          <button key={m} type="button" onClick={() => setMesKpi(m)} className={`rounded px-2 py-1 ${mesKpi === m ? "font-semibold text-slate-900" : "text-slate-600 hover:bg-slate-100"}`} style={mesKpi === m ? { background: OURO } : undefined}>
            {m === "periodo" ? "Período selecionado" : rotuloMes(m)}
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
        <Kpi titulo="Faturamento" valor={brl(k.faturamento)} dica="Soma da receita por produto das vendas não canceladas." serie={s((r) => r.faturamento)} />
        <Kpi titulo="Receita Líquida" valor={brl(k.receitaLiquida)} sub={`Simples ${brl(k.simples)}`} dica="Faturamento − Simples Nacional (alíquota da empresa no mês)." serie={s((r) => r.receitaLiquida)} />
        <Kpi titulo="Lucro Bruto" valor={brl(k.lucroBruto)} sub={`Margem ${mg(k.lucroBruto)}`} dica="Receita Líquida − Custos dos produtos." serie={s((r) => r.lucroBruto)} />
        <Kpi titulo="Lucro Líquido" valor={brl(k.lucroLiquido)} sub={`Margem ${mg(k.lucroLiquido)}`} tom={k.lucroLiquido < 0 ? "neg" : "pos"} dica="Margem de Contribuição − Despesas Fixas." serie={s((r) => r.lucroLiquido)} />
        <Kpi titulo="Custos + Despesas" valor={brl(k.custo + k.despesasVariaveis + k.despesasFixas)} dica="Custos + Despesas Variáveis + Despesas Fixas." serie={s((r) => r.custo + r.despesasVariaveis + r.despesasFixas)} />
        <Kpi titulo="Ponto de Equilíbrio" valor={brl(k.pontoEquilibrio)} sub={k.pontoEquilibrioQtd === null ? "N/D vendas" : `${num(Math.ceil(k.pontoEquilibrioQtd))} vendas`} dica="Despesas Fixas ÷ (MC% ÷ 100). Em vendas: Despesas Fixas ÷ MC por unidade. N/D quando a MC é zero ou negativa." />
        <Kpi titulo="Quantidade de vendas" valor={num(k.unidades)} sub={`Ticket médio ${brl(k.ticketMedio)}`} dica="Unidades vendidas (canceladas contam zero). Ticket médio = Faturamento ÷ unidades." serie={s((r) => r.unidades)} />
      </div>
      <Painel titulo="DRE Gerencial" acoes={
        <div className="flex overflow-hidden rounded border border-white/40 text-xs">
          {(["AV", "AH"] as const).map((m) => <button key={m} type="button" onClick={() => setModo(m)} className="px-2 py-0.5" style={modo === m ? { background: OURO, color: "#111" } : undefined}>{m}%</button>)}
        </div>}>
        {dados.total.linhasSemCusto > 0 && <p className="mb-2 text-xs text-amber-700">{dados.total.linhasSemCusto} linha(s) de venda sem custo cadastrado no período (custo considerado zero).</p>}
        <TabelaDre linhas={dados.linhas} colunas={[...meses.map(rotuloMes), "Total Período"]} faturamentos={dados.cols.map((c) => c.faturamento)} modo={modo} />
      </Painel>
    </div>
  );
}
