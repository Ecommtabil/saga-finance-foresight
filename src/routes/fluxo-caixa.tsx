import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, AlertTriangle } from "lucide-react";
import { PageHeader } from "@/components/saga/PageHeader";
import { EmptyState } from "@/components/saga/EmptyState";
import { FinancialTable } from "@/components/saga/FinancialTable";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { useSaga } from "@/lib/saga/context";
import { fluxoCaixaDireto, fluxoCaixaIndireto } from "@/lib/saga/calculations";
import { fluxoCaixaBasico } from "@/lib/saga/basico";
import { fmtMoney } from "@/lib/saga/formatters";

export const Route = createFileRoute("/fluxo-caixa")({
  head: () => ({
    meta: [
      { title: "Fluxo de Caixa — SAGA" },
      { name: "description", content: "Método direto e indireto, com conferência do caixa final." },
      { property: "og:title", content: "Fluxo de Caixa — SAGA" },
      { property: "og:description", content: "Fluxo de caixa operacional, investimento e financiamento." },
    ],
  }),
  component: FluxoPage,
});

function FluxoBasico() {
  const { dados, empresa } = useSaga();
  const f = dados ? fluxoCaixaBasico(dados) : null;
  if (!dados || !f) return <><PageHeader titulo="Fluxo de Caixa" /><EmptyState titulo="Fluxo indisponível" /></>;
  const moeda = empresa?.moeda ?? "R$";
  const temCapex = f.capexInformado.some(Boolean);
  return (
    <div className="space-y-6">
      <PageHeader
        titulo="Fluxo de Caixa"
        subtitulo="Versão da Modelagem Financeira Básica: do lucro à variação do caixa informado."
        action={
          <div className="flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4" /> Fecha com o caixa informado
          </div>
        }
      />
      <FinancialTable
        anos={f.anos}
        moeda={moeda}
        analises
        baseAV={f.idx.map((i) => dados.dre.receitaLiquida[i] ?? 0)}
        baseAVLabel="a Receita Líquida"
        rows={[
          { label: "Lucro Líquido", values: f.ll, indent: true },
          { label: "(+) Depreciação", values: f.depr, indent: true },
          { label: "= Geração de caixa do resultado", values: f.geracao, bold: true },
          ...(temCapex ? [{ label: "Capex (informado em Complementos)", values: f.capex, indent: true }] : []),
          { label: temCapex ? "Capital de giro e outros itens não detalhados" : "Investimentos e capital de giro (não detalhados)", values: f.naoDetalhado, indent: true },
          { label: "Variação da dívida total", values: f.varDivida, indent: true },
          { label: "Aportes / (dividendos) e ajustes do PL", values: f.movPL, indent: true },
          { label: "= Caixa de Financiamento", values: f.caixaFin, bold: true },
          { label: "= Variação de Caixa", values: f.variacaoBalanco, bold: true },
          { label: "Caixa inicial", values: f.caixaInicial, indent: true },
          { label: "Caixa final", values: f.caixaFinal, bold: true },
        ]}
      />
      <p className="text-xs text-muted-foreground">
        O primeiro ano ({dados.anos[0]}) não aparece porque não há saldo anterior. Com dados básicos não há contas a receber,
        estoques, fornecedores nem imobilizado: o que o resultado e o financiamento não explicam da variação do caixa fica
        em uma única linha não detalhada, sem estimativas. Variação total no período: {fmtMoney(f.variacaoBalanco.reduce((a, b) => a + b, 0), moeda)}
      </p>
    </div>
  );
}

