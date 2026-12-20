import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Calculator } from "lucide-react";
import { PortalCard } from "@/components/saga/PortalCard";
import { ANALISE_DADOS, MODELAGEM_BASICA, ORCAMENTO } from "@/components/saga/AppSidebar";
import { NAV_VIABILIDADE } from "@/components/viabilidade/nav";
import { useSaga } from "@/lib/saga/context";
import { menusLiberados } from "@/lib/saga/etapas-iniciais";

export const Route = createFileRoute("/ferramentas")({
  head: () => ({ meta: [
    { title: "Outras Ferramentas — SAGA" }, { name: "description", content: "Explore orçamento, análises de dados, viabilidade e calculadoras do SAGA." },
    { property: "og:title", content: "Outras Ferramentas — SAGA" }, { property: "og:description", content: "Todas as ferramentas complementares em um só lugar." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }), component: Ferramentas,
});

const descricoes: Record<string, string> = {
  "/saga-mini": "Analise resultados e simule vendas de empresas de marketplaces.",
  "/modelagem-simplificada": "Construa projeções integradas com dados próprios deste módulo.",
  "/modelagem-financeira-2": "Explore a segunda ferramenta de modelagem financeira.",
  "/modelagem-simplificada-3": "Explore a terceira ferramenta de projeção simplificada.",
  "/orcamento": "Prepare o orçamento por contas e premissas de crescimento.",
  "/planejamento": "Compare previsto e realizado e acompanhe o planejamento.",
  "/orcamento/rolling": "Mantenha uma previsão rotativa dos próximos doze meses.",
  "/estatisticas": "Entenda tendências, dispersão e relações entre as variáveis.",
  "/dre-vendas": "Transforme vendas, custos e despesas em uma DRE gerencial.",
  "/fluxo-reverso": "Classifique movimentos e faça o caminho do caixa ao resultado.",
  "/ncg": "Calcule a necessidade de capital de giro e teste diferentes prazos.",
  "/volatilidade": "Meça a oscilação dos resultados e explore cenários prováveis.",
  "/pvm": "Separe os efeitos de preço, volume e mix na evolução da receita.",
  "/calculadoras/precificacao": "Forme o custo, defina o preço de venda e veja a DRE de cada produto.",
};

function Ferramentas() {
  const { empresa, modo, dados, carregado } = useSaga();
  if (!carregado) return null;
  const liberado = menusLiberados({ empresa, modo, dados });
  const grupos = [
    { titulo: "Análise de Dados", itens: ANALISE_DADOS },
    { titulo: "Orçamento e Planejamento", itens: ORCAMENTO },
    { titulo: "Modelagens independentes", itens: MODELAGEM_BASICA },
    { titulo: "Análise de Viabilidade", itens: NAV_VIABILIDADE.map(item => ({ ...item, title: item.title === "Início" ? "Visão geral da Viabilidade" : item.title })) },
    { titulo: "Calculadoras", itens: [{ title: "Simples Nacional", url: "/calculadoras/simples-nacional", icon: Calculator }, { title: "Precificação Inteligente", url: "/calculadoras/precificacao", icon: Calculator }] },
  ];
  return <div className="mx-auto max-w-6xl space-y-8">
    <div><Link to="/central" className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="h-4 w-4" />Central de trabalho</Link>
    <p className="text-xs font-semibold uppercase tracking-widest text-primary">Amplie sua análise</p>
    <h1 className="mt-2 text-3xl font-semibold">Outras Ferramentas</h1>
    <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">{liberado ? "Escolha a solução para cada necessidade. As ferramentas independentes mantêm suas próprias bases, sem substituir a modelagem do projeto." : "Conclua o cadastro e escolha o tipo de dados na Central de trabalho."}</p></div>
    {liberado && grupos.map(grupo => <section key={grupo.titulo}><h2 className="mb-4 text-xl font-semibold">{grupo.titulo}</h2><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{grupo.itens.map(item => <PortalCard key={item.url} titulo={item.title} to={item.url} icon={item.icon} descricao={descricoes[item.url] ?? (grupo.titulo === "Calculadoras" ? "Calcule o imposto, projete a alíquota e prepare o relatório do cliente." : "Compare alternativas, cenários e resultados para apoiar a decisão.")} />)}</div></section>)}
  </div>;
}