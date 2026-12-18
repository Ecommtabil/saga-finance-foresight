import { createFileRoute } from "@tanstack/react-router";
import { Building2, Layers, Upload, Percent, ChartNoAxesCombined, Blocks, Check } from "lucide-react";
import { useSaga } from "@/lib/saga/context";
import { etapasIniciais, menusLiberados } from "@/lib/saga/etapas-iniciais";
import { PortalCard } from "@/components/saga/PortalCard";

export const Route = createFileRoute("/central")({
  head: () => ({ meta: [
    { title: "Central de trabalho — SAGA" },
    { name: "description", content: "Organize a empresa, escolha os dados e acesse análises financeiras e ferramentas." },
    { property: "og:title", content: "Central de trabalho — SAGA" },
    { property: "og:description", content: "Seu projeto, do cadastro às análises financeiras." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Central,
});

function Central() {
  const { empresa, modo, dados, carregado } = useSaga();
  if (!carregado) return null;
  const etapas = etapasIniciais({ empresa, modo, dados });
  const liberado = menusLiberados({ empresa, modo, dados });
  const icones = [Building2, Layers, Upload, Percent];
  const concluidas = etapas.filter(e => e.concluida).length;
  return <div className="mx-auto max-w-6xl space-y-8">
    <section className="relative overflow-hidden rounded-3xl bg-primary p-6 text-primary-foreground sm:p-10">
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full border-[40px] border-primary-foreground/5" />
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary-foreground/70">Seu espaço de análise</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{empresa?.nome || "Vamos preparar seu projeto"}</h1>
      <p className="mt-4 max-w-xl text-sm leading-relaxed text-primary-foreground/80">Comece pela empresa, escolha o tipo de dados e importe sua planilha. Depois, explore as análises e ferramentas do SAGA.</p>
      <div className="mt-6 flex items-center gap-3 text-sm"><Check className="h-4 w-4" />{concluidas} de 4 etapas concluídas</div>
      <div className="mt-3 h-1.5 max-w-md overflow-hidden rounded-full bg-primary-foreground/15"><div className="h-full rounded-full bg-primary-foreground motion-safe:transition-all" style={{ width: `${concluidas * 25}%` }} /></div>
    </section>
    <section aria-labelledby="preparacao-titulo">
      <div className="mb-5"><h2 id="preparacao-titulo" className="text-xl font-semibold">Prepare sua análise</h2><p className="mt-1 text-sm text-muted-foreground">Quatro passos, na ordem certa. Você pode voltar para revisar.</p></div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{etapas.map((e, i) => <PortalCard key={e.url} titulo={e.titulo} descricao={e.liberada ? e.descricao : "Conclua a etapa anterior para continuar."} to={e.url} icon={icones[i] ?? Building2} bloqueado={!e.liberada} etiqueta={`0${e.numero} · ${e.concluida ? "Concluída" : "Etapa"}`} />)}</div>
    </section>
    <section aria-labelledby="explorar-titulo">
      <h2 id="explorar-titulo" className="mb-2 text-xl font-semibold">O que você quer fazer?</h2>
      <p className="mb-5 text-sm text-muted-foreground">{liberado ? "Sua modelagem acompanha o tipo de dados escolhido. As demais soluções ficam reunidas em Outras Ferramentas." : "Escolha o tipo de dados para liberar estes dois espaços."}</p>
      <div className="grid gap-5 md:grid-cols-2">
        <PortalCard titulo="Modelagem Financeira" descricao="DRE, Balanço, Fluxo de Caixa, Indicadores e Diagnóstico. Na completa, também Laudo e Valuation." to="/modelagem" icon={ChartNoAxesCombined} destaque bloqueado={!liberado} etiqueta={modo === "completa" ? "Completa" : modo === "basica" ? "Básica" : "Seu modelo de análise"} />
        <PortalCard titulo="Outras Ferramentas" descricao="Orçamento, estatísticas, NCG, volatilidade, PVM, viabilidade, calculadoras e modelagens independentes." to="/ferramentas" icon={Blocks} bloqueado={!liberado} etiqueta="Mais possibilidades" />
      </div>
    </section>
  </div>;
}