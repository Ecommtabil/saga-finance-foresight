import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useSaga } from "@/lib/saga/context";
import { trilha } from "@/lib/saga/navegacao";
import { lerEstado } from "@/lib/workspaces";

/** Mostra onde o usuário está: projeto › área › tela. No celular, vira um "voltar" + tela atual. */
export function Trilha({ pathname, nota }: { pathname: string; nota?: string }) {
  const { modo } = useSaga();
  const [projeto, setProjeto] = useState("");
  useEffect(() => {
    const e = lerEstado();
    setProjeto(e.projetos.find((p) => p.id === e.ativoId)?.nome ?? "");
  }, [pathname]);

  const partes = trilha(pathname, modo);
  const atual = partes[partes.length - 1];
  const anterior = partes[partes.length - 2];
  if (!atual) return <span className="min-w-0 flex-1 truncate text-sm font-medium text-muted-foreground">SAGA · Análise e Avaliação de Empresas</span>;

  return (
    <nav aria-label="Você está em" className="flex min-w-0 flex-1 items-center gap-1 text-sm">
      {anterior && (
        <Link to={anterior.url} aria-label={`Voltar para ${anterior.titulo}`} className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground md:hidden">
          <ChevronLeft className="h-4 w-4" />
        </Link>
      )}
      <ol className="flex min-w-0 items-center gap-1">
        {projeto && (
          <li className="hidden min-w-0 items-center gap-1 md:flex">
            <Link to="/central" className="max-w-40 truncate text-muted-foreground hover:text-foreground">{projeto}</Link>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" aria-hidden="true" />
          </li>
        )}
        {partes.slice(0, -1).map((p) => (
          <li key={p.url + p.titulo} className="hidden min-w-0 items-center gap-1 md:flex">
            <Link to={p.url} className="truncate text-muted-foreground hover:text-foreground">{p.titulo}</Link>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" aria-hidden="true" />
          </li>
        ))}
        <li aria-current="page" className="min-w-0 truncate font-medium text-foreground">{atual.titulo}</li>
      </ol>
      {nota && <span className="ml-2 hidden shrink-0 rounded-full bg-secondary px-2 py-0.5 text-xs text-muted-foreground xl:inline">{nota}</span>}
    </nav>
  );
}
