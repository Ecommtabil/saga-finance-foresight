import { useMemo, useState } from "react";
import { resultado, type Resultado } from "@/lib/mini/engine";
import { linhasDre } from "@/lib/mini/dre";
import { brl, num, pct } from "@/lib/mini/format";
import type { Base } from "./useAnalise";
import { TabelaDre } from "./DreGerencial";
import { Kpi, OURO, Painel } from "./ui";

/** Canal: sem fixas e sem lucro líquido — "não atribuível por canal". */
const semFixas = (r: Resultado): Resultado => ({ ...r, fixasPorNome: new Map(), despesasFixas: Number.NaN, lucroLiquido: Number.NaN, pontoEquilibrio: null, pontoEquilibrioQtd: null });

export function DreDetalhado({ base, meses }: { base: Base; meses: string[] }) {
  const [loja, setLoja] = useState<string | null>(null);
  const dados = useMemo(() => {
    const set = new Set(meses);
    const vs = base.vendas.filter((v) => set.has(v.mes) && (loja === null || v.empresa_id === loja));
    const mkts = [...new Set(vs.map((v) => v.marketplace))].sort();
    const total = resultado(base.vendas, base.despesas, base.ctx, loja, meses);
    const cols = [...mkts.map((m) => semFixas(resultado(vs.filter((v) => v.marketplace === m), [], base.ctx, null, meses))), total];
    const porLoja = base.empresas.map((e) => ({ e, r: resultado(base.vendas, base.despesas, base.ctx, e.id, meses) }));
    return { mkts, total, cols, linhas: linhasDre(cols), porLoja };
  }, [base, meses, loja]);
  const t = dados.total;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1">
        {[{ id: null, nome: "Consolidado" }, ...base.empresas].map((e) => (
          <button key={e.id ?? "c"} type="button" onClick={() => setLoja(e.id)} className={`rounded-md border px-3 py-1 text-sm ${loja === e.id ? "font-semibold" : "bg-white"}`} style={loja === e.id ? { background: OURO } : undefined}>{e.nome}</button>
        ))}
      </div>
      {loja === null && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {dados.porLoja.map(({ e, r }) => <Kpi key={e.id} titulo={`Lucro Líquido · ${e.nome}`} valor={brl(r.lucroLiquido)} tom={r.lucroLiquido < 0 ? "neg" : "pos"} sub={`Margem ${r.faturamento ? pct((r.lucroLiquido / r.faturamento) * 100) : "N/D"}`} dica="MC da loja (alíquota da loja) − despesas fixas da própria loja. Despesas do grupo não entram." />)}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Kpi titulo="Faturamento" valor={brl(t.faturamento)} dica="Vendas não canceladas da visão." />
        <Kpi titulo="Margem de Contribuição" valor={brl(t.margemContribuicao)} sub={pct(t.mcPct)} dica="Lucro Bruto − Despesas Variáveis." />
        <Kpi titulo="Despesas Fixas" valor={brl(t.despesasFixas)} dica={loja ? "Só as despesas fixas cadastradas para esta loja." : "Todas as despesas: grupo + lojas."} />
        <Kpi titulo="Lucro Líquido" valor={brl(t.lucroLiquido)} tom={t.lucroLiquido < 0 ? "neg" : "pos"} dica="MC − Despesas Fixas." />
        <Kpi titulo="Ponto de Equilíbrio" valor={brl(t.pontoEquilibrio)} sub={t.pontoEquilibrioQtd === null ? "N/D vendas" : `${num(Math.ceil(t.pontoEquilibrioQtd))} vendas`} dica="Despesas Fixas ÷ (MC% ÷ 100)." />
      </div>
      <Painel titulo={`DRE por marketplace · ${loja ? base.nomeEmpresa(loja) : "Consolidado"}`}>
        <p className="mb-2 text-xs text-slate-500">Despesas fixas e lucro líquido não são atribuíveis por canal (N/D nas colunas de marketplace); aparecem só no total.</p>
        <TabelaDre linhas={dados.linhas} colunas={[...dados.mkts, "Total"]} faturamentos={dados.cols.map((c) => c.faturamento)} modo="AV" />
      </Painel>
    </div>
  );
}
