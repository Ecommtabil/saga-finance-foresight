import { Fragment, useState } from "react";
import { AlertTriangle, ChevronDown, ChevronRight } from "lucide-react";
import { calcularPreco, impostosVendaEmpresa, type Produto } from "@/lib/precificacao/engine";
import { usePrecificacao } from "@/lib/precificacao/store";
import { brl } from "@/lib/simples/formato";
import { pct1, pct2 } from "@/lib/precificacao/cores";
import { Alertas, CAMPO_GRANDE, CampoNum, Kpi, Painel, Pizza } from "./ui";

const PCTS: Array<["comissaoPct" | "taxasPct" | "freteVendaPct" | "despesaFixaPct" | "margemPct", string]> = [
  ["comissaoPct", "Comissão"], ["taxasPct", "Taxas"], ["freteVendaPct", "Frete de venda"], ["despesaFixaPct", "Despesas fixas"], ["margemPct", "Margem desejada"],
];

export function PrecoTab() {
  const { empresa, produtos, atualizarProduto } = usePrecificacao();
  const [aberto, setAberto] = useState<string | null>(null);
  const res = produtos.map((p) => calcularPreco(p, empresa));
  const validos = res.filter((r) => r.precoEmUso !== null);
  const media = (f: (r: (typeof res)[number]) => number) => (validos.length ? validos.reduce((s, r) => s + f(r), 0) / validos.length : 0);
  const comAlerta = res.filter((r) => r.alertas.length).length;
  const padrao = impostosVendaEmpresa(empresa).total;
  const set = (id: string, p: Partial<Produto>) => atualizarProduto(id, p);
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi titulo="Preço médio" valor={brl(media((r) => r.precoEmUso ?? 0))} nota="De mercado, ou sugerido quando não informado" />
        <Kpi titulo="Margem real média" valor={pct1(media((r) => r.margemReal ?? 0))} tom={media((r) => r.margemReal ?? 0) < 0 ? "ruim" : "neutro"} />
        <Kpi titulo="Produtos com alerta" valor={String(comAlerta)} tom={comAlerta ? "ruim" : "bom"} />
      </div>
      <div className="overflow-x-auto rounded-xl border border-via-border bg-via-surface [container-type:inline-size]">
        <table className="via-table">
          <thead>
            <tr>
              <th scope="col">Produto</th><th scope="col">Custo</th><th scope="col">Impostos (%)</th>
              {PCTS.map(([, n]) => <th scope="col" key={n}>{n} (%)</th>)}
              <th scope="col">Preço sugerido</th><th scope="col">Preço de mercado (R$)</th><th scope="col">Margem real</th><th scope="col">Markup</th>
            </tr>
          </thead>
          <tbody>
            {produtos.map((p, i) => {
              const r = res[i];
              if (!r) return null;
              const exp = aberto === p.id;
              const nome = p.nome || "produto sem nome";
              return (
                <Fragment key={p.id}>
                  <tr>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <button type="button" aria-expanded={exp} aria-label={`${exp ? "Recolher" : "Ver"} dashboard de preço de ${nome}`} onClick={() => setAberto(exp ? null : p.id)}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-via-muted hover:bg-via-sub hover:text-via-ink">
                          {exp ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                        </button>
                        <span className="min-w-0 font-medium text-via-ink">{p.nome || "Sem nome"}</span>
                        {r.alertas.length > 0 && <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-via-warn" aria-label="Há alertas neste produto" />}
                      </div>
                      <input aria-label={`Estratégia de precificação de ${nome}`} value={p.estrategia} placeholder="Nome da estratégia" maxLength={120}
                        onChange={(ev) => set(p.id, { estrategia: ev.target.value })} className={`${CAMPO_GRANDE} mt-1 w-52 !text-left`} />
                    </td>
                    <td>{brl(r.custo)}</td>
                    <td><CampoNum rotulo={`Impostos sobre venda de ${nome}`} casas={1} valor={p.impostoVendaPct} placeholder={pct1(padrao)} onChange={(v) => set(p.id, { impostoVendaPct: v })} className="w-20" /></td>
                    {PCTS.map(([k, n]) => <td key={k}><CampoNum rotulo={`${n} de ${nome}`} casas={1} valor={p[k]} onChange={(v) => set(p.id, { [k]: v ?? 0 })} className="w-20" /></td>)}
                    <td className="font-bold text-via-ink">{r.precoSugerido === null ? "—" : brl(r.precoSugerido)}</td>
                    <td><CampoNum rotulo={`Preço de mercado de ${nome}`} valor={p.precoPraticado} placeholder="Sugerido" onChange={(v) => set(p.id, { precoPraticado: v })} /></td>
                    <td className={`font-semibold ${r.margemReal !== null && r.margemReal < 0 ? "text-via-bad" : "text-via-ink"}`}>{r.margemReal === null ? "—" : pct1(r.margemReal)}</td>
                    <td>{r.markup === null ? "—" : `${r.markup.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}x`}</td>
                  </tr>
                  {exp && (
                    <tr>
                      <td colSpan={12} className="via-expand">
                        <div className="sticky left-0 grid w-[100cqw] gap-4 p-4 lg:grid-cols-2">
                          <Painel titulo={`Composição do preço ${r.origem === "mercado" ? "de mercado" : "sugerido"}`}>
                            {r.precoEmUso !== null
                              ? <Pizza fatias={r.composicao} titulo="Preço" centro={brl(r.precoEmUso)} rotulo={`Composição do preço de ${nome}`} />
                              : <p className="text-xs text-via-muted">Sem preço para compor.</p>}
                          </Painel>
                          <Painel titulo="Indicadores do produto">
                            <div className="grid grid-cols-2 gap-2">
                              <Kpi titulo="Preço sugerido" valor={r.precoSugerido === null ? "—" : brl(r.precoSugerido)} nota={`Margem desejada de ${pct1(p.margemPct)}`} />
                              <Kpi titulo="Preço de mercado" valor={p.precoPraticado ? brl(p.precoPraticado) : "—"} nota={p.precoPraticado ? undefined : "Usando o sugerido"} />
                              <Kpi titulo="Lucro por unidade" valor={r.lucroUnitario === null ? "—" : brl(r.lucroUnitario)} tom={r.lucroUnitario !== null && r.lucroUnitario < 0 ? "ruim" : "bom"} />
                              <Kpi titulo="Margem real" valor={r.margemReal === null ? "—" : pct1(r.margemReal)} tom={r.margemReal !== null && r.margemReal < 0 ? "ruim" : "neutro"} />
                              <Kpi titulo="Margem de contribuição" valor={r.margemContribuicao === null ? "—" : brl(r.margemContribuicao)} nota="Antes das despesas fixas" />
                              <Kpi titulo="Markup" valor={r.markup === null ? "—" : `${r.markup.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}x`} nota="Preço ÷ custo" />
                            </div>
                            {r.impostosVenda.length > 0 && (
                              <div className="mt-3 rounded-lg border border-via-border p-3">
                                <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-via-muted">Impostos da venda por tributo</p>
                                <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-3">
                                  {r.impostosVenda.map((t) => (
                                    <li key={t.chave} className="flex justify-between gap-2"><span className="min-w-0 text-via-text">{t.rotulo}</span><span className="shrink-0 font-semibold tabular-nums text-via-ink">{pct2(t.pct)}</span></li>
                                  ))}
                                </ul>
                              </div>
                            )}
                            <div className="mt-3"><Alertas itens={r.alertas} /></div>
                          </Painel>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-via-muted">Dê um nome à estratégia de cada produto (ex.: Penetração de mercado, Premium ou Promoção). O nome identifica a abordagem; os percentuais de cada linha determinam o preço. Preço sugerido = custo ÷ (1 − impostos − despesas − margem desejada). Impostos em branco usam os tributos do regime informados no cadastro ({pct2(padrao)}).</p>
    </div>
  );
}
