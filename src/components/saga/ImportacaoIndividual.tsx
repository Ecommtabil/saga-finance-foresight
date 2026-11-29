import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, Circle, Download, Landmark, Trash2, Upload as UploadIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  PARTES, aplicarDfcExtrato, baixarModeloParte, importarParte, partesDe, removerParte,
} from "@/lib/saga/importacao-parcial";
import { lerOFX, type TransacaoOFX } from "@/lib/saga/ofx";
import { PlanilhaError } from "@/lib/saga/parser";
import type { DadosImportados, Modo, ParteImportacao } from "@/lib/saga/types";

interface Props {
  modo: Modo;
  dados: DadosImportados | null;
  setDados: (d: DadosImportados | null) => void;
  onImportado: () => void;
  onErro: (msg: string | null) => void;
}

/** Cartões para importar DRE, Balanço, DFC, indicadores e complementos separadamente. */
export function ImportacaoIndividual({ modo, dados, setDados, onImportado, onErro }: Props) {
  const partes = partesDe(dados);
  const [ocupado, setOcupado] = useState<ParteImportacao | null>(null);
  const inputs = useRef<Partial<Record<ParteImportacao, HTMLInputElement | null>>>({});
  const ofxRef = useRef<HTMLInputElement>(null);

  const enviar = async (parte: ParteImportacao, file: File | undefined) => {
    if (!file) return;
    onErro(null);
    setOcupado(parte);
    try {
      const r = await importarParte(file, parte, modo, dados);
      setDados(r.dados);
      if (r.aviso) toast.warning(r.aviso);
      onImportado();
    } catch (e) {
      onErro(e instanceof PlanilhaError ? e.message : `Erro ao ler arquivo: ${(e as Error).message}`);
    } finally {
      setOcupado(null);
    }
  };

  const aplicarTxs = (txs: TransacaoOFX[], arquivo?: string) => {
    const r = aplicarDfcExtrato(txs, modo, dados, arquivo);
    setDados(r.dados);
    if (r.aviso) toast.warning(r.aviso);
    onImportado();
  };

  const enviarOfx = async (file: File | undefined) => {
    if (!file) return;
    onErro(null);
    setOcupado("dfc");
    try {
      aplicarTxs(lerOFX(await file.text()), file.name);
    } catch (e) {
      onErro(`Extrato OFX: ${(e as Error).message}`);
    } finally {
      setOcupado(null);
    }
  };

  const usarFluxoReverso = () => {
    try {
      const raw = localStorage.getItem("saga.fluxo-reverso.txs");
      const txs = raw ? (JSON.parse(raw) as TransacaoOFX[] | null) : null;
      if (!txs?.length) {
        toast.error("Nenhum extrato classificado na ferramenta Fluxo de Caixa Reverso deste projeto.");
        return;
      }
      aplicarTxs(txs, localStorage.getItem("saga.fluxo-reverso.arquivo")?.replace(/"/g, "") || "Fluxo Reverso");
    } catch {
      toast.error("Não foi possível ler a DFC classificada.");
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Importe só o que você tem. Cada parte entra sem apagar as outras, e as telas e o laudo mostram
        apenas o que foi importado. Cada modelo tem uma única aba; mantenha a ordem das linhas.
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        {PARTES.map((p) => {
          const ok = partes[p.id];
          const nome = p.id === "balanco" && modo === "basica" ? "Balanço Simplificado" : p.nome;
          return (
            <Card key={p.id} className={ok ? "border-primary/40" : undefined}>
              <CardHeader className="pb-3">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                  <div className="min-w-0">
                    <CardTitle className="text-base">{nome}</CardTitle>
                    <CardDescription>{p.descricao}</CardDescription>
                  </div>
                  <span className={`flex shrink-0 items-center gap-1 text-xs ${ok ? "text-primary" : "text-muted-foreground"}`}>
                    {ok ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
                    {ok ? "Importado" : "Pendente"}
                  </span>
                </div>
                {p.id === "dfc" && ok && dados?.dfc && (
                  <p className="text-xs text-muted-foreground">
                    Fonte: {dados.dfc.fonte === "ofx" ? "extrato bancário" : "planilha"}
                    {dados.dfc.arquivo ? ` · ${dados.dfc.arquivo}` : ""}
                  </p>
                )}
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <input
                  ref={(el) => { inputs.current[p.id] = el; }}
                  type="file"
                  accept=".xlsx,.xls"
                  hidden
                  onChange={(e) => { void enviar(p.id, e.target.files?.[0]); e.target.value = ""; }}
                />
                <Button size="sm" variant="outline" onClick={() => baixarModeloParte(modo, p.id)}>
                  <Download className="mr-1 h-4 w-4" /> Modelo
                </Button>
                <Button size="sm" disabled={ocupado != null} onClick={() => inputs.current[p.id]?.click()}>
                  <UploadIcon className="mr-1 h-4 w-4" />
                  {ocupado === p.id ? "Lendo…" : ok ? "Substituir" : "Enviar planilha"}
                </Button>
                {ok && dados && (
                  <Button size="sm" variant="ghost" aria-label={`Remover ${nome}`} onClick={() => setDados(removerParte(dados, p.id))}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
                {p.id === "dfc" && (
                  <div className="w-full space-y-2 border-t pt-3">
                    <p className="text-xs text-muted-foreground">Ou pela importação bruta do extrato bancário, classificada no modelo de DFC:</p>
                    <input ref={ofxRef} type="file" accept=".ofx" hidden onChange={(e) => { void enviarOfx(e.target.files?.[0]); e.target.value = ""; }} />
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="secondary" disabled={ocupado != null} onClick={() => ofxRef.current?.click()}>
                        <Landmark className="mr-1 h-4 w-4" /> Importar extrato OFX
                      </Button>
                      <Button size="sm" variant="secondary" onClick={usarFluxoReverso}>
                        Usar DFC do Fluxo Reverso
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Para revisar a classificação antes, use o <Link to="/fluxo-reverso" className="underline">Fluxo de Caixa Reverso</Link> e depois clique em “Usar DFC do Fluxo Reverso”.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
