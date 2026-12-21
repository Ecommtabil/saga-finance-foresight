import { Check, Minus, TrendingDown, TrendingUp } from "lucide-react";
import { Fragment } from "react";
import { NOME_SITUACAO, SITUACOES, relatorioMargens, type SituacaoMargem } from "@/lib/precificacao/engine";
import { usePrecificacao } from "@/lib/precificacao/store";
import { brl } from "@/lib/simples/formato";
import { pct1 } from "@/lib/precificacao/cores";
import { CampoNum, Kpi } from "./ui";
import { AnaliseIa } from "./AnaliseIa";

const VISUAL: Record<SituacaoMargem, { Icone: typeof Check; cor: string; texto: string }> = {
  abaixo: { Icone: TrendingDown, cor: "text-via-bad", texto: "O preço de mercado não entrega a margem desejada: reveja custo, despesas ou a própria margem." },
  dentro: { Icone: Check, cor: "text-via-good", texto: "O preço de mercado entrega a margem desejada, dentro da tolerância." },
  acima: { Icone: TrendingUp, cor: "text-via-ink", texto: "O mercado paga mais que o necessário: há folga para promoções ou ganho de margem." },
  semPreco: { Icone: Minus, cor: "text-via-muted", texto: "Informe o preço de mercado para comparar com o sugerido." },
};
const sinal = (v: number, f: (n: number) => string) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${f(Math.abs(v))}`;
export const pp = (v: number) => `${sinal(v, (n) => n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }))} p.p.`;

export function MargemTab() {
  const { empresa, produtos, atualizarProduto, definirEmpresa } = usePrecificacao();
  const rel = relatorioMargens(produtos, empresa);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi titulo="Abaixo da margem" valor={String(rel.contagem.abaixo)} tom={rel.contagem.abaixo ? "ruim" : "neutro"} />
        <Kpi titulo="Dentro da margem" valor={String(rel.contagem.dentro)} tom={rel.contagem.dentro ? "bom" : "neutro"} />
        <Kpi titulo="Acima da margem" valor={String(rel.contagem.acima)} />
        <Kpi titulo="Sem preço de mercado" valor={String(rel.contagem.semPreco)} />
      </div>
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-via-border bg-via-surface p-4">
        <label className="text-[11px] font-medium text-via-muted">Tolerância da margem (p.p.)
          <CampoNum rotulo="Tolerância da margem" casas={1} grande valor={empresa.toleranciaMargemPp} onChange={(v) => definirEmpresa({ toleranciaMargemPp: v ?? 0 })} className="mt-1 block w-28" />
        </label>
        <p className="min-w-0 flex-1 basis-64 text-xs text-via-muted">
          Um produto está <b className="text-via-ink">dentro da margem</b> quando a margem obtida no preço de mercado fica a até {rel.tolerancia.toLocaleString("pt-BR")} ponto(s) percentual(is) da margem desejada. O preço sugerido é calculado pelo sistema a partir do custo, dos impostos e das despesas.
        </p>
      </div>
      <div className="overflow-x-auto rounded-xl border border-via-border bg-via-surface">
        <table className="via-table" aria-label="Produtos por situação da margem">
          <thead>
            <tr>
              <th scope="col">Produto</th><th scope="col">Custo</th><th scope="col">Margem desejada</th><th scope="col">Preço sugerido</th>
              <th scope="col">Preço de mercado (R$)</th><th scope="col">Mercado − sugerido</th><th scope="col">Margem a mercado</th><th scope="col">Diferença</th><th scope="col">Situação</th>
            </tr>
          </thead>
          <tbody>
            {SITUACOES.map((s) => {
              const itens = rel.itens.filter((i) => i.situacao === s);
              if (!itens.length) return null;
              const { Icone, cor, texto } = VISUAL[s];
              return (
                <Fragment key={s}>
                  <tr className="via-subtotal" data-grupo={s}>
                    <td colSpan={9} className="!text-left !whitespace-normal">
                      <span className={`inline-flex items-center gap-1.5 ${cor}`}><Icone className="h-4 w-4" aria-hidden />{NOME_SITUACAO[s]} ({itens.length})</span>
                      <span className="ml-2 text-xs font-normal text-via-muted">{texto}</span>
                    </td>
                  </tr>
                  {itens.map((i) => {
                    const nome = i.nome || "produto sem nome";
                    return (
                      <tr key={i.produtoId} data-situacao={s}>
                        <td className="font-medium text-via-ink">{i.nome || "Sem nome"}{i.estrategia && <span className="mt-1 block text-xs font-normal text-via-muted">Estratégia: {i.estrategia}</span>}</td>
                        <td>{brl(i.custo)}</td>
                        <td>{pct1(i.margemDesejada)}</td>
                        <td className="font-bold text-via-ink">{i.precoSugerido === null ? "—" : brl(i.precoSugerido)}</td>
                        <td><CampoNum rotulo={`Preço de mercado de ${nome}`} valor={i.precoMercado} placeholder="Informar" onChange={(v) => atualizarProduto(i.produtoId, { precoPraticado: v })} /></td>
                        <td className={i.diferencaPreco !== null && i.diferencaPreco < 0 ? "text-via-bad" : ""}>{i.diferencaPreco === null ? "—" : sinal(i.diferencaPreco, brl)}</td>
                        <td className="font-semibold text-via-ink">{i.margemMercado === null ? "—" : pct1(i.margemMercado)}</td>
                        <td className={i.diferencaPp !== null && i.diferencaPp < 0 ? "text-via-bad" : ""}>{i.diferencaPp === null ? "—" : pp(i.diferencaPp)}</td>
                        <td><span className={`inline-flex items-center gap-1 text-xs font-semibold ${cor}`}><Icone className="h-3.5 w-3.5" aria-hidden />{NOME_SITUACAO[s]}</span></td>
                      </tr>
                    );
                  })}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <AnaliseIa />
    </div>
  );
}
