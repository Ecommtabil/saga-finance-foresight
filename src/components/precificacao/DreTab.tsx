import { calcularDre, calcularPreco } from "@/lib/precificacao/engine";
import { usePrecificacao } from "@/lib/precificacao/store";
import { brl } from "@/lib/simples/formato";
import { pct1 } from "@/lib/precificacao/cores";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CampoNum, Kpi, Painel, Pizza } from "./ui";

/** Produto escolhido para a DRE (o salvo, ou o primeiro da lista). */
export function useProdutoDre() {
  const { empresa, produtos, operacao } = usePrecificacao();
  const produto = produtos.find((p) => p.id === operacao.produtoId) ?? produtos[0] ?? null;
  const resultado = produto ? calcularDre(produto, empresa, { quantidade: produto.quantidade, preco: operacao.preco, descontoPct: operacao.descontoPct }) : null;
  return { produto, resultado, operacao };
}

export function DreTab() {
  const { empresa, produtos, atualizarProduto, definirOperacao } = usePrecificacao();
  const { produto, resultado: r, operacao } = useProdutoDre();
  if (!produto) return null;
  const preco = calcularPreco(produto, empresa);
  return (
    <div className="space-y-4">
      <section className="grid gap-3 rounded-xl border border-via-border bg-via-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="min-w-0 text-[11px] font-medium text-via-muted">
          <span id="dre-produto">Produto</span>
          <Select value={produto.id} onValueChange={(id) => definirOperacao({ produtoId: id, preco: null })}>
            <SelectTrigger aria-labelledby="dre-produto" className="mt-1 h-9 w-full border-via-border bg-via-input text-sm text-via-ink"><SelectValue /></SelectTrigger>
            <SelectContent>{produtos.map((p) => <SelectItem key={p.id} value={p.id}>{p.nome || "Sem nome"}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <label className="text-[11px] font-medium text-via-muted">Quantidade da operação ({produto.unidade || "un"})
          <CampoNum rotulo="Quantidade da operação" casas={0} valor={produto.quantidade} onChange={(v) => atualizarProduto(produto.id, { quantidade: v ?? 0 })} grande className="mt-1 block w-full" />
        </label>
        <label className="text-[11px] font-medium text-via-muted">Preço unitário da operação (R$)
          <CampoNum rotulo="Preço unitário da operação" valor={operacao.preco} placeholder={preco.precoEmUso === null ? "0,00" : `${brl(preco.precoEmUso)} (${preco.origem})`} onChange={(v) => definirOperacao({ preco: v })} grande className="mt-1 block w-full" />
        </label>
        <label className="text-[11px] font-medium text-via-muted">Desconto (%)
          <CampoNum rotulo="Desconto da operação" casas={1} valor={operacao.descontoPct} onChange={(v) => definirOperacao({ descontoPct: v ?? 0 })} grande className="mt-1 block w-full" />
        </label>
      </section>
      {!r ? (
        <p className="rounded-xl border border-via-border bg-via-surface p-6 text-sm text-via-muted">Este produto ainda não tem preço. Informe o custo e a margem nas abas anteriores, ou digite o preço unitário da operação.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi titulo="Receita bruta" valor={brl(r.receitaBruta)} nota={`${r.quantidade.toLocaleString("pt-BR")} × ${brl(r.precoUnitario)}`} />
            <Kpi titulo="Margem de contribuição" valor={brl(r.margemContribuicao)} nota="Antes das despesas fixas" />
            <Kpi titulo="Resultado da operação" valor={brl(r.resultado)} tom={r.resultado < 0 ? "ruim" : "bom"} />
            <Kpi titulo="Margem" valor={pct1(r.margem)} tom={r.margem < 0 ? "ruim" : "neutro"} nota="Resultado ÷ receita bruta" />
          </div>
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <div className="overflow-x-auto rounded-xl border border-via-border bg-via-surface">
              <table className="via-table" aria-label={`DRE de ${produto.nome || "produto"}`}>
                <thead><tr><th scope="col">Linha</th><th scope="col">Por unidade</th><th scope="col">Total da operação</th><th scope="col">% da receita</th></tr></thead>
                <tbody>
                  {r.linhas.map((l) => (
                    <tr key={l.chave} data-linha={l.chave} className={l.tipo === "resultado" ? "via-total" : l.tipo === "subtotal" ? "via-subtotal" : ""}>
                      <td>{l.rotulo}</td><td>{brl(l.unitario)}</td><td>{brl(l.total)}</td><td>{pct1(l.pct)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Painel titulo="Para onde vai a receita da operação">
              <Pizza fatias={r.composicao} titulo="Receita" centro={brl(r.receitaBruta)} rotulo="Destino da receita da operação" />
            </Painel>
          </div>
        </>
      )}
    </div>
  );
}
