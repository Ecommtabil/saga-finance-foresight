import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Search, Star } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { useSaga } from "@/lib/saga/context";
import { menusLiberados } from "@/lib/saga/etapas-iniciais";
import { destinosDisponiveis, semAcento, textoDeBusca, tituloDe, type Destino } from "@/lib/saga/navegacao";
import { useNavegacao } from "@/lib/saga/navegacao-store";

const SECOES: { titulo: string; filtro: (d: Destino) => boolean }[] = [
  { titulo: "Início e preparação", filtro: (d) => d.area === "inicio" || d.area === "preparacao" },
  { titulo: "Modelagem Financeira", filtro: (d) => d.area === "modelagem" },
  { titulo: "Outras Ferramentas", filtro: (d) => d.area === "ferramentas" },
];

/** Todas as palavras digitadas precisam aparecer no destino (sem diferenciar acentos). */
function filtrar(valor: string, busca: string): number {
  const palavras = semAcento(busca).split(/\s+/).filter(Boolean);
  return palavras.every((p) => valor.includes(p)) ? 1 : 0;
}

/** Busca rápida de telas, aberta pelo cabeçalho, pelo menu ou por Ctrl/⌘ + K. */
export function BuscaRapida() {
  const { empresa, modo, dados } = useSaga();
  const aberta = useNavegacao((s) => s.buscaAberta);
  const definirBusca = useNavegacao((s) => s.definirBusca);
  const favoritos = useNavegacao((s) => s.favoritos);
  const navigate = useNavigate();

  useEffect(() => {
    const aoTeclar = (ev: KeyboardEvent) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "k") {
        ev.preventDefault();
        definirBusca(!useNavegacao.getState().buscaAberta);
      }
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [definirBusca]);

  const destinos = destinosDisponiveis(modo, menusLiberados({ empresa, modo, dados }));
  const abrir = (url: string) => { definirBusca(false); void navigate({ to: url }); };

  return (
    <Dialog open={aberta} onOpenChange={definirBusca}>
      <DialogContent className="overflow-hidden p-0 sm:max-w-xl">
        <DialogTitle className="sr-only">Buscar ferramentas e análises</DialogTitle>
        <DialogDescription className="sr-only">Digite o nome de uma tela e pressione Enter para abrir.</DialogDescription>
        <Command filter={filtrar} className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group]]:px-2 [&_[cmdk-input]]:h-12">
          <CommandInput placeholder="Buscar ferramentas e análises…" />
          <CommandList className="max-h-[60vh]">
            <CommandEmpty>Nenhuma tela encontrada.</CommandEmpty>
            {SECOES.map((secao) => {
              const itens = destinos.filter(secao.filtro);
              if (itens.length === 0) return null;
              return (
                <CommandGroup key={secao.titulo} heading={secao.titulo}>
                  {itens.map((d) => (
                    <CommandItem key={d.url} value={`${textoDeBusca(d, modo)} ${d.url}`} onSelect={() => abrir(d.url)} className="gap-3 py-2.5">
                      <d.icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate">{tituloDe(d, modo)}</span>
                      {d.grupo && <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">{d.grupo}</span>}
                      {favoritos.includes(d.url) && <Star className="h-3.5 w-3.5 shrink-0 fill-current text-primary" aria-label="Favorita" />}
                    </CommandItem>
                  ))}
                </CommandGroup>
              );
            })}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

/** Botão do cabeçalho que abre a busca rápida. */
export function BotaoBusca() {
  const definirBusca = useNavegacao((s) => s.definirBusca);
  return (
    <button type="button" onClick={() => definirBusca(true)} aria-label="Buscar ferramentas e análises"
      className="inline-flex h-9 shrink-0 items-center gap-2 rounded-md border bg-background px-2.5 text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:w-64">
      <Search className="h-4 w-4 shrink-0" />
      <span className="hidden flex-1 truncate text-left lg:inline">Buscar tela ou ferramenta</span>
      <kbd className="hidden rounded border bg-muted px-1.5 text-[10px] font-medium lg:inline">Ctrl K</kbd>
    </button>
  );
}
