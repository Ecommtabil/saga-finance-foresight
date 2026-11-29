import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  ComposedChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader } from "@/components/saga/PageHeader";
import { EmptyState } from "@/components/saga/EmptyState";
import { FinancialTable } from "@/components/saga/FinancialTable";
import { useSaga } from "@/lib/saga/context";
import {
  margens,
  indicadoresLiquidez,
  indicadoresEndividamento,
  indicadoresRentabilidade,
  cicloCaixa,
  crescimento,
} from "@/lib/saga/calculations";
import { fmtPct, fmtMult, fmtNum, fmtPctTable, fmtMoney } from "@/lib/saga/formatters";
import { safeDiv } from "@/lib/saga/formatters";
import { InfoTooltip } from "@/components/saga/InfoTooltip";
import { cn } from "@/lib/utils";
import { IndicadorGrafico, porCemReais } from "@/components/saga/IndicadorGrafico";

export const Route = createFileRoute("/indicadores")({
  head: () => ({
    meta: [
      { title: "Indicadores — SAGA" },
      { name: "description", content: "Painel de indicadores financeiros: liquidez, endividamento, rentabilidade." },
      { property: "og:title", content: "Indicadores — SAGA" },
      { property: "og:description", content: "Indicadores financeiros com valores por ano e interpretação em linguagem simples." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: IndicadoresPage,
});

function Kpi({ titulo, valor, sub }: { titulo: string; valor: string; sub?: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-xs font-medium uppercase text-muted-foreground">
          {titulo}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-semibold tabular-nums">{valor}</div>
        {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  );
}

interface LinhaPE {
  label: string;
  real: number;
  pe: number;
  bold?: boolean;
  indent?: boolean;
  av?: number; // % sobre a receita líquida no PE
}

function DREPontoEquilibrio({
  dados,
  anoIdx,
}: {
  dados: import("@/lib/saga/types").DadosImportados;
  anoIdx: number;
}) {
  const rl = dados.dre.receitaLiquida[anoIdx] ?? 0;
  const bruta = dados.dre.receitaBruta[anoIdx] ?? 0;
  const deducoes = Math.abs(dados.dre.deducoes[anoIdx] ?? 0);
  const cmv = Math.abs(dados.dre.cmv[anoIdx] ?? 0);
  const despFixas = Math.abs(dados.dre.despOperacionais[anoIdx] ?? 0);
  const ano = dados.anos[anoIdx];

  const mcPct = safeDiv(rl - cmv, rl);
  const peValor = mcPct > 0 ? despFixas / mcPct : 0;
  const fatorPE = rl > 0 ? peValor / rl : 0;

  const linhas: LinhaPE[] = [
    { label: "Receita Bruta", real: bruta, pe: bruta * fatorPE, av: safeDiv(bruta * fatorPE, peValor) },
    {
      label: "(-) Deduções",
      real: deducoes,
      pe: deducoes * fatorPE,
      indent: true,
      av: safeDiv(deducoes * fatorPE, peValor),
    },
    { label: "= Receita Líquida", real: rl, pe: peValor, bold: true, av: 1 },
    {
      label: "(-) Custos Variáveis (CMV)",
      real: cmv,
      pe: peValor * safeDiv(cmv, rl || 1),
      indent: true,
      av: safeDiv(cmv, rl),
    },
    {
      label: "= Margem de Contribuição",
      real: rl - cmv,
      pe: despFixas,
      bold: true,
      av: mcPct,
    },
    {
      label: "(-) Custos Fixos (Despesas Operacionais)",
      real: despFixas,
      pe: despFixas,
      indent: true,
      av: safeDiv(despFixas, peValor),
    },
    { label: "= Resultado (Lucro Operacional)", real: rl - cmv - despFixas, pe: 0, bold: true, av: 0 },
  ];

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-1.5">
          DRE do Ponto de Equilíbrio ({ano})
          <InfoTooltip text="Mostra como ficaria a DRE no exato ponto de equilíbrio do ano selecionado: a receita cai ao nível em que a margem de contribuição cobre apenas os custos fixos e o resultado zera. A coluna Real traz a DRE importada, para comparar a folga (ou o déficit) de cada conta." />
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="px-4 py-2 text-left font-semibold text-muted-foreground">Conta (R$)</th>
                <th className="px-4 py-2 text-right font-semibold text-muted-foreground">Real {ano}</th>
                <th className="px-4 py-2 text-right font-semibold text-muted-foreground">No Ponto de Equilíbrio</th>
                <th className="px-4 py-2 text-right font-semibold text-muted-foreground">% da Receita (PE)</th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((l, i) => (
                <tr
                  key={l.label}
                  className={cn(
                    "border-t",
                    l.bold && "bg-muted/30 font-semibold",
                    i % 2 === 1 && !l.bold && "bg-muted/10",
                  )}
                >
                  <td className={cn("px-4 py-2", l.indent && "pl-8")}>{l.label}</td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    <span className={l.real < 0 ? "text-destructive" : undefined}>{fmtNum(l.real, 0)}</span>
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">{fmtNum(l.pe, 0)}</td>
                  <td className="px-4 py-2 text-right text-xs tabular-nums text-muted-foreground">
                    {l.av === undefined ? "—" : fmtPctTable(l.av)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {mcPct <= 0 && (
          <p className="mt-2 text-xs text-destructive">
            Não é possível calcular o ponto de equilíbrio neste ano: a margem de contribuição é nula ou negativa.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function MargemContribuicao({ dados, anoIdx }: { dados: import("@/lib/saga/types").DadosImportados; anoIdx: number }) {
  const rl = dados.dre.receitaLiquida[anoIdx] ?? 0;
  const cmv = Math.abs(dados.dre.cmv[anoIdx] ?? 0);
  const despFixas = Math.abs(dados.dre.despOperacionais[anoIdx] ?? 0);

  // Premissa simplificada: CMV/CPV é o custo variável; despesas operacionais são fixas.
  const mc = rl - cmv;
  const mcPct = safeDiv(mc, rl);
  const peValor = mcPct > 0 ? despFixas / mcPct : 0;

  const margemSeguranca = peValor > 0 ? (rl - peValor) / rl : 0;
  const cobertura = peValor > 0 ? rl / peValor : 0;

  const chartData = dados.anos.map((a, i) => {
    const r = dados.dre.receitaLiquida[i] ?? 0;
    const mcp = safeDiv(r - Math.abs(dados.dre.cmv[i] ?? 0), r);
    const pe = mcp > 0 ? Math.abs(dados.dre.despOperacionais[i] ?? 0) / mcp : 0;
    return { ano: a, Receita: r, "Ponto de equilíbrio": pe };
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-semibold">Margem de Contribuição e Ponto de Equilíbrio</h2>
        <InfoTooltip text="Premissa simplificada: o CMV/CPV é tratado como custo variável e as despesas operacionais como fixas. Margem de contribuição = Receita líquida − CMV. Ponto de equilíbrio = Despesas fixas ÷ Margem de contribuição (%)." />
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <Kpi titulo="Margem de Contribuição" valor={fmtMoney(mc)} sub={`${fmtPct(mcPct)} da receita líquida`} />
        <Kpi
          titulo="Ponto de Equilíbrio"
          valor={fmtMoney(peValor)}
          sub="Receita necessária para cobrir as despesas fixas"
        />
        <Kpi
          titulo="Margem de Segurança"
          valor={fmtPct(margemSeguranca)}
          sub={margemSeguranca >= 0 ? "Receita acima do equilíbrio" : "Receita abaixo do equilíbrio"}
        />
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-1.5">
            Receita líquida vs. ponto de equilíbrio
            <InfoTooltip text="Barras: receita líquida de cada ano. Linha: ponto de equilíbrio. Quando a barra supera a linha, a empresa lucra; abaixo, opera com prejuízo." />
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-3">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Cobertura do ponto de equilíbrio ({dados.anos[anoIdx]})</span>
              <span className="font-medium text-foreground">{fmtPct(cobertura)}</span>
            </div>
            <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={`h-full rounded-full transition-all ${cobertura >= 1 ? "bg-success" : "bg-destructive"}`}
                style={{ width: `${Math.min(100, Math.max(0, cobertura * 100))}%` }}
              />
            </div>
          </div>
          <p className="mb-4 text-sm text-muted-foreground">{mcPct <= 0 ? "A margem de contribuição não cobre os custos variáveis; não há ponto de equilíbrio calculável." : `Em ${dados.anos[anoIdx]}, a receita está ${fmtMoney(Math.abs(rl - peValor))} ${rl >= peValor ? "acima" : "abaixo"} do necessário para cobrir as despesas fixas.`}</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 12, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.6} />
                <XAxis dataKey="ano" stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} tickMargin={8} />
                <YAxis stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} tickMargin={4} tickFormatter={(v: number) => Math.abs(v) >= 1000000 ? `${fmtNum(v / 1000000, 1)} mi` : Math.abs(v) >= 1000 ? `${fmtNum(v / 1000, 0)} mil` : fmtNum(v, 0)} />
                <Tooltip
                  cursor={{ fill: "var(--muted)", fillOpacity: 0.4 }}
                  contentStyle={{
                    background: "var(--card)",
                    border: "1px solid var(--border)",
                    borderRadius: 10,

                    fontSize: 12,
                  }}
                  formatter={(v: number) => fmtMoney(v)}
                />
                <Legend iconType="plainline" wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
                <Bar dataKey="Receita" fill="var(--chart-1)" radius={[6, 6, 0, 0]} maxBarSize={56} />
                <Line dataKey="Ponto de equilíbrio" stroke="var(--chart-3)" strokeWidth={3} dot={{ r: 4 }} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <DREPontoEquilibrio dados={dados} anoIdx={anoIdx} />
    </div>
  );
}

function IndicadoresPage() {
  const { dados, modo } = useSaga();
  const [anoBase, setAnoBase] = useState<number | null>(null);
  if (!dados) return <><PageHeader titulo="Indicadores" /><EmptyState titulo="Indicadores indisponíveis" /></>;

  const completa = modo === "completa" && !!dados.balanco;
  const m = margens(dados);
  const liq = completa ? indicadoresLiquidez(dados) : null;
  const end = completa ? indicadoresEndividamento(dados) : null;
  const rent = completa ? indicadoresRentabilidade(dados) : null;
  const ciclo = completa ? cicloCaixa(dados) : null;
  const cresc = crescimento(dados);
  const anoSel = anoBase ?? dados.anos[dados.anos.length - 1];
  const last = Math.max(0, dados.anos.indexOf(anoSel));

  return (
    <div className="space-y-6">
      <PageHeader
        titulo="Indicadores Financeiros"
        subtitulo={`Período base: ${dados.anos[last]} · evolução em ${dados.anos.length} anos.`}
        action={
          <Select value={String(dados.anos[last])} onValueChange={(v) => setAnoBase(Number(v))}>
            <SelectTrigger className="h-9 w-[140px]">
              <SelectValue placeholder="Período" />
            </SelectTrigger>
            <SelectContent>
              {dados.anos.map((a) => (
                <SelectItem key={a} value={String(a)}>
                  {a}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      <div className="grid gap-3 md:grid-cols-4">
        <Kpi titulo="Margem Líquida" valor={fmtPct(m.liquida[last])} sub="Lucro final sobre a receita líquida" />
        {rent && <Kpi titulo="ROE" valor={fmtPct(rent.roe[last])} sub="Retorno contábil do capital dos sócios" />}
        <Kpi titulo="Crescimento médio da receita" valor={fmtPct(cresc.cagrReceita)} sub={`${dados.anos[0]}–${dados.anos.at(-1)}`} />
        <Kpi titulo="Crescimento médio do lucro" valor={fmtPct(cresc.cagrLucro)} sub={`${dados.anos[0]}–${dados.anos.at(-1)}`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <IndicadorGrafico titulo="Quanto sobra das vendas?" anos={dados.anos} anoIdx={last} unidade="%" series={[
          { name: "Margem líquida · lucro final", data: m.liquida, significado: porCemReais("ficam como resultado final, após custos, despesas e tributos") },
          { name: "Margem bruta · após custos", data: m.bruta, significado: porCemReais("restam após os custos dos produtos ou serviços, antes das despesas") },
          { name: "Margem EBITDA · operação", data: m.ebitda, significado: porCemReais("restam antes de juros, tributos sobre o lucro, depreciação e amortização") },
        ]} />
        {rent && <IndicadorGrafico titulo="Quanto o capital rende?" anos={dados.anos} anoIdx={last} unidade="%" series={[
          { name: "ROE · retorno dos sócios", data: rent.roe, significado: (v) => `O lucro líquido equivale a ${fmtPct(v)} do patrimônio líquido. É o retorno contábil do capital dos sócios, não uma distribuição de dinheiro.` },
          { name: "ROA · retorno dos ativos", data: rent.roa, significado: (v) => `O lucro líquido equivale a ${fmtPct(v)} dos ativos da empresa. Mostra o resultado em relação aos recursos que ela possui.` },
          { name: "ROIC · capital investido", data: rent.roic, significado: (v) => `O resultado operacional após os tributos estimados equivale a ${fmtPct(v)} do capital investido por sócios e credores.` },
        ]} />}
        {liq && <IndicadorGrafico titulo="Há recursos para pagar as contas?" anos={dados.anos} anoIdx={last} series={[
          { name: "Liquidez corrente · curto prazo", data: liq.corrente, significado: (v) => `Para cada R$ 1 de obrigação de curto prazo, há R$ ${fmtNum(v, 2)} em ativos de curto prazo. Parte desses recursos ainda depende de recebimentos ou vendas.` },
          { name: "Liquidez seca · sem estoque", data: liq.seca, significado: (v) => `Para cada R$ 1 de obrigação de curto prazo, há R$ ${fmtNum(v, 2)} em ativos de curto prazo, excluindo os estoques.` },
          { name: "Liquidez imediata · caixa", data: liq.imediata, significado: (v) => `Para cada R$ 1 de obrigação de curto prazo, há R$ ${fmtNum(v, 2)} em caixa. É a cobertura disponível sem esperar recebimentos.` },
        ]} />}
        {end && <IndicadorGrafico titulo="Qual é o peso das dívidas?" anos={dados.anos} anoIdx={last} series={[
          { name: "Dívida / patrimônio dos sócios", data: end.dividaSobrePL, significado: (v) => `Os empréstimos equivalem a ${fmtMult(v)} o patrimônio líquido. Este indicador compara o financiamento por dívida com o capital dos sócios.` },
          { name: "Dívida / ativos da empresa", data: end.dividaSobreAtivo, significado: (v) => `Os empréstimos equivalem a ${fmtPct(v)} dos ativos totais. Não inclui todas as obrigações, apenas empréstimos de curto e longo prazo.` },
        ]} />}
        <IndicadorGrafico titulo="As vendas e o lucro estão crescendo?" anos={dados.anos} anoIdx={last} unidade="%" semBaseInicial series={[
          { name: "Crescimento da receita", data: cresc.receitaYoY, significado: (v) => `A receita líquida ${v >= 0 ? "aumentou" : "diminuiu"} ${fmtPct(Math.abs(v))} em relação ao ano anterior.` },
          { name: "Variação do lucro líquido", data: cresc.lucroYoY, significado: (v) => `O resultado líquido ${v >= 0 ? "aumentou" : "diminuiu"} ${fmtPct(Math.abs(v))} em relação ao valor absoluto do ano anterior. Observe também se houve lucro ou prejuízo na DRE.` },
        ]} />
        {ciclo && <IndicadorGrafico titulo="Quanto tempo o dinheiro fica na operação?" anos={dados.anos} anoIdx={last} unidade="dias" series={[
          { name: "Ciclo financeiro · intervalo de caixa", data: ciclo.cicloFinanceiro, significado: (v) => v >= 0 ? `São cerca de ${fmtNum(v, 0)} dias entre pagar fornecedores e receber vendas, considerando o prazo de estoque. Esse intervalo exige financiamento da operação.` : `O recebimento ocorre cerca de ${fmtNum(Math.abs(v), 0)} dias antes do pagamento aos fornecedores, considerando os prazos de estoque e de clientes.` },
          { name: "Recebimento de clientes · PMR", data: ciclo.pmr, significado: (v) => `A empresa leva, em média, ${fmtNum(v, 0)} dias para receber suas vendas. Prazos menores antecipam a entrada de dinheiro.` },
          { name: "Permanência em estoque · PME", data: ciclo.pme, significado: (v) => `Os produtos permanecem cerca de ${fmtNum(v, 0)} dias em estoque. Esse período representa dinheiro aplicado antes da venda.` },
          { name: "Pagamento de fornecedores · PMP", data: ciclo.pmp, significado: (v) => `A empresa paga seus fornecedores em cerca de ${fmtNum(v, 0)} dias. Prazos maiores adiam a saída de dinheiro, conforme as condições negociadas.` },
        ]} />}
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold">Margens</h2>
        <FinancialTable
          anos={dados.anos}
          moeda="%"
          rows={[
            { label: "Margem Bruta", values: m.bruta, isPct: true },
            { label: "Margem EBITDA", values: m.ebitda, isPct: true },
            { label: "Margem Operacional", values: m.operacional, isPct: true },
            { label: "Margem Líquida", values: m.liquida, isPct: true, bold: true },
          ]}
        />
      </div>

      <MargemContribuicao dados={dados} anoIdx={last} />

      {liq && end && (
        <div className="grid gap-3 md:grid-cols-4">
          <Kpi titulo="Liquidez Corrente" valor={fmtMult(liq.corrente[last])} />
          <Kpi titulo="Dívida / PL" valor={fmtMult(end.dividaSobrePL[last])} />
          <Kpi titulo="Cobertura de Juros" valor={fmtMult(end.coberturaJuros[last])} />
          {ciclo && <Kpi titulo="Ciclo Financeiro" valor={`${ciclo.cicloFinanceiro[last].toFixed(0)} dias`} />}
        </div>
      )}
    </div>
  );
}
