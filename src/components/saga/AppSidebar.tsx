import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronRight, ListChecks, Search } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useSaga } from "@/lib/saga/context";
import logo from "@/assets/ecommtabil-logo.png.asset.json";
import simbolo from "@/assets/ecommtabil-simbolo.png.asset.json";
import { etapasIniciais, menusLiberados } from "@/lib/saga/etapas-iniciais";
import { destinoDaRota, destinoPorUrl, destinosDisponiveis, tituloDe, type Destino } from "@/lib/saga/navegacao";
import { useNavegacao } from "@/lib/saga/navegacao-store";

const SETA = "h-4 w-4 motion-safe:transition-transform";

/** Menu lateral curto: Central, preparação, modelagem do projeto, Outras Ferramentas e favoritas. */
export function AppSidebar() {
  const { modo, empresa, dados } = useSaga();
  const estado = { empresa, modo, dados };
  const liberado = menusLiberados(estado);
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const atual = destinoDaRota(pathname);
  const { setOpenMobile } = useSidebar();
  const definirBusca = useNavegacao((s) => s.definirBusca);
  const favoritos = useNavegacao((s) => s.favoritos);

  // No celular, o menu fecha sozinho ao trocar de tela.
  useEffect(() => { setOpenMobile(false); }, [pathname, setOpenMobile]);

  const etapas = etapasIniciais(estado);
  const concluidas = etapas.filter((e) => e.concluida).length;
  const disponiveis = destinosDisponiveis(modo, liberado);
  const prep = disponiveis.filter((d) => d.area === "preparacao");
  const modelagem = disponiveis.filter((d) => d.area === "modelagem" && !d.hub);
  const favoritas = favoritos.map(destinoPorUrl).filter((d): d is Destino => Boolean(d) && disponiveis.includes(d as Destino));

  // A escolha manual do usuário vale até ele mudar de área.
  const [prepManual, setPrepManual] = useState<boolean | null>(null);
  const [modManual, setModManual] = useState<boolean | null>(null);
  const prepAberta = prepManual ?? (concluidas < etapas.length || atual?.area === "preparacao");
  const modAberta = modManual ?? atual?.area === "modelagem";
  const ativo = (url: string) => atual?.url === url;

  const subItens = (itens: Destino[]) => (
    <SidebarMenuSub>
      {itens.map((d) => (
        <SidebarMenuSubItem key={d.url}>
          <SidebarMenuSubButton asChild isActive={ativo(d.url)}>
            <Link to={d.url}><d.icon className="h-4 w-4" /><span>{tituloDe(d, modo)}</span></Link>
          </SidebarMenuSubButton>
        </SidebarMenuSubItem>
      ))}
    </SidebarMenuSub>
  );

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border px-4 py-4 group-data-[collapsible=icon]:px-2">
        <div className="flex flex-col items-center gap-3">
          <img src={logo.url} alt="Ecommtabil" width={327} height={190} className="h-auto w-36 object-contain group-data-[collapsible=icon]:hidden" />
          <img src={simbolo.url} alt="Ecommtabil" width={144} height={133} className="hidden h-8 w-8 object-contain group-data-[collapsible=icon]:block" />
          <div className="flex flex-col items-center leading-tight group-data-[collapsible=icon]:hidden">
            <span className="text-sm font-semibold tracking-tight">SAGA</span>
            <span className="text-[10px] uppercase text-sidebar-foreground/70">
              {modo === "completa" ? "Contab. Completa" : modo === "basica" ? "Dados Básicos" : "Sem modo"}
            </span>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton tooltip="Buscar ferramentas e análises" onClick={() => { setOpenMobile(false); definirBusca(true); }}>
                  <Search className="h-4 w-4" /><span>Buscar</span>
                </SidebarMenuButton>
                <SidebarMenuBadge className="text-[10px] text-sidebar-foreground/60">Ctrl K</SidebarMenuBadge>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={ativo("/central")} tooltip="Central de trabalho">
                  <Link to="/central"><HomeIcone /><span>Central de trabalho</span></Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <Collapsible open={prepAberta} onOpenChange={setPrepManual}>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton tooltip="Preparação do projeto" isActive={atual?.area === "preparacao" && !prepAberta}>
                      <ListChecks className="h-4 w-4" />
                      <span>Preparação do projeto</span>
                      <span className="ml-auto text-xs tabular-nums text-sidebar-foreground/60">{concluidas}/{etapas.length}</span>
                      <ChevronRight className={`${SETA} ${prepAberta ? "rotate-90" : ""}`} />
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleContent>{subItens(prep)}</CollapsibleContent>
                </Collapsible>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {liberado && (
          <SidebarGroup>
            <SidebarGroupLabel>Espaços de trabalho</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <Collapsible open={modAberta} onOpenChange={setModManual}>
                    <SidebarMenuButton asChild isActive={ativo("/modelagem") || (atual?.area === "modelagem" && !modAberta)} tooltip="Modelagem Financeira">
                      <Link to="/modelagem"><ModelagemIcone /><span>Modelagem Financeira</span></Link>
                    </SidebarMenuButton>
                    <CollapsibleTrigger asChild>
                      <SidebarMenuAction aria-label={modAberta ? "Recolher Modelagem Financeira" : "Expandir Modelagem Financeira"}>
                        <ChevronRight className={`${SETA} ${modAberta ? "rotate-90" : ""}`} />
                      </SidebarMenuAction>
                    </CollapsibleTrigger>
                    <CollapsibleContent>{subItens(modelagem)}</CollapsibleContent>
                  </Collapsible>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={atual?.area === "ferramentas"} tooltip="Outras Ferramentas">
                    <Link to="/ferramentas"><FerramentasIcone /><span>Outras Ferramentas</span></Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
        {favoritas.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Favoritas</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {favoritas.map((d) => (
                  <SidebarMenuItem key={d.url}>
                    <SidebarMenuButton asChild isActive={ativo(d.url)} tooltip={tituloDe(d, modo)}>
                      <Link to={d.url}><d.icon className="h-4 w-4" /><span>{tituloDe(d, modo)}</span></Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>
    </Sidebar>
  );
}

function icone(url: string) {
  const Icone = destinoPorUrl(url)?.icon ?? ListChecks;
  return <Icone className="h-4 w-4" />;
}
const HomeIcone = () => icone("/central");
const ModelagemIcone = () => icone("/modelagem");
const FerramentasIcone = () => icone("/ferramentas");
