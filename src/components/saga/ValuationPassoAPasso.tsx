import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";
import type { DadosImportados } from "@/lib/saga/types";
import { calcularValuation, detalharProjecaoFCFF } from "@/lib/saga/calculations";
import { fmtNum, fmtPct } from "@/lib/saga/formatters";

function Passo({ n, titulo, pergunta, children }: { n: number; titulo: string; pergunta: string; children: ReactNode }) {
  return (
    <Card>
      <CardContent className="space-y-4 p-6">
        <div className="flex items-start gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-semibold text-primary-foreground">{n}</div>
          <div className="min-w-0">
            <h3 className="text-lg font-semibold">{titulo}</h3>
            <p className="text-sm text-muted-foreground">{pergunta}</p>
          </div>
        </div>
        <div className="space-y-4 sm:pl-14">{children}</div>
      </CardContent>
    </Card>
  );
}

function Dica({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border-l-4 border-accent bg-accent/10 p-3 text-sm">💡 {children}</div>;
}

function Conta({ linhas, total }: { linhas: [string, string][]; total: [string, string] }) {
  return (
    <div className="max-w-xl rounded-lg border bg-muted/30 p-4 text-sm">
      {linhas.map(([l, v]) => (
        <div key={l} className="flex justify-between gap-4 py-1"><span>{l}</span><span className="tabular-nums">{v}</span></div>
      ))}
      <div className="mt-2 flex justify-between gap-4 border-t pt-2 font-semibold"><span>{total[0]}</span><span className="tabular-nums text-primary">{total[1]}</span></div>
    </div>
  );
}

export function ValuationPassoAPasso({ dados, moeda }: { dados: DadosImportados; moeda: string }) {
  const p = dados.premissas;
  const v = calcularValuation(dados);
  const det = detalharProjecaoFCFF(dados, p.crescimentoProj, 5);
  const m = (x: number) => `${moeda} ${fmtNum(x)}`;
  const ke = p.rf + p.beta * p.erp;
  const kd = p.custoDivida * (1 - p.aliquotaIR);
  const tot = p.dividaTotal + p.equityMercado;
  const pE = tot ? p.equityMercado / tot : 1;
  const pD = tot ? p.dividaTotal / tot : 0;
  const ult = det.linhas[det.linhas.length - 1];
  const pctPerp = v.ev ? v.vpVt / v.ev : 0;

  return (
    <div className="space-y-5">
      <Card className="border-primary/40 bg-primary/5">
        <CardContent className="space-y-2 p-6">
          <h2 className="text-xl font-semibold">Quanto vale a sua empresa — explicado em 7 passos</h2>
          <p className="text-sm">
            A ideia é simples: <b>uma empresa vale o dinheiro que ela vai gerar no futuro</b>, trazido para valores de hoje.
            Um real recebido daqui a 5 anos vale menos que um real hoje, porque existe risco e porque o dinheiro poderia estar rendendo em outro lugar.
            Esse método se chama <b>Fluxo de Caixa Descontado (DCF)</b> e é o mais usado por investidores e bancos.
          </p>
          <p className="text-sm text-muted-foreground">Todos os números abaixo vêm dos dados da sua empresa e das premissas cadastradas.</p>
        </CardContent>
      </Card>

      <Passo n={1} titulo="Ponto de partida: o último ano realizado" pergunta="O que a empresa já entrega hoje?">
        <Conta
          linhas={[["Receita líquida", m(det.rlBase)], ["Lucro operacional (EBIT)", m(det.ebitBase)]]}
          total={[`Margem operacional (${det.anoBase})`, fmtPct(det.margem)]}
        />
        <Dica>De cada {moeda} 100 vendidos, sobram {moeda} {fmtNum(det.margem * 100)} de lucro da operação, antes de juros e impostos. Assumimos que essa eficiência se mantém nos próximos anos.</Dica>
      </Passo>

      <Passo n={2} titulo="Projetar os próximos 5 anos" pergunta="Quanto a empresa deve vender e lucrar?">
        <p className="text-sm">Consideramos que as vendas crescem <b>{fmtPct(det.crescimento)} ao ano</b>, mantendo a mesma margem.</p>
        <TabelaAnos anos={det.linhas.map((l) => l.ano)} linhas={[
          ["Receita líquida", det.linhas.map((l) => l.receita)],
          ["Lucro operacional (EBIT)", det.linhas.map((l) => l.ebit)],
        ]} />
      </Passo>

      <Passo n={3} titulo="Quanto sobra de dinheiro de verdade (Fluxo de Caixa Livre)" pergunta="Lucro não é caixa: o que sobra depois de impostos e investimentos?">
        <TabelaAnos anos={det.linhas.map((l) => l.ano)} linhas={[
          ["Lucro operacional (EBIT)", det.linhas.map((l) => l.ebit)],
          [`(−) Impostos sobre o lucro (${fmtPct(det.aliquota)})`, det.linhas.map((l) => -l.imposto)],
          ["(+) Depreciação (despesa que não sai do caixa)", det.linhas.map((l) => l.depr)],
          ["(−) Investimentos em máquinas e estrutura", det.linhas.map((l) => -l.capex)],
          ["(−) Dinheiro preso no capital de giro", det.linhas.map((l) => -l.deltaCG)],
        ]} total={["= Caixa livre do ano (FCFF)", v.fcff]} />
        <Dica>Esse é o dinheiro que a empresa poderia distribuir a sócios e credores sem prejudicar a operação. É ele que define o valor.</Dica>
      </Passo>

      <Passo n={4} titulo="A taxa de desconto (WACC)" pergunta="Qual retorno mínimo quem investe na empresa exige?">
        <div className="grid gap-4 md:grid-cols-2">
          <Conta
            linhas={[["Juro livre de risco", fmtPct(p.rf)], [`(+) Prêmio pelo risco de ações × beta ${fmtNum(p.beta)}`, fmtPct(p.beta * p.erp)]]}
            total={["Retorno exigido pelos sócios", fmtPct(ke)]}
          />
          <Conta
            linhas={[["Juros da dívida", fmtPct(p.custoDivida)], ["(−) Economia de imposto com juros", fmtPct(p.custoDivida - kd)]]}
            total={["Custo real da dívida", fmtPct(kd)]}
          />
        </div>
        <Conta
          linhas={[[`Sócios: ${fmtPct(pE)} do capital × ${fmtPct(ke)}`, fmtPct(pE * ke)], [`Bancos: ${fmtPct(pD)} do capital × ${fmtPct(kd)}`, fmtPct(pD * kd)]]}
          total={["WACC (custo médio do capital)", fmtPct(v.wacc)]}
        />
        <Dica>Quanto maior o risco do negócio, maior o WACC — e menor o valor da empresa hoje.</Dica>
      </Passo>

      <Passo n={5} titulo="Trazer cada ano para valores de hoje" pergunta="Quanto vale hoje o caixa que virá no futuro?">
        <TabelaAnos anos={v.anos} linhas={[
          ["Caixa livre do ano", v.fcff],
          ["Fator de desconto", v.anos.map((_, i) => 1 / Math.pow(1 + v.wacc, i + 1))],
        ]} total={["= Valor de hoje", v.vp]} fatorRow={1} />
        <div className="max-w-xl space-y-2 rounded-lg border bg-muted/30 p-4 text-sm">
          <p className="font-semibold">Fórmula do Valor Presente (VPL) usada</p>
          <p className="text-center text-base">VP<sub>t</sub> = FCFF<sub>t</sub> ÷ (1 + WACC)<sup>t</sup></p>
          <p className="text-center text-base">VPL = Σ<sub>t=1..5</sub> FCFF<sub>t</sub> ÷ (1 + WACC)<sup>t</sup></p>
          <p className="text-muted-foreground">t = número do ano projetado (1 a 5). Exemplo do ano {v.anos[0]}: {m(v.fcff[0] ?? 0)} ÷ (1 + {fmtPct(v.wacc)})<sup>1</sup> = {m(v.vp[0] ?? 0)}.</p>
        </div>
        <Conta linhas={[]} total={["Soma dos 5 anos em valores de hoje", m(v.vpSum)]} />
      </Passo>

      <Passo n={6} titulo="E depois do 5º ano? (Valor da perpetuidade)" pergunta="A empresa não acaba no ano 5.">
        <p className="text-sm">Supomos que, depois do período projetado, o caixa continua crescendo <b>{fmtPct(v.g)} ao ano</b> para sempre.</p>
        <Conta
          linhas={[
            [`Caixa do ano ${ult?.ano ?? ""} × (1 + ${fmtPct(v.g)})`, m((ult?.fcff ?? 0) * (1 + v.g))],
            [`÷ (WACC ${fmtPct(v.wacc)} − crescimento ${fmtPct(v.g)})`, fmtPct(v.wacc - v.g)],
            ["= Valor da perpetuidade no ano 5", m(v.vt)],
          ]}
          total={["Trazido para valores de hoje", m(v.vpVt)]}
        />
        <Dica>A perpetuidade representa {fmtPct(pctPerp)} do valor da operação. É normal ser a maior parte — por isso as premissas de longo prazo importam tanto.</Dica>
      </Passo>

      <Passo n={7} titulo="Do valor da operação ao valor para os sócios" pergunta="Quanto é efetivamente dos donos?">
        <Conta
          linhas={[
            ["Soma dos 5 anos (hoje)", m(v.vpSum)],
            ["(+) Perpetuidade (hoje)", m(v.vpVt)],
            ["= Valor da operação (Enterprise Value)", m(v.ev)],
            ["(+) Caixa em conta", m(v.caixa)],
            ["(−) Dívidas", m(-v.divida)],
          ]}
          total={["Valor para os sócios (Equity Value)", m(v.equity)]}
        />
        <Dica>O <b>Enterprise Value</b> é quanto vale o negócio em si. O <b>Equity Value</b> é o que sobra para os sócios depois de somar o caixa e pagar as dívidas — é a referência para venda de participação.</Dica>
      </Passo>

      <Card className="border-primary/50 bg-primary text-primary-foreground">
        <CardContent className="p-6">
          <p className="text-sm opacity-80">Resumo em uma frase</p>
          <p className="mt-1 text-lg">
            Com vendas crescendo {fmtPct(det.crescimento)} ao ano, margem de {fmtPct(det.margem)} e um custo de capital de {fmtPct(v.wacc)},
            a empresa vale <b>{m(v.ev)}</b> como operação e <b>{m(v.equity)}</b> para os sócios.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function TabelaAnos({ anos, linhas, total, fatorRow }: { anos: number[]; linhas: [string, number[]][]; total?: [string, number[]]; fatorRow?: number }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr className="text-muted-foreground"><th className="p-2 text-left font-medium" />{anos.map((a) => <th key={a} className="p-2 text-right font-medium">{a}</th>)}</tr></thead>
        <tbody>
          {linhas.map(([l, vals], i) => (
            <tr key={l} className="border-t">
              <td className="p-2">{l}</td>
              {vals.map((x, j) => <td key={j} className="p-2 text-right tabular-nums">{i === fatorRow ? x.toFixed(3).replace(".", ",") : fmtNum(x)}</td>)}
            </tr>
          ))}
          {total && (
            <tr className="border-t-2 font-semibold text-primary">
              <td className="p-2">{total[0]}</td>
              {total[1].map((x, j) => <td key={j} className="p-2 text-right tabular-nums">{fmtNum(x)}</td>)}
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
