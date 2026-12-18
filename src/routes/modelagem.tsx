import { createFileRoute, Link } from "@tanstack/react-router";
import { FileText, Waves, Scale, Gauge, Stethoscope, FileSignature, Calculator, ArrowLeft } from "lucide-react";
import { useSaga } from "@/lib/saga/context";
import { menusLiberados } from "@/lib/saga/etapas-iniciais";
import { PortalCard } from "@/components/saga/PortalCard";

export const Route = createFileRoute("/modelagem")({
  head: () => ({ meta: [
    { title: "Modelagem Financeira — SAGA" }, { name: "description", content: "Demonstrativos e análises adaptados à modelagem completa ou básica da empresa." },
    { property: "og:title", content: "Modelagem Financeira — SAGA" }, { property: "og:description", content: "Escolha a análise financeira da empresa." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }), component: Modelagem,
});

function Modelagem() {
  const { empresa, modo, dados, carregado } = useSaga();
  if (!carregado) return null;
  const liberado = menusLiberados({ empresa, modo, dados });
  const itens = [
    { titulo: "DRE", descricao: "Entenda receitas, custos, despesas e o resultado da empresa.", to: "/dre", icon: FileText },
    { titulo: modo === "basica" ? "Balanço Simplificado" : "Balanço Patrimonial", descricao: modo === "basica" ? "Acompanhe caixa, dívida e patrimônio, sem inventar contas não informadas." : "Veja ativos, obrigações e patrimônio ao longo dos anos.", to: "/balanco", icon: Scale },
    { titulo: "Fluxo de Caixa", descricao: "Entenda como o dinheiro entra, sai e varia entre os períodos.", to: "/fluxo-caixa", icon: Waves },
    { titulo: "Indicadores", descricao: "Acompanhe os números que explicam o desempenho da empresa.", to: "/indicadores", icon: Gauge },
    { titulo: "Diagnóstico", descricao: modo === "basica" ? "Leia o diagnóstico com os oito indicadores compatíveis com os dados básicos." : "Identifique pontos fortes e de atenção com referências ajustáveis.", to: "/diagnostico", icon: Stethoscope },
    ...(modo === "completa" ? [
      { titulo: "Laudo", descricao: "Prepare um relatório personalizado para apresentar ao empresário.", to: "/laudo", icon: FileSignature },
      { titulo: "Valuation (DCF)", descricao: "Explore o valor da empresa, o passo a passo e as simulações.", to: "/valuation", icon: Calculator },
    ] : []),
  ];
  return <div className="mx-auto max-w-6xl">
    <Link to="/central" className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="h-4 w-4" />Central de trabalho</Link>
    <p className="text-xs font-semibold uppercase tracking-widest text-primary">{empresa?.nome || "Seu projeto"}</p>
    <h1 className="mt-2 text-3xl font-semibold">Modelagem Financeira{modo ? ` ${modo === "completa" ? "Completa" : "Básica"}` : ""}</h1>
    <p className="mb-8 mt-3 text-sm text-muted-foreground">{liberado ? "Escolha uma análise. Todas usam o tipo de dados selecionado para este projeto." : "Conclua o cadastro e escolha o tipo de dados na Central de trabalho."}</p>
    {liberado && <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{itens.map(item => <PortalCard key={item.to} {...item} />)}</div>}
  </div>;
}