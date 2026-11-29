import { Info } from "lucide-react";
import { montarDreCpc51 } from "@/lib/saga/dre-cpc51";
import { fmtNum } from "@/lib/saga/formatters";
import type { DadosImportados } from "@/lib/saga/types";
import { cn } from "@/lib/utils";

export function DreCpc51({ dados, moeda }: { dados: DadosImportados; moeda: string }) {
  const linhas = montarDreCpc51(dados);
  return (
    <section className="space-y-4" aria-label="DRE 2027 — CPC 51 / IFRS 18">
      <div className="space-y-2 border-l-4 border-primary bg-muted/30 px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-semibold"><Info className="h-4 w-4 shrink-0" />Prévia de apresentação — CPC 51 / IFRS 18</div>
        <p className="text-sm text-muted-foreground">A base atual reúne o resultado financeiro em uma única conta. Investimento e financiamento não são separados automaticamente pelo sinal do valor. “—” indica informação não segregada, e não zero.</p>
        <p className="text-sm text-muted-foreground">O EBIT é exibido como referência provisória do resultado operacional. A classificação das contas, dos tributos e das operações continuadas/descontinuadas precisa ser revisada conforme a atividade da empresa; esta prévia não atesta conformidade com a norma.</p>
      </div>
      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full text-sm">
          <caption className="sr-only">DRE organizada nas cinco categorias do CPC 51, com valores da planilha importada e classificações pendentes.</caption>
          <thead className="bg-muted/50">
            <tr>
              <th scope="col" className="min-w-72 px-4 py-3 text-left font-semibold text-muted-foreground">Conta ({moeda})</th>
              {dados.anos.map((ano) => <th scope="col" key={ano} className="min-w-28 whitespace-nowrap px-4 py-3 text-right font-semibold text-muted-foreground">{ano}</th>)}
            </tr>
          </thead>
          <tbody>
            {linhas.map((linha) => linha.categoria || linha.conciliacao ? (
              <tr key={linha.id} className={cn("border-t", linha.categoria ? "bg-primary/10" : "bg-muted/50")}>
                <th scope="rowgroup" colSpan={dados.anos.length + 1} className={cn("px-4 py-3 text-left font-semibold", linha.categoria ? "text-primary" : "text-muted-foreground")}>{linha.label}</th>
              </tr>
            ) : (
              <tr key={linha.id} className={cn("border-t", linha.bold && "bg-muted/30 font-semibold")}>
                <th scope="row" className={cn("px-4 py-3 text-left font-normal", linha.indent && "pl-8", linha.bold && "font-semibold")}>{linha.label}</th>
                {dados.anos.map((ano, i) => {
                  const valor = linha.values[i];
                  return <td key={ano} className={cn("whitespace-nowrap px-4 py-3 text-right tabular-nums", valor != null && valor < 0 && "text-destructive", valor == null && "text-muted-foreground")} title={valor == null ? "Informação não segregada na base importada" : undefined}>{valor == null ? "—" : fmtNum(valor, 0)}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">EBITDA complementar da base: {dados.anos.map((ano, i) => `${ano}: ${moeda} ${fmtNum(dados.dre.ebitda[i] ?? 0, 0)}`).join(" · ")}</p>
      <p className="text-xs text-muted-foreground">Referência: <a className="underline underline-offset-2" href="https://www.cpc.org.br/CPC/Documentos-Emitidos/Pronunciamentos/Pronunciamento?Id=162" target="_blank" rel="noreferrer">CPC 51 — Apresentação e Divulgação nas Demonstrações Contábeis</a>. Vigência a partir de 2027 para companhias abertas, conforme Resolução CVM 237; a aplicação a cada empresa depende de seu enquadramento.</p>
    </section>
  );
}