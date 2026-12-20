import { Link, useRouterState } from "@tanstack/react-router";
import {
  Home,
  Building2,
  Upload,
  FileText,
  Scale,
  Waves,
  Gauge,
  Percent,
  Calculator,
  BarChart3,
  Stethoscope,
  FileSignature,
  ChevronRight,
  LayoutDashboard,
  ArrowDownUp,
  Receipt,
  Zap,
  Wallet,
  ClipboardList,
  Landmark,
  Activity,
  TrendingUp,

  Store,
  Blocks,
  type LucideIcon,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useSaga } from "@/lib/saga/context";
import { NAV_VIABILIDADE } from "@/components/viabilidade/nav";
import logo from "@/assets/ecommtabil-logo.png.asset.json";
import simbolo from "@/assets/ecommtabil-simbolo.png.asset.json";
import { modelagemVisivel } from "@/lib/saga/modelagem-menu";
import { menusLiberados } from "@/lib/saga/etapas-iniciais";

type SubItem = { title: string; url: string; icon: LucideIcon; apenasCompleta?: boolean };
type MenuItem = SubItem & { children?: SubItem[] };

const PRINCIPAL: SubItem[] = [
  { title: "Central de trabalho", url: "/central", icon: Home },
  { title: "1. Cadastro da Empresa", url: "/empresa", icon: Building2 },
  { title: "2. Tipo de Dados", url: "/", icon: Home },
  { title: "3. Importação", url: "/upload", icon: Upload },
  { title: "4. Índices Econômicos", url: "/indices", icon: Percent },
];

const MODELAGEM: MenuItem[] = [
  {
    title: "3 Stats",
    url: "#",
    icon: LayoutDashboard,
    children: [
      { title: "DRE", url: "/dre", icon: FileText, apenasCompleta: false },
      { title: "Fluxo de Caixa", url: "/fluxo-caixa", icon: Waves, apenasCompleta: false },
      { title: "Balanço Patrimonial", url: "/balanco", icon: Scale, apenasCompleta: false },
    ],
  },
  { title: "Indicadores", url: "/indicadores", icon: Gauge, apenasCompleta: false },
  { title: "Diagnóstico", url: "/diagnostico", icon: Stethoscope, apenasCompleta: true },
  { title: "Laudo", url: "/laudo", icon: FileSignature, apenasCompleta: true },
  { title: "Valuation (DCF)", url: "/valuation", icon: Calculator, apenasCompleta: true },
];

/** Análises adaptadas aos dados básicos (DRE + caixa, dívida e PL). */
const ANALISES_BASICAS: MenuItem[] = [
  {
    title: "3 Stats",
    url: "#",
    icon: LayoutDashboard,
    children: [
      { title: "DRE", url: "/dre", icon: FileText },
      { title: "Fluxo de Caixa", url: "/fluxo-caixa", icon: Waves },
      { title: "Balanço Simplificado", url: "/balanco", icon: Scale },
    ],
  },
  { title: "Indicadores", url: "/indicadores", icon: Gauge },
  { title: "Diagnóstico", url: "/diagnostico", icon: Stethoscope },
];

export const MODELAGEM_BASICA: SubItem[] = [
  { title: "Saga Mini", url: "/saga-mini", icon: Store, apenasCompleta: false },
  { title: "Modelagem Simplificada 1", url: "/modelagem-simplificada", icon: Zap, apenasCompleta: false },
  { title: "Modelagem Simplificada 2", url: "/modelagem-financeira-2", icon: LayoutDashboard, apenasCompleta: false },
  { title: "Modelagem Simplificada 3", url: "/modelagem-simplificada-3", icon: Calculator, apenasCompleta: false },
];

export const ORCAMENTO: SubItem[] = [
  { title: "Base Zero", url: "/orcamento", icon: Wallet, apenasCompleta: false },
  { title: "Planejamento Orçamentário", url: "/planejamento", icon: ClipboardList, apenasCompleta: false },
  { title: "Rolling Forecast", url: "/orcamento/rolling", icon: Wallet, apenasCompleta: false },
];


export const ANALISE_DADOS: SubItem[] = [
  { title: "Estatísticas", url: "/estatisticas", icon: BarChart3, apenasCompleta: false },
  { title: "DRE - Vendas", url: "/dre-vendas", icon: Receipt, apenasCompleta: false },
  { title: "Fluxo de Caixa Reverso", url: "/fluxo-reverso", icon: ArrowDownUp, apenasCompleta: false },
  { title: "Calculadora de NCG", url: "/ncg", icon: Landmark, apenasCompleta: false },
  { title: "Estudo de Volatilidade", url: "/volatilidade", icon: Activity, apenasCompleta: false },
  { title: "Análise PVM", url: "/pvm", icon: TrendingUp, apenasCompleta: false },
];


function filterItems<T extends { apenasCompleta?: boolean }>(items: T[], modo: string | null): T[] {
  return items.filter((i) => (i.apenasCompleta ? modo === "completa" : true));
}

function MenuLink({ item, active }: { item: SubItem; active: boolean }) {
  return (
    <SidebarMenuButton asChild isActive={active} tooltip={item.title}>
      <Link to={item.url}>
        <item.icon className="h-4 w-4" />
        <span>{item.title}</span>
      </Link>
    </SidebarMenuButton>
  );
}

