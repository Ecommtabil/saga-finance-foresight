// Catálogo único de destinos do sistema: menu lateral, busca rápida, trilha do cabeçalho,
// Central (recentes/favoritas) e a tela "Outras Ferramentas" leem daqui para nunca divergirem.
import {
  Activity, ArrowDownUp, BarChart3, Blocks, Building, Building2, Calculator, ChartNoAxesCombined, ClipboardList,
  Cog, FileSignature, FileText, FolderOpen, Gauge, Home, Landmark, LayoutDashboard, Layers, PackagePlus, Percent,
  Receipt, RefreshCw, Scale, SlidersHorizontal, Stethoscope, Store, Tags, TrendingUp, Upload, Users, Wallet, Waves, Zap,
  type LucideIcon,
} from "lucide-react";
import { etapasIniciais, type EstadoInicial } from "./etapas-iniciais";
import type { Modo } from "./types";

export type Area = "inicio" | "preparacao" | "modelagem" | "ferramentas";

export interface Destino {
  titulo: string;
  /** Nome exibido quando o projeto usa dados básicos. */
  tituloBasica?: string;
  url: string;
  icon: LucideIcon;
  area: Area;
  /** Grupo dentro da área (seções da tela Outras Ferramentas). */
  grupo?: string;
  descricao?: string;
  /** Palavras extras para a busca rápida. */
  termos?: string;
  apenasCompleta?: boolean;
  /** Destino-pai, quando a tela fica dentro de outra ferramenta. */
  pai?: string;
  /** Telas de entrada (hubs) não entram em recentes nem favoritas. */
  hub?: boolean;
}

export const GRUPOS_FERRAMENTAS = [
  "Análise de Dados", "Orçamento e Planejamento", "Modelagens independentes", "Análise de Viabilidade", "Calculadoras",
] as const;

const VIAB = "Compare alternativas, cenários e resultados para apoiar a decisão.";

