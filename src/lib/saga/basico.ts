import type { DadosImportados } from "./types";
import type { IndicadorId } from "./diagnostico-referencias";
import { INDICADORES_DIAGNOSTICO } from "./diagnostico-referencias";

/**
 * Modelagem Financeira Básica: só existem DRE + caixa, dívida total e patrimônio líquido.
 * Tudo aqui deriva apenas desses dados; nada depende das contas de balanço que o modo básico não tem.
 */

/** Indicadores do Diagnóstico calculáveis com os dados básicos. */
export const INDICADORES_BASICOS: readonly IndicadorId[] = [
  "mBruta", "mEbitda", "mOp", "mLiq", "roe", "roic", "divPL", "cobJuros",
];

const TITULOS_BASICOS = new Set<string>(
  INDICADORES_DIAGNOSTICO.filter((i) => INDICADORES_BASICOS.includes(i.id)).map((i) => i.titulo),
);

export function indicadorDisponivelNoBasico(titulo: string): boolean {
  return TITULOS_BASICOS.has(titulo);
}

export function balancoBasico(d: DadosImportados) {
  const b = d.balanco;
  if (!b) return null;
  const divida = d.anos.map((_, i) => (b.emprestimosCP[i] ?? 0) + (b.emprestimosLP[i] ?? 0));
  const caixa = d.anos.map((_, i) => b.caixa[i] ?? 0);
  const pl = d.anos.map((_, i) => b.patrimonioLiquido[i] ?? 0);
  return {
    caixa, divida, pl,
    dividaLiquida: divida.map((v, i) => v - (caixa[i] ?? 0)),
    capitalInvestido: divida.map((v, i) => v + (pl[i] ?? 0)),
  };
}

/**
 * Fluxo de caixa com dados básicos (a partir do 2º ano). Resultado e financiamento vêm dos dados;
 * o que falta para chegar à variação real do caixa fica numa linha única "não detalhado"
 * (investimentos e capital de giro), em vez de ser estimado conta a conta.
 */
export function fluxoCaixaBasico(d: DadosImportados) {
  const b = balancoBasico(d);
  if (!b || d.anos.length < 2) return null;
  const idx = d.anos.map((_, i) => i).slice(1);
  const delta = (arr: number[]) => idx.map((i) => (arr[i] ?? 0) - (arr[i - 1] ?? 0));
  const ll = idx.map((i) => d.dre.lucroLiquido[i] ?? 0);
  const depr = idx.map((i) => Math.abs(d.dre.depreciacao[i] ?? 0));
  const geracao = ll.map((v, k) => v + (depr[k] ?? 0));
  const varDivida = delta(b.divida);
  const movPL = delta(b.pl).map((v, k) => v - (ll[k] ?? 0));
  const caixaFin = varDivida.map((v, k) => v + (movPL[k] ?? 0));
  const capexInf = d.complementos?.capex;
  const capexInformado = idx.map((i) => capexInf?.[i] != null);
  const capex = idx.map((i) => (capexInf?.[i] != null ? -Math.abs(capexInf[i] as number) : 0));
  const variacaoBalanco = delta(b.caixa);
  const naoDetalhado = variacaoBalanco.map((v, k) => v - (geracao[k] ?? 0) - (caixaFin[k] ?? 0) - (capex[k] ?? 0));
  return {
    anos: idx.map((i) => d.anos[i] as number), idx, ll, depr, geracao, capex, capexInformado, naoDetalhado,
    varDivida, movPL, caixaFin, variacaoBalanco,
    caixaInicial: idx.map((i) => b.caixa[i - 1] ?? 0),
    caixaFinal: idx.map((i) => b.caixa[i] ?? 0),
  };
}
