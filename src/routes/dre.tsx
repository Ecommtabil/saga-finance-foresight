import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/saga/PageHeader";
import { EmptyState } from "@/components/saga/EmptyState";
import { FinancialTable } from "@/components/saga/FinancialTable";
import { EditarNomesContas } from "@/components/saga/EditarNomesContas";
import { DreCpc51 } from "@/components/saga/DreCpc51";
import { Button } from "@/components/ui/button";
import { useSaga } from "@/lib/saga/context";
import { montarLinhasDRE, type VisaoDRE } from "@/lib/saga/dre-view";

export const Route = createFileRoute("/dre")({
  head: () => ({
    meta: [
      { title: "DRE — SAGA" },
      { name: "description", content: "DRE gerencial, analítica e prévia da apresentação CPC 51 / IFRS 18 para 2027." },
      { property: "og:title", content: "DRE — SAGA" },
      { property: "og:description", content: "Receita, custos e lucro nas visões gerencial, analítica e DRE 2027." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DrePage,
});

function DrePage() {
  const { dados, empresa } = useSaga();
  const [visao, setVisao] = useState<VisaoDRE | "cpc51">("gerencial");
  if (!dados) return <><PageHeader titulo="DRE" /><EmptyState titulo="DRE indisponível" /></>;
  const moeda = empresa?.moeda ?? "R$";
  const quantidadeExtras = dados.contasExtrasDre?.length ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader titulo="Demonstração do Resultado (DRE)" subtitulo="Valores anuais nas competências importadas." />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" aria-label="Formato da DRE">
          <Button
            type="button"
            size="sm"
            variant={visao === "gerencial" ? "default" : "outline"}
            aria-pressed={visao === "gerencial"}
            onClick={() => setVisao("gerencial")}
          >
            DRE Gerencial
          </Button>
          <Button
            type="button"
            size="sm"
            variant={visao === "analitico" ? "default" : "outline"}
            aria-pressed={visao === "analitico"}
            onClick={() => setVisao("analitico")}
          >
            DRE Analítico
          </Button>
          <Button type="button" size="sm" variant={visao === "cpc51" ? "default" : "outline"} aria-pressed={visao === "cpc51"} onClick={() => setVisao("cpc51")}>
            DRE 2027 — CPC 51 / IFRS 18
          </Button>
        </div>
        <EditarNomesContas grupos={["dre"]} />
      </div>
      {visao === "analitico" && (
        <p className="rounded-lg border bg-muted/20 px-4 py-3 text-sm text-muted-foreground">
          {quantidadeExtras > 0
            ? `${quantidadeExtras} ${quantidadeExtras === 1 ? "conta adicionada aparece" : "contas adicionadas aparecem"} dentro do respectivo grupo. O valor do grupo já inclui suas contas; não some os valores novamente.`
            : "Nenhuma conta extra foi identificada na última importação. Para detalhar uma conta como Aluguel, adicione-a à planilha e importe o arquivo novamente."}
        </p>
      )}
      {visao === "cpc51" ? <DreCpc51 dados={dados} moeda={moeda} /> : <FinancialTable
        anos={dados.anos}
        moeda={moeda}
        analises
        baseAV={dados.dre.receitaLiquida}
        baseAVLabel="a Receita Líquida"
        rows={montarLinhasDRE(dados, visao)}
      />}
    </div>
  );
}
