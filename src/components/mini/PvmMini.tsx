import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ponteLucro, pvm, resultado } from "@/lib/mini/engine";
import { brl, pct, pp, rotuloMes } from "@/lib/mini/format";
import type { Base } from "./useAnalise";
import { NAVY, Painel, VERDE, VERMELHO } from "./ui";

const sel = "h-8 rounded-md border bg-white px-2 text-xs";

function Cascata({ itens }: { itens: Array<{ nome: string; valor: number; total?: boolean }> }) {
  let acc = 0;
  const data = itens.map((i) => { if (i.total) { acc = i.valor; return { nome: i.nome, base: 0, v: i.valor, cor: NAVY, real: i.valor }; }
    const ini = acc; acc += i.valor; return { nome: i.nome, base: Math.min(ini, acc), v: Math.abs(i.valor), cor: i.valor >= 0 ? VERDE : VERMELHO, real: i.valor }; });
  return (
    <div className="h-64"><ResponsiveContainer><BarChart data={data}>
      <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="nome" fontSize={10} interval={0} /><YAxis fontSize={10} tickFormatter={(v) => (v / 1000).toFixed(0) + "k"} />
      <Tooltip formatter={(_v: unknown, _n: unknown, it: { payload?: { real: number } }) => [brl(it.payload?.real ?? 0), "Valor"]} />
      <Bar dataKey="base" stackId="a" fill="transparent" /><Bar dataKey="v" stackId="a">{data.map((d, i) => <Cell key={i} fill={d.cor} />)}</Bar>
    </BarChart></ResponsiveContainer></div>
  );
}

