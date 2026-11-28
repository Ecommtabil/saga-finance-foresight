import { createFileRoute } from "@tanstack/react-router";
import { DcfExplicado } from "@/components/saga/DcfExplicado";
export const Route = createFileRoute("/dcf-explicado")({
  head: () => ({
    meta: [
      { title: "DCF Explicado — SAGA" },
      { name: "description", content: "Entenda passo a passo o método de Fluxo de Caixa Descontado e como WACC, g e margem operacional impactam o Enterprise Value e o Equity Value." },
      { property: "og:title", content: "DCF Explicado — SAGA" },
      { property: "og:description", content: "Tutorial interativo do Valuation por DCF." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <DcfExplicado />,
});

