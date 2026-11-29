import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Renderiza cada página do PDF como imagem, com navegação página a página. */
export function PreviaPdfPaginada({ blob }: { blob: Blob }) {
  const [paginas, setPaginas] = useState<string[]>([]);
  const [atual, setAtual] = useState(0);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let cancelado = false;
    setPaginas([]); setAtual(0); setErro(false);
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
        const pdf = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
        const out: string[] = [];
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const vp = page.getViewport({ scale: 1.5 });
          const c = document.createElement("canvas");
          c.width = vp.width; c.height = vp.height;
          await page.render({ canvas: c, canvasContext: c.getContext("2d")!, viewport: vp }).promise;
          out.push(c.toDataURL("image/jpeg", 0.85));
          if (cancelado) return;
          setPaginas([...out]);
        }
      } catch { if (!cancelado) setErro(true); }
    })();
    return () => { cancelado = true; };
  }, [blob]);

  if (erro) return <p className="text-sm text-destructive">Não foi possível montar a prévia. Você ainda pode baixar o PDF.</p>;
  if (!paginas.length) return <div className="flex h-64 items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Montando a prévia…</div>;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-center gap-3">
        <Button size="icon" variant="outline" aria-label="Página anterior" disabled={atual === 0} onClick={() => setAtual((a) => a - 1)}><ChevronLeft className="h-4 w-4" /></Button>
        <span className="text-sm tabular-nums">Página {atual + 1} de {paginas.length}</span>
        <Button size="icon" variant="outline" aria-label="Próxima página" disabled={atual >= paginas.length - 1} onClick={() => setAtual((a) => a + 1)}><ChevronRight className="h-4 w-4" /></Button>
      </div>
      <div className="flex max-h-[60vh] justify-center overflow-auto rounded border bg-muted p-3">
        <img src={paginas[atual]} alt={`Página ${atual + 1} do laudo`} className="h-auto w-full max-w-[560px] bg-white shadow" />
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {paginas.map((p, i) => (
          <button key={i} type="button" onClick={() => setAtual(i)} aria-label={`Ir para página ${i + 1}`}
            className={`shrink-0 rounded border-2 ${i === atual ? "border-primary" : "border-transparent"}`}>
            <img src={p} alt="" className="h-20 w-auto bg-white" />
          </button>
        ))}
      </div>
    </div>
  );
}