export const DESTINOS: Destino[] = [
  { titulo: "Central de trabalho", url: "/central", icon: Home, area: "inicio", hub: true, termos: "inicio home painel" },

  { titulo: "1. Cadastro da Empresa", url: "/empresa", icon: Building2, area: "preparacao", termos: "empresa cnpj dados cadastrais" },
  { titulo: "2. Tipo de Dados", url: "/", icon: Layers, area: "preparacao", termos: "modo completa basica" },
  { titulo: "3. Importação", url: "/upload", icon: Upload, area: "preparacao", termos: "planilha excel upload importar" },
  { titulo: "4. Índices Econômicos", url: "/indices", icon: Percent, area: "preparacao", termos: "inflacao selic premissas" },

  { titulo: "Modelagem Financeira", url: "/modelagem", icon: ChartNoAxesCombined, area: "modelagem", hub: true },
  { titulo: "DRE", url: "/dre", icon: FileText, area: "modelagem", grupo: "Demonstrativos Financeiros", termos: "demonstracao resultado receita lucro" },
  { titulo: "Fluxo de Caixa", url: "/fluxo-caixa", icon: Waves, area: "modelagem", grupo: "Demonstrativos Financeiros", termos: "dfc caixa" },
  { titulo: "Balanço Patrimonial", tituloBasica: "Balanço Simplificado", url: "/balanco", icon: Scale, area: "modelagem", grupo: "Demonstrativos Financeiros", termos: "ativo passivo patrimonio" },
  { titulo: "Indicadores", url: "/indicadores", icon: Gauge, area: "modelagem", termos: "margem liquidez rentabilidade" },
  { titulo: "Diagnóstico", url: "/diagnostico", icon: Stethoscope, area: "modelagem", termos: "score saude financeira" },
  { titulo: "Laudo", url: "/laudo", icon: FileSignature, area: "modelagem", apenasCompleta: true, termos: "relatorio pdf" },
  { titulo: "Valuation (DCF)", url: "/valuation", icon: Calculator, area: "modelagem", apenasCompleta: true, termos: "valor empresa fluxo descontado avaliacao" },

  { titulo: "Outras Ferramentas", url: "/ferramentas", icon: Blocks, area: "ferramentas", hub: true },

  { titulo: "Estatísticas", url: "/estatisticas", icon: BarChart3, area: "ferramentas", grupo: "Análise de Dados", descricao: "Entenda tendências, dispersão e relações entre as variáveis.", termos: "correlacao media desvio" },
  { titulo: "DRE - Vendas", url: "/dre-vendas", icon: Receipt, area: "ferramentas", grupo: "Análise de Dados", descricao: "Transforme vendas, custos e despesas em uma DRE gerencial.", termos: "gerencial" },
  { titulo: "Fluxo de Caixa Reverso", url: "/fluxo-reverso", icon: ArrowDownUp, area: "ferramentas", grupo: "Análise de Dados", descricao: "Classifique movimentos e faça o caminho do caixa ao resultado.", termos: "extrato ofx banco" },
  { titulo: "Calculadora de NCG", url: "/ncg", icon: Landmark, area: "ferramentas", grupo: "Análise de Dados", descricao: "Calcule a necessidade de capital de giro e teste diferentes prazos.", termos: "capital de giro prazo" },
  { titulo: "Estudo de Volatilidade", url: "/volatilidade", icon: Activity, area: "ferramentas", grupo: "Análise de Dados", descricao: "Meça a oscilação dos resultados e explore cenários prováveis.", termos: "risco coeficiente variacao" },
  { titulo: "Análise PVM", url: "/pvm", icon: TrendingUp, area: "ferramentas", grupo: "Análise de Dados", descricao: "Separe os efeitos de preço, volume e mix na evolução da receita.", termos: "preco volume mix" },

  { titulo: "Base Zero", url: "/orcamento", icon: Wallet, area: "ferramentas", grupo: "Orçamento e Planejamento", descricao: "Prepare o orçamento por contas e premissas de crescimento.", termos: "orcamento budget" },
  { titulo: "Planejamento Orçamentário", url: "/planejamento", icon: ClipboardList, area: "ferramentas", grupo: "Orçamento e Planejamento", descricao: "Compare previsto e realizado e acompanhe o planejamento.", termos: "orcamento previsto realizado" },
  { titulo: "Rolling Forecast", url: "/orcamento/rolling", icon: RefreshCw, area: "ferramentas", grupo: "Orçamento e Planejamento", descricao: "Mantenha uma previsão rotativa dos próximos doze meses.", termos: "previsao rotativa orcamento" },

  { titulo: "Saga Mini", url: "/saga-mini", icon: Store, area: "ferramentas", grupo: "Modelagens independentes", descricao: "Analise resultados e simule vendas de empresas de marketplaces.", termos: "marketplace mercado livre shopee" },
  { titulo: "Modelagem por Premissas", url: "/modelagem-simplificada", icon: Zap, area: "ferramentas", grupo: "Modelagens independentes", descricao: "Construa projeções integradas a partir de receitas, pessoal, despesas e investimentos.", termos: "modelagem simplificada 1 projecao" },
  { titulo: "Modelos de 5 Anos", url: "/modelagem-financeira-2", icon: LayoutDashboard, area: "ferramentas", grupo: "Modelagens independentes", descricao: "Crie e gerencie modelos financeiros de cinco anos, com projeção mensal.", termos: "modelagem simplificada 2 financeira projecao" },
  { titulo: "Super Simulador", url: "/modelagem-simplificada-3", icon: SlidersHorizontal, area: "ferramentas", grupo: "Modelagens independentes", descricao: "Altere premissas e veja DRE, Balanço, Caixa e Valuation recalcularem juntos.", termos: "modelagem simplificada 3 simulacao" },

  { titulo: "Análise de Viabilidade", url: "/viabilidade", icon: Scale, area: "ferramentas", grupo: "Análise de Viabilidade", descricao: "Veja os quatro estudos disponíveis e escolha por onde começar.", termos: "vpl tir payback investimento" },
  { titulo: "Nova Linha de Produtos", url: "/viabilidade/nova-linha", icon: PackagePlus, area: "ferramentas", grupo: "Análise de Viabilidade", descricao: VIAB, pai: "/viabilidade", termos: "viabilidade" },
  { titulo: "Comprar ou Alugar", url: "/viabilidade/comprar-alugar", icon: Building, area: "ferramentas", grupo: "Análise de Viabilidade", descricao: VIAB, pai: "/viabilidade", termos: "viabilidade imovel" },
  { titulo: "Máquina: Compra vs Leasing", url: "/viabilidade/maquina-leasing", icon: Cog, area: "ferramentas", grupo: "Análise de Viabilidade", descricao: VIAB, pai: "/viabilidade", termos: "viabilidade equipamento" },
  { titulo: "Equipe Interna vs Terceirizar", url: "/viabilidade/equipe-terceirizar", icon: Users, area: "ferramentas", grupo: "Análise de Viabilidade", descricao: VIAB, pai: "/viabilidade", termos: "viabilidade terceirizacao" },
  { titulo: "Meus cenários", url: "/viabilidade/cenarios", icon: FolderOpen, area: "ferramentas", grupo: "Análise de Viabilidade", descricao: "Reabra e compare os cenários de viabilidade que você salvou.", pai: "/viabilidade", termos: "viabilidade salvos" },

  { titulo: "Simples Nacional", url: "/calculadoras/simples-nacional", icon: Calculator, area: "ferramentas", grupo: "Calculadoras", descricao: "Calcule o imposto, projete a alíquota e prepare o relatório do cliente.", termos: "das imposto aliquota anexo" },
  { titulo: "Precificação Inteligente", url: "/calculadoras/precificacao", icon: Tags, area: "ferramentas", grupo: "Calculadoras", descricao: "Forme o custo, defina o preço de venda e veja a DRE de cada produto.", termos: "preco custo margem markup" },
];

