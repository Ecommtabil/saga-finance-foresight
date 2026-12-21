import type { AnaliseIa } from "@/lib/precificacao/analise-ia";

const GRUPOS = [["abaixo", "Abaixo da margem"], ["dentro", "Dentro da margem"], ["acima", "Acima da margem"]] as const;

/** Texto de uma análise com IA (usado na análise recém-gerada e no histórico). */
export function AnaliseIaTexto({ a }: { a: AnaliseIa }) {
  return (
    <>
      <p className="text-sm leading-relaxed text-via-ink">{a.resumo}</p>
      <div className="grid gap-3 lg:grid-cols-3">
        {GRUPOS.map(([k, titulo]) => (
          <div key={k} className="min-w-0 rounded-lg border border-via-border p-3">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-via-muted">{titulo}</h4>
            <p className="mt-1.5 text-sm leading-relaxed text-via-text">{a[k]}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-via-muted">Principais fatores</h4>
          <ul className="mt-2 space-y-2">
            {a.fatores.map((f) => <li key={f.fator} className="text-sm leading-relaxed text-via-text"><b className="text-via-ink">{f.fator}.</b> {f.explicacao}</li>)}
          </ul>
        </div>
        <div className="min-w-0">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-via-muted">Recomendações</h4>
          <ol className="mt-2 list-decimal space-y-2 pl-5">
            {a.recomendacoes.map((r) => <li key={r} className="text-sm leading-relaxed text-via-text">{r}</li>)}
          </ol>
        </div>
      </div>
    </>
  );
}