export function PvmMini({ base, meses }: { base: Base; meses: string[] }) {
  const todos = base.meses;
  const [m0, setM0] = useState(todos.at(-2) ?? todos[0] ?? ""), [m1, setM1] = useState(todos.at(-1) ?? "");
  const [emp, setEmp] = useState(""), [mkt, setMkt] = useState("");
  const mkts = useMemo(() => [...new Set(base.vendas.map((v) => v.marketplace))].sort(), [base]);
  const filtro = (m: string) => base.vendas.filter((v) => v.mes === m && (!emp || v.empresa_id === emp) && (!mkt || v.marketplace === mkt));
  const r = useMemo(() => pvm(filtro(m0), filtro(m1)), [base, m0, m1, emp, mkt]); // eslint-disable-line react-hooks/exhaustive-deps
  const res = (m: string) => resultado(filtro(m), mkt ? [] : base.despesas, base.ctx, emp || null, [m]);
  const rb = res(m0), ra = res(m1);
  const consolidado = !emp && !mkt;
  const ponte = ponteLucro(rb, ra, consolidado, !!mkt);
  const lucro = (x: typeof rb) => (mkt ? x.receitaLiquida - x.custo : consolidado ? x.lucroLiquido : x.margemContribuicao);
  const mg = (x: typeof rb) => (x.faturamento ? (lucro(x) / x.faturamento) * 100 : null);
  const semCusto = filtro(m0).concat(filtro(m1)).filter((v) => v.semCusto && !v.cancelada).length;
  const maior = ponte.itens.find((i) => i.item === ponte.maior)!;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-white px-3 py-2 text-xs">
        <label>Mês base <select className={sel} value={m0} onChange={(e) => setM0(e.target.value)}>{todos.map((m) => <option key={m} value={m}>{rotuloMes(m)}</option>)}</select></label>
        <label>Mês comparado <select className={sel} value={m1} onChange={(e) => setM1(e.target.value)}>{todos.map((m) => <option key={m} value={m}>{rotuloMes(m)}</option>)}</select></label>
        <select aria-label="Empresa" className={sel} value={emp} onChange={(e) => setEmp(e.target.value)}><option value="">Todas as empresas</option>{base.empresas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select>
        <select aria-label="Marketplace" className={sel} value={mkt} onChange={(e) => setMkt(e.target.value)}><option value="">Todos os marketplaces</option>{mkts.map((m) => <option key={m}>{m}</option>)}</select>
        {meses.length > 0 && <span className="ml-auto text-slate-500">Esta aba compara dois meses quaisquer, independentemente do período selecionado.</span>}
      </div>
      {semCusto > 0 && <p className="text-xs text-amber-700">Atenção: {semCusto} linha(s) sem custo cadastrado nesses meses; a margem pode estar superestimada.</p>}
      <Painel titulo={`Preço, Volume e Mix · ${rotuloMes(m0)} → ${rotuloMes(m1)}`}>
        <Cascata itens={[{ nome: `Receita ${rotuloMes(m0)}`, valor: r.r0, total: true }, { nome: "Volume", valor: r.volume }, { nome: "Preço", valor: r.preco }, { nome: "Mix", valor: r.mix }, { nome: "Novos SKUs", valor: r.novos }, { nome: "SKUs perdidos", valor: r.perdidos }, { nome: `Receita ${rotuloMes(m1)}`, valor: r.r1, total: true }]} />
        <div className="mt-3 max-h-80 overflow-auto"><table className="w-full text-xs tabular-nums">
          <thead className="sticky top-0 text-white" style={{ background: NAVY }}><tr>{["SKU", "Produto", "Tipo", "Qtd base", "Qtd atual", "Receita base", "Receita atual", "Volume", "Preço", "Mix"].map((h, i) => <th key={h} className={`px-2 py-1 ${i > 2 ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
          <tbody>{[...r.detalhe].sort((a, b) => Math.abs(b.r1 - b.r0) - Math.abs(a.r1 - a.r0)).map((d) => (
            <tr key={d.sku} className="border-b"><td className="px-2 py-1">{d.sku}</td><td className="max-w-64 truncate px-2 py-1">{d.nome}</td><td className="px-2 py-1">{d.tipo === "novo" ? "Novo" : d.tipo === "perdido" ? "Perdido" : "Comum"}</td>
              <td className="px-2 py-1 text-right">{d.q0}</td><td className="px-2 py-1 text-right">{d.q1}</td><td className="px-2 py-1 text-right">{brl(d.r0)}</td><td className="px-2 py-1 text-right">{brl(d.r1)}</td>
              <td className="px-2 py-1 text-right">{brl(d.volume)}</td><td className="px-2 py-1 text-right">{brl(d.preco)}</td><td className="px-2 py-1 text-right">{brl(d.mix)}</td></tr>))}</tbody>
        </table></div>
      </Painel>
      <Painel titulo="O que explica a margem de lucro?">
        <div className="grid gap-3 sm:grid-cols-3">
          {[["Faturamento", brl(rb.faturamento), brl(ra.faturamento)], [mkt ? "Contribuição após Simples" : "Lucro", brl(lucro(rb)), brl(lucro(ra))], ["Margem %", pct(mg(rb)), `${pct(mg(ra))} (${pp((mg(ra) ?? 0) - (mg(rb) ?? 0))})`]].map(([t, x, y]) => (
            <div key={t} className="rounded-lg border p-3 text-sm"><div className="text-xs font-semibold uppercase text-slate-500">{t}</div><div className="tabular-nums">{rotuloMes(m0)}: <strong>{x}</strong></div><div className="tabular-nums">{rotuloMes(m1)}: <strong>{y}</strong></div></div>))}
        </div>
        <p className="my-3 text-sm">O lucro variou <strong className={ponte.total >= 0 ? "text-green-700" : "text-red-700"}>{brl(ponte.total)}</strong>. O item que mais pesou foi <strong>{maior.item}</strong> ({brl(maior.valor)}){mkt ? "; com filtro de marketplace a análise para na contribuição após o Simples (despesas variáveis e fixas não entram)." : !consolidado ? "; despesas fixas só entram no consolidado." : "."}</p>
        <table className="w-full text-sm tabular-nums"><tbody>
          {ponte.itens.map((i) => { const top = i.item === ponte.maior; return (
            <tr key={i.item} className={`border-b ${top ? "bg-amber-50 font-bold" : ""}`}><td className="px-2 py-1">{top ? "★ " : ""}{i.item}</td><td className={`px-2 py-1 text-right ${i.valor < 0 ? "text-red-700" : i.valor > 0 ? "text-green-700" : ""}`}>{brl(i.valor)}</td></tr>); })}
          <tr className="font-semibold"><td className="px-2 py-1">Variação total</td><td className="px-2 py-1 text-right">{brl(ponte.total)}</td></tr>
        </tbody></table>
      </Painel>
    </div>
  );
}
