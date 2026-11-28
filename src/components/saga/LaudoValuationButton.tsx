import { useState } from "react";
import { FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { DadosImportados, Empresa } from "@/lib/saga/types";
import { gerarLaudoValuation } from "@/lib/saga/laudo-valuation-pdf";

export function LaudoValuationButton({ dados, empresa }: { dados: DadosImportados; empresa: Empresa | null }) {
  const [aberto, setAberto] = useState(false);
  const [arquivo, setArquivo] = useState(`Laudo_Valuation_${(empresa?.nome || "empresa").replace(/\s+/g, "_")}`);
  const [resp, setResp] = useState("");
  const [obs, setObs] = useState("");
  return (
    <>
      <Button onClick={() => setAberto(true)}><FileText className="mr-2 h-4 w-4" />Gerar laudo em PDF</Button>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Laudo de Valuation</DialogTitle>
            <DialogDescription>Relatório didático em 7 passos para apresentar ao empresário.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div><Label htmlFor="laudo-arq">Nome do arquivo</Label><Input id="laudo-arq" value={arquivo} onChange={(e) => setArquivo(e.target.value)} /></div>
            <div><Label htmlFor="laudo-resp">Responsável (opcional)</Label><Input id="laudo-resp" value={resp} onChange={(e) => setResp(e.target.value)} /></div>
            <div><Label htmlFor="laudo-obs">Observações na capa (opcional)</Label><Textarea id="laudo-obs" value={obs} onChange={(e) => setObs(e.target.value)} /></div>
          </div>
          <DialogFooter>
            <Button onClick={() => { gerarLaudoValuation(dados, empresa, { nomeArquivo: arquivo, responsavel: resp, observacoes: obs }); setAberto(false); }}>Baixar PDF</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
