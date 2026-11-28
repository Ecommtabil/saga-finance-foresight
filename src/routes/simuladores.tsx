import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/saga/PageHeader";
import { EmptyState } from "@/components/saga/EmptyState";
import { SimuladoresValuation } from "@/components/saga/SimuladoresValuation";
import { useSaga } from "@/lib/saga/context";

export const Route = createFileRoute("/simuladores")({
  head: () => ({
    meta: [
      { title: "Simuladores — SAGA" },
      { name: "description", content: "Simule cenários alterando WACC, g, crescimento e margem operacional." },
      { property: "og:title", content: "Simuladores — SAGA" },
      { property: "og:description", content: "Análise de cenários em tempo real." },
    ],
  }),
  component: SimPage,
});

function SimPage() {
  const { dados, empresa } = useSaga();
  const moeda = empresa?.moeda ?? "R$";

  if (!dados) return <><PageHeader titulo="Simuladores" /><EmptyState titulo="Simuladores indisponíveis" /></>;

  return (
    <div className="space-y-6">
      <PageHeader titulo="Simuladores" subtitulo="Ajuste as premissas e veja o impacto no Equity Value em tempo real." />
      <SimuladoresValuation dados={dados} moeda={moeda} />
    </div>
  );
}
