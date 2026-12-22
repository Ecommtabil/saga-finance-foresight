import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Lock, Star, type LucideIcon } from "lucide-react";

export function PortalCard({ titulo, descricao, to, icon: Icon, destaque = false, bloqueado = false, etiqueta, favorito, aoFavoritar }: {
  titulo: string; descricao: string; to: string; icon: LucideIcon;
  destaque?: boolean; bloqueado?: boolean; etiqueta?: string;
  /** Com `aoFavoritar`, o cartão ganha a estrela para fixar a ferramenta. */
  favorito?: boolean; aoFavoritar?: () => void;
}) {
  const classe = `group relative flex h-full min-h-52 flex-col overflow-hidden rounded-2xl border p-6 text-left shadow-sm motion-safe:transition-all motion-safe:duration-300 ${bloqueado ? "bg-muted/50 text-muted-foreground" : destaque ? "bg-primary text-primary-foreground motion-safe:hover:-translate-y-1 hover:shadow-lg" : "bg-card text-card-foreground hover:border-primary/40 motion-safe:hover:-translate-y-1 hover:shadow-lg"} focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring`;
  const conteudo = <>
    <div className="mb-6 flex items-center justify-between gap-3">
      <span className={`flex h-12 w-12 items-center justify-center rounded-xl ${destaque ? "bg-primary-foreground/10" : "bg-secondary text-primary"}`}><Icon className="h-6 w-6" /></span>
      {bloqueado ? <Lock className="h-5 w-5" /> : !aoFavoritar && <ArrowUpRight className="h-5 w-5 motion-safe:transition-transform motion-safe:group-hover:-translate-y-1 motion-safe:group-hover:translate-x-1" />}
    </div>
    {etiqueta && <span className="mb-2 text-xs font-semibold uppercase tracking-widest opacity-75">{etiqueta}</span>}
    <h3 className="text-xl font-semibold tracking-tight">{titulo}</h3>
    <p className={`mt-3 text-sm leading-relaxed ${destaque ? "text-primary-foreground/80" : "text-muted-foreground"}`}>{descricao}</p>
  </>;
  if (bloqueado) return <div className={classe} aria-disabled="true">{conteudo}</div>;
  if (!aoFavoritar) return <Link to={to} className={classe}>{conteudo}</Link>;
  return (
    <div className="relative h-full">
      <Link to={to} className={classe}>{conteudo}</Link>
      <button type="button" onClick={aoFavoritar} aria-pressed={Boolean(favorito)} aria-label={favorito ? `Remover ${titulo} das favoritas` : `Adicionar ${titulo} às favoritas`}
        className={`absolute right-5 top-6 flex h-10 w-10 items-center justify-center rounded-full hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${favorito ? "text-primary" : "text-muted-foreground hover:text-primary"}`}>
        <Star className={`h-5 w-5 ${favorito ? "fill-current" : ""}`} />
      </button>
    </div>
  );
}
