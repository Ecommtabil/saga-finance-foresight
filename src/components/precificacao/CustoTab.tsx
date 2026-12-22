import { Fragment, useState } from "react";
import { ChevronDown, ChevronRight, Plus, Trash2 } from "lucide-react";
import { calcularCusto, type ItemCusto, type Produto } from "@/lib/precificacao/engine";
import { usePrecificacao } from "@/lib/precificacao/store";
import { brl } from "@/lib/simples/formato";
import { pct1 } from "@/lib/precificacao/cores";
import { Barras, CAMPO, CampoNum, Kpi, Legenda, Painel } from "./ui";

const TAXAS: Array<[keyof Produto & ("icmsCompraPct" | "pisCofinsCompraPct" | "ipiCompraPct"), string, ItemCusto]> = [
  ["icmsCompraPct", "ICMS compra", "icms"], ["pisCofinsCompraPct", "PIS/COFINS compra", "pisCofins"], ["ipiCompraPct", "IPI compra", "ipi"],
];
const MOEDAS: Array<[keyof Produto & ("freteCompra" | "embalagem" | "maoDeObra" | "outrosCustos"), string, ItemCusto]> = [
  ["freteCompra", "Frete de compra", "frete"], ["embalagem", "Embalagem", "embalagem"], ["maoDeObra", "Mão de obra", "maoDeObra"], ["outrosCustos", "Outros custos", "outros"],
];
const FORA = <span className="block text-[10px] font-normal normal-case tracking-normal opacity-80">fora do custo</span>;

export function CustoTab() {
  const { empresa, produtos, atualizarProduto, removerProduto, adicionarProduto } = usePrecificacao();
  const [aberto, setAberto] = useState<string | null>(null);
  const custos = produtos.map((p) => calcularCusto(p, empresa));
  const medio = custos.length ? custos.reduce((s, c) => s + c.custoUnitario, 0) / custos.length : 0;
  const fora = custos.reduce((s, c) => s + c.creditoExcluido + c.foraDoCusto, 0);
  const creditos = custos.reduce((s, c) => s + c.creditoExcluido, 0);
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi titulo="Produtos" valor={String(produtos.length)} />
        <Kpi titulo="Custo unitário médio" valor={brl(medio)} />
        <Kpi titulo="Fora do custo (soma unitária)" valor={brl(fora)} nota={fora > 0 ? `${brl(creditos)} em créditos de impostos` : "Todos os itens informados compõem o custo"} />
      </div>
      <div className="overflow-x-auto rounded-xl border border-via-border bg-via-surface [container-type:inline-size]">
        <table className="via-table">
          <thead>
            <tr>
              <th scope="col">Produto</th><th scope="col">Aquisição (R$)</th>
              {TAXAS.map(([, n, item]) => <th scope="col" key={n}>{n} (%){!empresa.compoeCusto[item] && FORA}</th>)}
              {MOEDAS.map(([, n, item]) => <th scope="col" key={n}>{n}{!empresa.compoeCusto[item] && FORA}</th>)}
              <th scope="col">Custo unitário</th><th scope="col"><span className="sr-only">Ações</span></th>
            </tr>
          </thead>
          <tbody>
            {produtos.map((p, i) => {
              const c = custos[i];
              if (!c) return null;
              const exp = aberto === p.id;
              const nome = p.nome || "produto sem nome";
              return (
                <Fragment key={p.id}>
                  <tr>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <button type="button" aria-expanded={exp} aria-label={`${exp ? "Recolher" : "Ver"} dashboard de custo de ${nome}`} onClick={() => setAberto(exp ? null : p.id)}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-via-muted hover:bg-via-sub hover:text-via-ink">
                          {exp ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                        </button>
                        <div className="min-w-0 flex-1 space-y-1">
                          <input aria-label="Nome do produto" value={p.nome} placeholder="Nome do produto" onChange={(ev) => atualizarProduto(p.id, { nome: ev.target.value })} className={`${CAMPO} block w-full min-w-0 text-left`} />
                          <input aria-label={`Estratégia de precificação de ${nome}`} value={p.estrategia} placeholder="Estratégia de precificação" maxLength={120}
                            onChange={(ev) => atualizarProduto(p.id, { estrategia: ev.target.value })} className={`${CAMPO} block w-full min-w-0 text-left`} />
                        </div>
                      </div>
                    </td>
                    <td><CampoNum rotulo={`Custo de aquisição de ${nome}`} valor={p.aquisicao} onChange={(v) => atualizarProduto(p.id, { aquisicao: v ?? 0 })} /></td>
                    {TAXAS.map(([k, n]) => <td key={k}><CampoNum rotulo={`${n} de ${nome}`} casas={1} valor={p[k]} onChange={(v) => atualizarProduto(p.id, { [k]: v ?? 0 })} className="w-20" /></td>)}
                    {MOEDAS.map(([k, n]) => <td key={k}><CampoNum rotulo={`${n} de ${nome}`} valor={p[k]} onChange={(v) => atualizarProduto(p.id, { [k]: v ?? 0 })} /></td>)}
                    <td className="font-bold text-via-ink">{brl(c.custoUnitario)}</td>
                    <td>
                      <button type="button" aria-label={`Excluir ${nome}`} onClick={() => removerProduto(p.id)} className="inline-flex h-7 w-7 items-center justify-center rounded-md text-via-muted hover:bg-via-bad/10 hover:text-via-bad"><Trash2 className="h-4 w-4" /></button>
                    </td>
                  </tr>
                  {exp && (
                    <tr>
                      <td colSpan={11} className="via-expand">
                        <div className="sticky left-0 grid w-[100cqw] gap-4 p-4 lg:grid-cols-2">
                          <Painel titulo="Cadastro do produto">
                            <div className="grid grid-cols-3 gap-2">
                              {([["codigo", "Código"], ["categoria", "Categoria"], ["unidade", "Unidade"]] as const).map(([k, n]) => (
                                <label key={k} className="min-w-0 text-[11px] font-medium text-via-muted">{n}
                                  <input value={p[k]} onChange={(ev) => atualizarProduto(p.id, { [k]: ev.target.value })} className={`${CAMPO} mt-1 block w-full`} />
                                </label>
                              ))}
                            </div>
                            <div className="mt-3 grid gap-2 sm:grid-cols-3">
                              <Kpi titulo="Compra + custos" valor={brl(c.custoBruto)} nota="Tudo o que foi informado" />
                              <Kpi titulo="Fora do custo" valor={brl(c.creditoExcluido + c.foraDoCusto)} nota={`${brl(c.creditoExcluido)} em créditos de impostos`} />
                              <Kpi titulo="Custo unitário" valor={brl(c.custoUnitario)} nota={c.custoBruto > 0 ? `${pct1((c.custoUnitario / c.custoBruto) * 100)} do valor bruto` : undefined} />
                            </div>
                          </Painel>
                          <Painel titulo="Composição do custo">
                            {c.componentes.length ? <Barras fatias={c.componentes} /> : <p className="text-xs text-via-muted">Informe os valores para ver a composição.</p>}
                            {c.excluidos.length > 0 && (
                              <div className="mt-4 border-t border-via-border pt-3">
                                <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-via-muted">Fora do custo (desmarcados no cadastro)</p>
                                <Legenda fatias={c.excluidos} />
                              </div>
                            )}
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
      <button type="button" onClick={() => setAberto(adicionarProduto())} className="inline-flex items-center gap-2 rounded-md border border-via-border bg-via-surface px-3 py-2 text-sm font-medium text-via-ink hover:bg-via-sub">
        <Plus className="h-4 w-4" />Adicionar produto
      </button>
    </div>
  );
}
