import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSaga } from "@/lib/saga/context";
import { etapasIniciais } from "@/lib/saga/etapas-iniciais";

/** Passo a passo da entrada do sistema, exibido no topo das quatro telas iniciais. */
export function EtapasIniciais({ pathname }: { pathname: string }) {
  const { empresa, modo, dados } = useSaga();
  const etapas = etapasIniciais({ empresa, modo, dados });
  const atual = etapas.findIndex((e) => e.url === pathname);
  const proxima = atual >= 0 ? etapas[atual + 1] : undefined;
  const podeAvancar = proxima?.liberada && etapas[atual]?.concluida;

  return (
    <nav aria-label="Etapas iniciais" className="mb-6 rounded-lg border bg-card p-3">
      <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {etapas.map((e) => {
          const ativa = e.url === pathname;
          const conteudo = (
            <>
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                  e.concluida ? "bg-primary text-primary-foreground" : ativa ? "border-2 border-primary text-primary" : "border text-muted-foreground"
                }`}
              >
                {e.concluida ? <Check className="h-4 w-4" /> : e.liberada ? e.numero : <Lock className="h-3.5 w-3.5" />}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{e.numero}. {e.titulo}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {e.concluida ? "Concluída" : e.liberada ? e.descricao : "Conclua a etapa anterior"}
                </span>
              </span>
            </>
          );
          const classe = `flex items-center gap-3 rounded-md px-3 py-2 ${ativa ? "bg-secondary" : ""}`;
          return (
            <li key={e.url} aria-current={ativa ? "step" : undefined}>
              {e.liberada ? (
                <Link to={e.url} className={`${classe} hover:bg-secondary`}>{conteudo}</Link>
              ) : (
                <div className={`${classe} opacity-60`} aria-disabled="true">{conteudo}</div>
              )}
            </li>
          );
        })}
      </ol>
      {proxima && podeAvancar && (
        <div className="mt-3 flex justify-end border-t pt-3">
          <Button asChild size="sm">
            <Link to={proxima.url}>Próxima etapa: {proxima.titulo} <ArrowRight className="ml-2 h-4 w-4" /></Link>
          </Button>
        </div>
      )}
    </nav>
  );
}