function FluxoPage() {
  const { dados, modo, empresa } = useSaga();
  if (modo === "basica") return <FluxoBasico />;
  if (modo !== "completa")
    return (
      <>
        <PageHeader titulo="Fluxo de Caixa" />
        <Alert><AlertTitle>Selecione uma modelagem na etapa Tipo de Dados</AlertTitle></Alert>
      </>
    );
  if (!dados) return <><PageHeader titulo="Fluxo de Caixa" /><EmptyState titulo="Fluxo indisponível" /></>;
  const dir = fluxoCaixaDireto(dados);
  const ind = fluxoCaixaIndireto(dados);
  if (!dir || !ind)
    return (
      <>
        <PageHeader titulo="Fluxo de Caixa" />
        <EmptyState titulo="Fluxo indisponível" />
      </>
    );
  const moeda = empresa?.moeda ?? "R$";
  const bateu = dir.variacao.every((v, i) => Math.abs(v - ind.variacao[i]) < 1 && Math.abs(v - ind.variacaoBalanco[i]) < 1);
  const algumCapexEstimado = ind.capexInformado.some((x) => !x);
  const conferencia = [
    { label: "Variação de caixa no Balanço", values: ind.variacaoBalanco, bold: true },
    { label: "Diferença (fluxo − Balanço)", values: ind.diferenca, indent: true },
  ];
  const investimento = [
    { label: algumCapexEstimado ? "Capex (estimado: Δ ativo não circulante + depreciação quando não informado)" : "Capex (informado em Complementos)", values: ind.capex, indent: true },
    { label: "Outras variações do ativo não circulante", values: ind.outrosInv, indent: true },
    { label: "= Caixa de Investimento", values: ind.caixaInv, bold: true },
    { label: "Variação de empréstimos (CP + LP)", values: ind.varEmprestimos, indent: true },
    { label: "Outros passivos não circulantes", values: ind.varOutrosPNC, indent: true },
    { label: "Aportes / (dividendos) e ajustes do PL", values: ind.movPL, indent: true },
    { label: "= Caixa de Financiamento", values: ind.caixaFin, bold: true },
  ];
  return (
    <div className="space-y-6">
      <PageHeader
        titulo="Fluxo de Caixa"
        subtitulo="Comparação entre método direto e indireto."
        action={
          <div
            className={`flex items-center gap-2 rounded-md border px-3 py-2 text-sm ${
              bateu ? "border-emerald-500/30 bg-emerald-50 text-emerald-700" : "border-destructive/30 bg-destructive/10 text-destructive"
            }`}
          >
            {bateu ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
            {bateu ? "Métodos batem com o caixa do Balanço" : "Divergência com o caixa do Balanço"}
          </div>
        }
      />
      <Tabs defaultValue="direto">
        <TabsList>
          <TabsTrigger value="direto">Método Direto</TabsTrigger>
          <TabsTrigger value="indireto">Método Indireto</TabsTrigger>
        </TabsList>
        <TabsContent value="direto" className="mt-4">
          <FinancialTable
            anos={ind.anos}
            moeda={moeda}
            analises
            baseAV={ind.idx.map((i) => dados.dre.receitaLiquida[i] ?? 0)}
            baseAVLabel="a Receita Líquida"
            rows={[
              { label: "Recebimentos de clientes (receita − Δ contas a receber)", values: dir.recebimentos, indent: true },
              { label: "Pagamentos a fornecedores e despesas", values: dir.pagamentos, indent: true },
              { label: "Resultado financeiro", values: dir.resFin, indent: true },
              { label: "Impostos pagos", values: dir.impostos, indent: true },
              { label: "Outros itens de resultado", values: dir.outrosResultado, indent: true },
              { label: "Outros ativos/passivos circulantes", values: dir.outrosCapitalGiro, indent: true },
              { label: "= Caixa Operacional", values: dir.caixaOp, bold: true },
              ...investimento,
              { label: "= Variação de Caixa", values: dir.variacao, bold: true },
              ...conferencia,
            ]}
          />
          <p className="mt-3 text-xs text-muted-foreground">
            O primeiro ano ({dados.anos[0]}) não aparece porque não há saldo anterior para medir as variações. Variação total no período: {fmtMoney(dir.variacao.reduce((a, b) => a + b, 0), moeda)}
          </p>
        </TabsContent>
        <TabsContent value="indireto" className="mt-4">
          <FinancialTable
            anos={ind.anos}
            moeda={moeda}
            analises
            baseAV={ind.idx.map((i) => dados.dre.receitaLiquida[i] ?? 0)}
            baseAVLabel="a Receita Líquida"
            rows={[
              { label: "Lucro Líquido", values: ind.ll, indent: true },
              { label: "(+) Depreciação", values: ind.depr, indent: true },
              { label: "(−) Aumento de contas a receber", values: ind.varCR, indent: true },
              { label: "(−) Aumento de estoques", values: ind.varEst, indent: true },
              { label: "(+) Aumento de fornecedores", values: ind.varForn, indent: true },
              { label: "Outros ativos circulantes", values: ind.varOutrosAC, indent: true },
              { label: "Outros passivos circulantes", values: ind.varOutrosPC, indent: true },
              { label: "= Caixa Operacional", values: ind.caixaOp, bold: true },
              ...investimento,
              { label: "= Variação de Caixa", values: ind.variacao, bold: true },
              ...conferencia,
            ]}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}