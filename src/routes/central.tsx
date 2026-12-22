import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Building2, Layers, Upload, Percent, ChartNoAxesCombined, Blocks, Check, History, Sparkles, Star } from "lucide-react";
import { useSaga } from "@/lib/saga/context";
import { etapasIniciais, menusLiberados } from "@/lib/saga/etapas-iniciais";
import { PortalCard } from "@/components/saga/PortalCard";
import { destinoPorUrl, destinosDisponiveis, proximaAcao, tituloDe, type Destino } from "@/lib/saga/navegacao";
import { useNavegacao } from "@/lib/saga/navegacao-store";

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
  const recentes = useNavegacao((s) => s.recentes);
  const favoritos = useNavegacao((s) => s.favoritos);
  if (!carregado) return null;
  const etapas = etapasIniciais({ empresa, modo, dados });
  const liberado = menusLiberados({ empresa, modo, dados });
  const icones = [Building2, Layers, Upload, Percent];
  const concluidas = etapas.filter(e => e.concluida).length;
  const disponiveis = destinosDisponiveis(modo, liberado);
  const abriveis = (urls: string[]) => urls.map(destinoPorUrl).filter((d): d is Destino => d !== undefined && disponiveis.includes(d));
  const ultimas = abriveis(recentes);
  const fixas = abriveis(favoritos);
  const ultima = ultimas[0];
  const proxima = proximaAcao({ empresa, modo, dados });
  const atalho = "group flex min-w-0 items-center gap-4 rounded-2xl border bg-card p-5 shadow-sm hover:border-primary/40 hover:shadow-md motion-safe:transition-all focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring";
  const ficha = "inline-flex max-w-full items-center gap-2 rounded-full border bg-card px-3.5 py-2 text-sm hover:border-primary/40 hover:text-primary motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
  return <div className="mx-auto max-w-6xl space-y-8">
    <section className="relative overflow-hidden rounded-3xl bg-primary p-6 text-primary-foreground sm:p-10">
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full border-[40px] border-primary-foreground/5" />
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary-foreground/70">Seu espaço de análise</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{empresa?.nome || "Vamos preparar seu projeto"}</h1>
      <p className="mt-4 max-w-xl text-sm leading-relaxed text-primary-foreground/80">Comece pela empresa, escolha o tipo de dados e importe sua planilha. Depois, explore as análises e ferramentas do SAGA.</p>
      <div className="mt-6 flex items-center gap-3 text-sm"><Check className="h-4 w-4" />{concluidas} de 4 etapas concluídas</div>
      <div className="mt-3 h-1.5 max-w-md overflow-hidden rounded-full bg-primary-foreground/15"><div className="h-full rounded-full bg-primary-foreground motion-safe:transition-all" style={{ width: `${concluidas * 25}%` }} /></div>
    </section>
    <section aria-labelledby="continuar-titulo" className="space-y-5">
      <h2 id="continuar-titulo" className="text-xl font-semibold">Continue seu trabalho</h2>
      <div className="grid gap-4 md:grid-cols-2">
        {ultima && <Link to={ultima.url} className={atalho}>
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary"><ultima.icon className="h-6 w-6" /></span>
          <span className="min-w-0 flex-1"><span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-muted-foreground"><History className="h-3.5 w-3.5" />Continuar de onde parei</span><span className="mt-1 block truncate text-lg font-semibold">{tituloDe(ultima, modo)}</span></span>
          <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground motion-safe:transition-transform motion-safe:group-hover:translate-x-1" />
        </Link>}
        <Link to={proxima.url} className={atalho}>
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Sparkles className="h-6 w-6" /></span>
          <span className="min-w-0 flex-1"><span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Próxima ação recomendada</span><span className="mt-1 block truncate text-lg font-semibold">{proxima.titulo}</span><span className="block truncate text-sm text-muted-foreground">{proxima.descricao}</span></span>
          <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground motion-safe:transition-transform motion-safe:group-hover:translate-x-1" />
        </Link>
      </div>
      {liberado && <div className="grid gap-5 md:grid-cols-2">
        <div><h3 className="mb-3 flex items-center gap-2 text-sm font-semibold"><Star className="h-4 w-4 text-primary" />Favoritas</h3>
          {fixas.length > 0 ? <ul className="flex flex-wrap gap-2">{fixas.map(d => <li key={d.url} className="min-w-0"><Link to={d.url} className={ficha}><d.icon className="h-4 w-4 shrink-0" /><span className="truncate">{tituloDe(d, modo)}</span></Link></li>)}</ul>
            : <p className="text-sm text-muted-foreground">Marque a estrela de uma ferramenta em <Link to="/ferramentas" className="font-medium text-primary underline-offset-4 hover:underline">Outras Ferramentas</Link> para fixá-la aqui.</p>}</div>
        <div><h3 className="mb-3 flex items-center gap-2 text-sm font-semibold"><History className="h-4 w-4 text-primary" />Acessadas recentemente</h3>
          {ultimas.length > 0 ? <ul className="flex flex-wrap gap-2">{ultimas.map(d => <li key={d.url} className="min-w-0"><Link to={d.url} className={ficha}><d.icon className="h-4 w-4 shrink-0" /><span className="truncate">{tituloDe(d, modo)}</span></Link></li>)}</ul>
            : <p className="text-sm text-muted-foreground">As telas que você abrir neste projeto aparecem aqui.</p>}</div>
      </div>}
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