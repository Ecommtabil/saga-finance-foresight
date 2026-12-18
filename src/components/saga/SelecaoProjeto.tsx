import { useEffect, useState } from "react";
import { ArrowUpRight, Check, FolderKanban, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { criarProjeto, lerEstado, trocarProjeto, type Workspace } from "@/lib/workspaces";
import logo from "@/assets/ecommtabil-logo.png.asset.json";

/** Flag de sessão: enquanto não estiver "1", o app mostra a tela de seleção de projeto. */
export const CHAVE_SELECAO = "saga.selecao.ok";

export function marcarSelecao() {
  try {
    sessionStorage.setItem(CHAVE_SELECAO, "1");
  } catch {
    /* ignora */
  }
}

/** Tela inicial: escolha do projeto (trabalho) antes de entrar no menu principal. */
export function SelecaoProjeto() {
  const [projetos, setProjetos] = useState<Workspace[]>([]);
  const [ativoId, setAtivoId] = useState("");
  const [pronto, setPronto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [dialogo, setDialogo] = useState(false);
  const [nome, setNome] = useState("");

  useEffect(() => {
    const e = lerEstado();
    setProjetos(e.projetos);
    setAtivoId(e.ativoId);
    setPronto(true);
  }, []);

  const abrir = (id: string) => {
    if (ocupado) return;
    setOcupado(true);
    marcarSelecao();
    if (id === ativoId) {
      window.location.assign("/central");
      return;
    }
    void trocarProjeto(id, "/central").catch(() => {
      sessionStorage.removeItem(CHAVE_SELECAO);
      setOcupado(false);
      toast.error("Falha ao abrir o projeto. Tente novamente.");
    });
  };

  const criar = () => {
    setDialogo(false);
    setOcupado(true);
    marcarSelecao();
    setTimeout(
      () =>
        void criarProjeto(nome.trim(), "/central").catch(() => {
          sessionStorage.removeItem(CHAVE_SELECAO);
          setOcupado(false);
          toast.error("Falha ao criar projeto.");
        }),
      0,
    );
  };

  return (
    <div className="min-h-screen bg-background px-4 py-8 sm:px-8 sm:py-14">
      <div className="mx-auto w-full max-w-6xl">
        <div className="relative overflow-hidden rounded-3xl bg-sidebar p-7 text-sidebar-foreground sm:p-12">
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-28 h-96 w-96 rounded-full border-[48px] border-sidebar-foreground/5" />
          <div className="relative flex flex-col items-start gap-7 sm:flex-row sm:items-center sm:justify-between">
            <div><span className="text-xs font-semibold uppercase tracking-[0.25em] text-sidebar-foreground/70">SAGA · Ecommtabil</span>
              <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-5xl">Sua próxima análise<br />começa aqui.</h1>
              <p className="mt-5 max-w-md text-sm leading-relaxed text-sidebar-foreground/75">Escolha um projeto para continuar ou crie um novo espaço para analisar outra empresa.</p>
            </div>
            <img src={logo.url} alt="Ecommtabil" width={327} height={190} className="h-auto w-40 shrink-0 object-contain sm:w-52" />
          </div>
          <div className="relative mt-8 flex flex-wrap gap-x-6 gap-y-2 border-t border-sidebar-foreground/15 pt-5 text-xs text-sidebar-foreground/75">
            <span>01 · Escolha seu projeto</span><span>02 · Prepare os dados</span><span>03 · Explore as análises</span>
          </div>
        </div>
        <div className="mt-10">
          <div className="mb-5 flex items-center justify-between gap-4"><h2 className="text-xl font-semibold">Seus projetos</h2><span className="text-sm text-muted-foreground">{pronto ? `${projetos.length} disponíveis` : "Carregando…"}</span></div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {!pronto && (
              <div className="flex items-center justify-center py-8 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" />
              </div>
            )}
            {pronto &&
              projetos.map((p) => (
                <button
                  key={p.id}
                  onClick={() => abrir(p.id)}
                  disabled={ocupado}
                  aria-label={`Abrir projeto ${p.nome}`}
                  className="group flex min-h-56 w-full flex-col items-start rounded-2xl border bg-card p-6 text-left shadow-sm motion-safe:transition-all motion-safe:duration-300 motion-safe:hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <div className="mb-6 flex w-full items-center justify-between"><span className="flex h-12 w-12 items-center justify-center rounded-xl bg-secondary text-primary"><FolderKanban className="h-6 w-6" /></span><ArrowUpRight className="h-5 w-5 text-muted-foreground motion-safe:transition-transform motion-safe:group-hover:translate-x-1" /></div>
                  <div className="min-w-0 w-full flex-1">
                    <div className="truncate text-xl font-semibold text-foreground">{p.nome}</div>
                    {p.salvoEm && (
                      <div className="mt-2 text-xs text-muted-foreground">
                        Salvo {new Date(p.salvoEm).toLocaleString("pt-BR")}
                      </div>
                    )}
                  </div>
                  <div className="mt-5 flex w-full items-center justify-between gap-2"><span className="text-sm font-medium text-primary">Continuar projeto</span>{p.id === ativoId && (
                    <span className="flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2 py-1 text-xs font-medium text-primary">
                      <Check className="h-3 w-3" /> Ativo
                    </span>
                  )}</div>
                </button>
              ))}
            {pronto && (
              <button
                className="group flex min-h-56 flex-col items-start justify-center rounded-2xl border-2 border-dashed border-primary/25 bg-secondary/40 p-6 text-left motion-safe:transition-all motion-safe:hover:-translate-y-1 hover:border-primary hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring disabled:opacity-60"
                disabled={ocupado}
                onClick={() => {
                  setNome(`Projeto ${projetos.length + 1}`);
                  setDialogo(true);
                }}
              >
                <span className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Plus className="h-6 w-6" /></span>
                <span className="text-xl font-semibold">Criar novo projeto</span>
                <span className="mt-3 text-sm leading-relaxed text-muted-foreground">Uma nova empresa, um novo espaço. Comece pelo cadastro e siga as etapas guiadas.</span>
              </button>
            )}
          </div>
        </div>
      </div>
      <Dialog open={dialogo} onOpenChange={setDialogo}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo projeto</DialogTitle>
          </DialogHeader>
          <Input
            autoFocus
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && criar()}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogo(false)}>
              Cancelar
            </Button>
            <Button onClick={criar}>Criar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