export function AppSidebar() {
  const { modo, empresa, dados } = useSaga();
  const liberado = menusLiberados({ empresa, modo, dados });
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const isActive = (u: string) => pathname === u;

  const modelagemItems = MODELAGEM.map((item) => ({
    ...item,
    children: item.children ? filterItems(item.children, modo) : undefined,
  })).filter((item) => {
    if (item.children) return item.children.length > 0;
    return item.apenasCompleta ? modo === "completa" : true;
  });

  const analiseDadosItems = filterItems(ANALISE_DADOS, modo);

  const renderItens = (itens: MenuItem[]) =>
    itens.map((item) => {
                  if (item.children && item.children.length > 0) {
                    const open = item.children.some((child) => isActive(child.url));
                    return (
                      <SidebarMenuItem key={item.title}>
                        <Collapsible defaultOpen={open}>
                          <CollapsibleTrigger asChild>
                            <SidebarMenuButton>
                              <item.icon className="h-4 w-4" />
                              <span>{item.title}</span>
                              <ChevronRight className="ml-auto h-4 w-4 transition-transform group-data-[state=open]/collapsible:rotate-90" />
                            </SidebarMenuButton>
                          </CollapsibleTrigger>
                          <CollapsibleContent>
                            <SidebarMenuSub>
                              {item.children.map((child) => (
                                <SidebarMenuSubItem key={child.url}>
                                  <SidebarMenuSubButton asChild isActive={isActive(child.url)}>
                                    <Link to={child.url}>
                                      <child.icon className="h-4 w-4" />
                                      <span>{child.title}</span>
                                    </Link>
                                  </SidebarMenuSubButton>
                                </SidebarMenuSubItem>
                              ))}
                            </SidebarMenuSub>
                          </CollapsibleContent>
                        </Collapsible>
                      </SidebarMenuItem>
                    );
                  }
                  return (
                    <SidebarMenuItem key={item.url}>
                      <MenuLink item={item} active={isActive(item.url)} />
                    </SidebarMenuItem>
                  );
                });

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border px-4 py-4 group-data-[collapsible=icon]:px-2">
        <div className="flex flex-col items-center gap-3">
          <img src={logo.url} alt="Ecommtabil" width={327} height={190} className="h-auto w-36 object-contain group-data-[collapsible=icon]:hidden" />
          <img src={simbolo.url} alt="Ecommtabil" width={144} height={133} className="hidden h-8 w-8 object-contain group-data-[collapsible=icon]:block" />
          <div className="flex flex-col items-center leading-tight group-data-[collapsible=icon]:hidden">
            <span className="text-sm font-semibold tracking-tight">SAGA</span>
            <span className="text-[10px] uppercase text-sidebar-foreground/70">
              {modo === "completa"
                ? "Contab. Completa"
                : modo === "basica"
                  ? "Dados Básicos"
                  : "Sem modo"}
            </span>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Início</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {PRINCIPAL.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <MenuLink item={item} active={isActive(item.url)} />
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {liberado && (<>
        <SidebarGroup>
          <SidebarGroupLabel>Espaços de trabalho</SidebarGroupLabel>
          <SidebarGroupContent><SidebarMenu>
            <SidebarMenuItem><MenuLink item={{ title: "Modelagem Financeira", url: "/modelagem", icon: TrendingUp }} active={isActive("/modelagem")} /></SidebarMenuItem>
            <SidebarMenuItem><MenuLink item={{ title: "Outras Ferramentas", url: "/ferramentas", icon: Blocks }} active={isActive("/ferramentas")} /></SidebarMenuItem>
          </SidebarMenu></SidebarGroupContent>
        </SidebarGroup>
        {modelagemVisivel("completa", modo) && (
          <SidebarGroup>
            <SidebarGroupLabel>Modelagem Financeira Completa</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {renderItens(modelagemItems)}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
        {modelagemVisivel("basica", modo) && (
          <SidebarGroup>
            <SidebarGroupLabel>Modelagem Financeira Básica</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {renderItens(ANALISES_BASICAS)}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
        <Collapsible defaultOpen={pathname === "/ferramentas" || [...MODELAGEM_BASICA, ...ORCAMENTO, ...ANALISE_DADOS, ...NAV_VIABILIDADE].some(item => pathname.startsWith(item.url)) || pathname.startsWith("/calculadoras")}>
          <SidebarGroup>
            <CollapsibleTrigger asChild><SidebarMenuButton tooltip="Outras Ferramentas"><Blocks className="h-4 w-4" /><span>Outras Ferramentas</span><ChevronRight className="ml-auto h-4 w-4" /></SidebarMenuButton></CollapsibleTrigger>
          </SidebarGroup>
          <CollapsibleContent>
        <SidebarGroup>
          <SidebarGroupLabel>Modelagens independentes</SidebarGroupLabel>
          <SidebarGroupContent><SidebarMenu>{MODELAGEM_BASICA.map(item => <SidebarMenuItem key={item.url}><MenuLink item={item} active={isActive(item.url)} /></SidebarMenuItem>)}</SidebarMenu></SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Orçamento</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {ORCAMENTO.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <MenuLink item={item} active={pathname.startsWith(item.url)} />
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Análise de Dados</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {analiseDadosItems.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <MenuLink item={item} active={isActive(item.url)} />
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Análise de Viabilidade</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV_VIABILIDADE.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <MenuLink item={item} active={isActive(item.url)} />
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Calculadoras</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <MenuLink item={{ title: "Simples Nacional", url: "/calculadoras/simples-nacional", icon: Calculator }} active={pathname.startsWith("/calculadoras") && !pathname.startsWith("/calculadoras/precificacao")} />
              </SidebarMenuItem>
              <SidebarMenuItem>
                <MenuLink item={{ title: "Precificação Inteligente", url: "/calculadoras/precificacao", icon: Calculator }} active={pathname.startsWith("/calculadoras/precificacao")} />
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
          </CollapsibleContent>
        </Collapsible>
        </>)}
      </SidebarContent>
    </Sidebar>
  );
}
