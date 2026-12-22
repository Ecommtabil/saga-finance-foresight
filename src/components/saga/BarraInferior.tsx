import { Link } from "@tanstack/react-router";
import { Blocks, ChartNoAxesCombined, Home, Search } from "lucide-react";
import { useSaga } from "@/lib/saga/context";
import { menusLiberados } from "@/lib/saga/etapas-iniciais";
import { destinoDaRota } from "@/lib/saga/navegacao";
import { useNavegacao } from "@/lib/saga/navegacao-store";

const ITEM = "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium";

/** Atalhos fixos no rodapé do celular: Central, Modelagem, Ferramentas e Busca. */
export function BarraInferior({ pathname }: { pathname: string }) {
  const { empresa, modo, dados } = useSaga();
  const liberado = menusLiberados({ empresa, modo, dados });
  const definirBusca = useNavegacao((s) => s.definirBusca);
  const area = destinoDaRota(pathname)?.area;
  const itens = [
    { titulo: "Central", url: "/central", icon: Home, ativo: area === "inicio" || area === "preparacao", bloqueado: false },
    { titulo: "Modelagem", url: "/modelagem", icon: ChartNoAxesCombined, ativo: area === "modelagem", bloqueado: !liberado },
    { titulo: "Ferramentas", url: "/ferramentas", icon: Blocks, ativo: area === "ferramentas", bloqueado: !liberado },
  ];
  return (
    <nav aria-label="Atalhos" className="fixed inset-x-0 bottom-0 z-30 flex border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden print:hidden">
      {itens.map((i) => i.bloqueado ? (
        <span key={i.url} aria-disabled="true" title="Escolha o tipo de dados para liberar" className={`${ITEM} text-muted-foreground/50`}>
          <i.icon className="h-5 w-5" /><span className="truncate">{i.titulo}</span>
        </span>
      ) : (
        <Link key={i.url} to={i.url} aria-current={i.ativo ? "page" : undefined} className={`${ITEM} ${i.ativo ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}>
          <i.icon className="h-5 w-5" /><span className="truncate">{i.titulo}</span>
        </Link>
      ))}
      <button type="button" onClick={() => definirBusca(true)} className={`${ITEM} text-muted-foreground hover:text-foreground`}>
        <Search className="h-5 w-5" /><span className="truncate">Buscar</span>
      </button>
    </nav>
  );
}