const NOME_AREA: Record<Area, string> = {
  inicio: "Central de trabalho", preparacao: "Preparação do projeto", modelagem: "Modelagem Financeira", ferramentas: "Outras Ferramentas",
};
const HUB_AREA: Record<Area, string> = { inicio: "/central", preparacao: "/central", modelagem: "/modelagem", ferramentas: "/ferramentas" };

export function tituloDe(d: Destino, modo: Modo | null): string {
  return modo === "basica" && d.tituloBasica ? d.tituloBasica : d.titulo;
}

export function destinoPorUrl(url: string): Destino | undefined {
  return DESTINOS.find((d) => d.url === url);
}

/** Destino da tela aberta: o endereço mais específico vence, então só um item fica marcado no menu. */
export function destinoDaRota(pathname: string): Destino | undefined {
  const caminho = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  let melhor: Destino | undefined;
  for (const d of DESTINOS) {
    const casa = d.url === "/" ? caminho === "/" : caminho === d.url || caminho.startsWith(`${d.url}/`);
    if (casa && (!melhor || d.url.length > melhor.url.length)) melhor = d;
  }
  return melhor;
}

export interface Migalha { titulo: string; url: string }

/** Caminho até a tela aberta (sem o nome do projeto), do mais geral ao mais específico. */
export function trilha(pathname: string, modo: Modo | null = null): Migalha[] {
  const d = destinoDaRota(pathname);
  if (!d) return [];
  const atual = { titulo: tituloDe(d, modo), url: d.url };
  if (d.hub) return [atual];
  const partes: Migalha[] = [{ titulo: NOME_AREA[d.area], url: HUB_AREA[d.area] }];
  const pai = d.pai ? destinoPorUrl(d.pai) : undefined;
  if (pai) partes.push({ titulo: pai.titulo, url: pai.url });
  return [...partes, atual];
}

/** Destinos que o usuário pode abrir agora, conforme o tipo de dados e a liberação dos menus. */
export function destinosDisponiveis(modo: Modo | null, liberado: boolean): Destino[] {
  return DESTINOS.filter((d) => {
    if (d.area === "inicio" || d.area === "preparacao") return true;
    if (!liberado) return false;
    return d.apenasCompleta ? modo === "completa" : true;
  });
}

export const LIMITE_RECENTES = 6;

/** Coloca a tela visitada no topo dos recentes, sem repetir e sem hubs. */
export function registrarVisita(recentes: string[], url: string): string[] {
  const d = destinoPorUrl(url);
  if (!d || d.hub || d.area === "preparacao") return recentes;
  return [url, ...recentes.filter((u) => u !== url)].slice(0, LIMITE_RECENTES);
}

export function alternarFavorito(favoritos: string[], url: string): string[] {
  const d = destinoPorUrl(url);
  if (!d || d.hub) return favoritos;
  return favoritos.includes(url) ? favoritos.filter((u) => u !== url) : [...favoritos, url];
}

export interface ProximaAcao { titulo: string; descricao: string; url: string }

/** Próximo passo recomendado: a primeira etapa pendente ou, com tudo pronto, a modelagem. */
export function proximaAcao(e: EstadoInicial): ProximaAcao {
  const pendente = etapasIniciais(e).find((x) => !x.concluida);
  if (pendente) return { titulo: `Etapa ${pendente.numero}: ${pendente.titulo}`, descricao: pendente.descricao, url: pendente.url };
  return { titulo: "Explorar a Modelagem Financeira", descricao: "Os dados estão prontos: veja demonstrativos, indicadores e diagnóstico.", url: "/modelagem" };
}

/** Texto sem acentos e em minúsculas, para a busca encontrar "precificacao" e "Precificação". */
export function semAcento(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function textoDeBusca(d: Destino, modo: Modo | null = null): string {
  return semAcento([tituloDe(d, modo), d.titulo, d.grupo, NOME_AREA[d.area], d.termos].filter(Boolean).join(" "));
}
