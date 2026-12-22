import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { PortalCard } from "@/components/saga/PortalCard";
import { useSaga } from "@/lib/saga/context";
import { menusLiberados } from "@/lib/saga/etapas-iniciais";
import { DESTINOS, GRUPOS_FERRAMENTAS } from "@/lib/saga/navegacao";
import { useNavegacao } from "@/lib/saga/navegacao-store";

export const Route = createFileRoute("/ferramentas")({
  head: () => ({ meta: [
    { title: "Outras Ferramentas — SAGA" }, { name: "description", content: "Explore orçamento, análises de dados, viabilidade e calculadoras do SAGA." },
    { property: "og:title", content: "Outras Ferramentas — SAGA" }, { property: "og:description", content: "Todas as ferramentas complementares em um só lugar." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }), component: Ferramentas,
});

function Ferramentas() {
  const { empresa, modo, dados, carregado } = useSaga();
  const favoritos = useNavegacao((s) => s.favoritos);
  const favoritar = useNavegacao((s) => s.favoritar);
  if (!carregado) return null;
  const liberado = menusLiberados({ empresa, modo, dados });
  const grupos = GRUPOS_FERRAMENTAS.map((titulo) => ({ titulo, itens: DESTINOS.filter((d) => d.area === "ferramentas" && d.grupo === titulo) }));
  return <div className="mx-auto max-w-6xl space-y-8">
    <div><Link to="/central" className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="h-4 w-4" />Central de trabalho</Link>
    <p className="text-xs font-semibold uppercase tracking-widest text-primary">Amplie sua análise</p>
    <h1 className="mt-2 text-3xl font-semibold">Outras Ferramentas</h1>
    <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">{liberado ? "Escolha a solução para cada necessidade e marque a estrela nas que você mais usa: elas ficam fixas no menu e na Central. As ferramentas independentes mantêm suas próprias bases, sem substituir a modelagem do projeto." : "Conclua o cadastro e escolha o tipo de dados na Central de trabalho."}</p></div>
    {liberado && grupos.map(grupo => <section key={grupo.titulo}><h2 className="mb-4 text-xl font-semibold">{grupo.titulo}</h2><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{grupo.itens.map(item => <PortalCard key={item.url} titulo={item.titulo} to={item.url} icon={item.icon} descricao={item.descricao ?? ""} favorito={favoritos.includes(item.url)} aoFavoritar={() => favoritar(item.url)} />)}</div></section>)}
  </div>;
}
