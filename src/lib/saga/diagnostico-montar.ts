import type { DadosImportados, Modo } from "./types";
import { indicadorDisponivelNoBasico } from "./basico";
import { margens, indicadoresLiquidez, indicadoresEndividamento, indicadoresRentabilidade } from "./calculations";
import { fmtPct, fmtMult, safeDiv } from "./formatters";
import type { DiagSecao } from "./diagnostico-pdf";
import { mediaScores, scorePonderado } from "./diagnostico-score";
import { INDICADORES_DIAGNOSTICO, avaliarReferencia, textoReferencia, type ReferenciasDiagnostico } from "./diagnostico-referencias";
import type { ResumoDiagnostico } from "./laudo-tres-pdf";

export type ScoredSecao = {
  titulo: string;
  cards: (DiagSecao["cards"][number] & { score: number | null })[];
};

export const PESOS_PADRAO = [34, 33, 33];

export function classificarScore(score: number): {
  letra: string;
  rotulo: string;
  cor: string;
  anel: string;
  faixa: string;
} {
  if (score >= 85)
    return {
      letra: "A",
      rotulo: "Excelente",
      cor: "text-emerald-700",
      anel: "stroke-emerald-500",
      faixa: "bg-emerald-50 border-emerald-200",
    };
  if (score >= 70)
    return {
      letra: "B",
      rotulo: "Saudável",
      cor: "text-emerald-700",
      anel: "stroke-emerald-500",
      faixa: "bg-emerald-50 border-emerald-200",
    };
  if (score >= 55)
    return {
      letra: "C",
      rotulo: "Atenção",
      cor: "text-amber-700",
      anel: "stroke-amber-500",
      faixa: "bg-amber-50 border-amber-200",
    };
  if (score >= 40)
    return {
      letra: "D",
      rotulo: "Frágil",
      cor: "text-orange-700",
      anel: "stroke-orange-500",
      faixa: "bg-orange-50 border-orange-200",
    };
  return {
    letra: "E",
    rotulo: "Crítico",
    cor: "text-red-700",
    anel: "stroke-red-500",
    faixa: "bg-red-50 border-red-200",
  };
}

/** Monta seções, notas e resumo do Diagnóstico — usado pela tela e pelo Laudo, para nunca divergir. */
export function montarDiagnostico(dados: DadosImportados, anoSelecionado: number | null, referencias: ReferenciasDiagnostico, pesos: number[], modo: Modo = dados.modo) {
  const idx = Math.max(
    0,
    dados.anos.indexOf(anoSelecionado ?? dados.anos[dados.anos.length - 1]),
  );
  const prev = idx > 0 ? idx - 1 : null;
  const anoAtual = dados.anos[idx];
  const anoAnterior = prev !== null ? dados.anos[prev] : null;
  const deltaLabel = anoAnterior !== null ? `vs ${anoAnterior}` : undefined;
  const m = margens(dados);
  const rent = indicadoresRentabilidade(dados);
  const liq = indicadoresLiquidez(dados);
  const end = indicadoresEndividamento(dados);

  const mBruta = m.bruta[idx];
  const mEbitda = m.ebitda[idx];
  const mOp = m.operacional[idx];
  const mLiq = m.liquida[idx];

  const roe = rent.roe[idx];
  const roa = rent.roa[idx];
  const roic = rent.roic[idx];
  const giroFor = (i: number) =>
    dados.balanco
      ? safeDiv(dados.dre.receitaLiquida[i], dados.balanco.ativoTotal[i])
      : NaN;
  const giroAtivo = giroFor(idx);

  const divPL = end?.dividaSobrePL[idx] ?? NaN;
  const divAtivo = end?.dividaSobreAtivo[idx] ?? NaN;
  const cobJuros = end?.coberturaJuros[idx] ?? NaN;
  const liqCorr = liq?.corrente[idx] ?? NaN;

  const d = (curr: number, prevVal: number | undefined) =>
    prev === null || prevVal === undefined || !isFinite(prevVal) || !isFinite(curr)
      ? undefined
      : curr - prevVal;

  const todasSecoes: ScoredSecao[] = [
    {
      titulo: "Lucratividade",
      cards: [
        {
          titulo: "Margem Bruta",
          valor: fmtPct(mBruta),
          ...avaliarReferencia(mBruta, "mBruta", referencias),
          delta: d(mBruta, prev !== null ? m.bruta[prev] : undefined),
          deltaLabel,
          pctPoints: true,
          interpretacao:
            mBruta >= referencias.mBruta.bom
              ? "Boa eficiência na produção/entrega, sobra saudável após CMV."
              : mBruta >= referencias.mBruta.atencao
                ? "Margem apertada — revisar custos diretos e política de preços."
                : "Margem crítica — o CMV consome quase toda a receita.",
          referencia: textoReferencia("mBruta", referencias),
        },
        {
          titulo: "Margem EBITDA",
          valor: fmtPct(mEbitda),
          ...avaliarReferencia(mEbitda, "mEbitda", referencias),
          delta: d(mEbitda, prev !== null ? m.ebitda[prev] : undefined),
          deltaLabel,
          pctPoints: true,
          interpretacao:
            mEbitda >= referencias.mEbitda.bom
              ? "Geração de caixa operacional consistente."
              : mEbitda >= referencias.mEbitda.atencao
                ? "Caixa operacional limitado — controle despesas fixas."
                : "Operação pressiona o caixa; risco de sustentabilidade.",
          referencia: textoReferencia("mEbitda", referencias),
        },
        {
          titulo: "Margem Operacional",
          valor: fmtPct(mOp),
          ...avaliarReferencia(mOp, "mOp", referencias),
          delta: d(mOp, prev !== null ? m.operacional[prev] : undefined),
          deltaLabel,
          pctPoints: true,
          interpretacao:
            mOp >= referencias.mOp.bom
              ? "Operação rentável mesmo após depreciação."
              : mOp >= referencias.mOp.atencao
                ? "Rentabilidade operacional baixa — avaliar eficiência."
                : "Operação não cobre estrutura — revisão urgente.",
          referencia: textoReferencia("mOp", referencias),
        },
        {
          titulo: "Margem Líquida",
          valor: fmtPct(mLiq),
          ...avaliarReferencia(mLiq, "mLiq", referencias),
          delta: d(mLiq, prev !== null ? m.liquida[prev] : undefined),
          deltaLabel,
          pctPoints: true,
          interpretacao:
            mLiq >= referencias.mLiq.bom
              ? "Cada real de receita gera lucro final relevante."
              : mLiq >= referencias.mLiq.atencao
                ? "Lucro final apertado — pouca folga para reinvestir."
                : "Resultado final crítico ou negativo.",
          referencia: textoReferencia("mLiq", referencias),
        },
      ],
    },
    {
      titulo: "Gestão",
      cards: [
        {
          titulo: "ROE",
          valor: fmtPct(roe),
          ...avaliarReferencia(roe, "roe", referencias),
          delta: d(roe, prev !== null ? rent.roe[prev] : undefined),
          deltaLabel,
          pctPoints: true,
          interpretacao:
            roe >= referencias.roe.bom
              ? "Excelente retorno sobre o capital do sócio."
              : roe >= referencias.roe.atencao
                ? "Retorno moderado — comparar com custo de oportunidade."
                : "Retorno baixo para o risco do negócio.",
          referencia: textoReferencia("roe", referencias),
        },
        {
          titulo: "ROA",
          valor: fmtPct(roa),
          ...avaliarReferencia(roa, "roa", referencias),
          delta: d(roa, prev !== null ? rent.roa[prev] : undefined),
          deltaLabel,
          pctPoints: true,
          interpretacao:
            roa >= referencias.roa.bom
              ? "Ativos bem aproveitados na geração de lucro."
              : roa >= referencias.roa.atencao
                ? "Aproveitamento parcial dos ativos."
                : "Ativos ociosos ou pouco produtivos.",
          referencia: textoReferencia("roa", referencias),
        },
        {
          titulo: "ROIC",
          valor: fmtPct(roic),
          ...avaliarReferencia(roic, "roic", referencias),
          delta: d(roic, prev !== null ? rent.roic[prev] : undefined),
          deltaLabel,
          pctPoints: true,
          interpretacao:
            roic >= referencias.roic.bom
              ? "Capital investido gera valor acima do custo típico."
              : roic >= referencias.roic.atencao
                ? "Retorno próximo do custo de capital — atenção."
                : "Destruição de valor: retorno abaixo do custo de capital.",
          referencia: textoReferencia("roic", referencias),
        },
        {
          titulo: "Giro do Ativo",
          valor: isFinite(giroAtivo) ? fmtMult(giroAtivo, 2) : "—",
          ...avaliarReferencia(giroAtivo, "giroAtivo", referencias),
          delta: d(giroAtivo, prev !== null ? giroFor(prev) : undefined),
          deltaLabel,
          interpretacao: !isFinite(giroAtivo)
            ? "Disponível apenas no modo Contabilidade Completa."
            : giroAtivo >= referencias.giroAtivo.bom
              ? "Ativos giram bem e sustentam a receita."
              : giroAtivo >= referencias.giroAtivo.atencao
                ? "Giro médio — parte do ativo pouco produtiva."
                : "Ativos pesados frente à receita gerada.",
          referencia: textoReferencia("giroAtivo", referencias),
        },
      ],
    },
    {
      titulo: "Endividamento",
      cards: [
        {
          titulo: "Dívida / PL",
          valor: isFinite(divPL) ? fmtMult(divPL, 2) : "—",
          ...avaliarReferencia(divPL, "divPL", referencias),
          delta: d(divPL, prev !== null ? end?.dividaSobrePL[prev] : undefined),
          deltaLabel,
          interpretacao: !isFinite(divPL)
            ? "Disponível apenas no modo Contabilidade Completa."
            : divPL <= referencias.divPL.bom
              ? "Estrutura pouco alavancada, boa folga financeira."
              : divPL <= referencias.divPL.atencao
                ? "Alavancagem moderada — monitorar prazos."
                : "Alta dependência de dívida frente ao capital próprio.",
          referencia: textoReferencia("divPL", referencias),
        },
        {
          titulo: "Dívida / Ativo",
          valor: isFinite(divAtivo) ? fmtPct(divAtivo) : "—",
          ...avaliarReferencia(divAtivo, "divAtivo", referencias),
          delta: d(divAtivo, prev !== null ? end?.dividaSobreAtivo[prev] : undefined),
          deltaLabel,
          pctPoints: true,
          interpretacao: !isFinite(divAtivo)
            ? "Disponível apenas no modo Contabilidade Completa."
            : divAtivo <= referencias.divAtivo.bom
              ? "Baixa participação de dívida na estrutura de ativos."
              : divAtivo <= referencias.divAtivo.atencao
                ? "Alavancagem média sobre os ativos."
                : "Ativos majoritariamente financiados por dívida.",
          referencia: textoReferencia("divAtivo", referencias),
        },
        {
          titulo: "Cobertura de Juros",
          valor: isFinite(cobJuros) ? fmtMult(cobJuros, 2) : "—",
          ...avaliarReferencia(cobJuros, "cobJuros", referencias),
          delta: d(cobJuros, prev !== null ? end?.coberturaJuros[prev] : undefined),
          deltaLabel,
          interpretacao: !isFinite(cobJuros)
            ? "Disponível apenas no modo Contabilidade Completa."
            : cobJuros >= referencias.cobJuros.bom
              ? "EBIT cobre folgadamente as despesas financeiras."
              : cobJuros >= referencias.cobJuros.atencao
                ? "Cobertura apertada — vulnerável a alta de juros."
                : "EBIT insuficiente para cobrir os juros.",
          referencia: textoReferencia("cobJuros", referencias),
        },
        {
          titulo: "Liquidez Corrente",
          valor: isFinite(liqCorr) ? fmtMult(liqCorr, 2) : "—",
          ...avaliarReferencia(liqCorr, "liqCorr", referencias),
          delta: d(liqCorr, prev !== null ? liq?.corrente[prev] : undefined),
          deltaLabel,
          interpretacao: !isFinite(liqCorr)
            ? "Disponível apenas no modo Contabilidade Completa."
            : liqCorr >= referencias.liqCorr.bom
              ? "Curto prazo confortável para honrar obrigações."
              : liqCorr >= referencias.liqCorr.atencao
                ? "Curto prazo equilibrado, sem folga relevante."
                : "Passivo circulante maior que o ativo circulante.",
          referencia: textoReferencia("liqCorr", referencias),
        },
      ],
    },
  ];

  // Modelagem básica: só entram indicadores calculáveis com DRE + caixa, dívida e PL.
  const secoes = modo === "basica"
    ? todasSecoes.map((s) => ({ ...s, cards: s.cards.filter((c) => indicadorDisponivelNoBasico(c.titulo)) }))
    : todasSecoes;

  const notasGrupos = secoes.map((sec, i) => ({ score: mediaScores(sec.cards), peso: pesos[i] ?? 0 }));
  const notaGeral = scorePonderado(notasGrupos) ?? 0;
  const classe = classificarScore(notaGeral);
  const resumoDiagnostico: ResumoDiagnostico = {
    ano: anoAtual,
    nota: notaGeral,
    letra: classe.letra,
    rotulo: classe.rotulo,
    grupos: secoes.map((sec, i) => ({
      titulo: sec.titulo,
      nota: notasGrupos[i].score,
      peso: notasGrupos[i].peso,
      cards: sec.cards.map((c) => ({ titulo: c.titulo, valor: c.valor, status: c.status, nota: c.score, interpretacao: c.interpretacao, referencia: c.referencia })),
    })),
  };

  return { secoes, resumoDiagnostico, anoAtual, anoAnterior, idx, prev };
}

/** Parâmetros (pesos e limites) apenas dos indicadores presentes nas seções — usado no PDF. */
export function parametrosDoDiagnostico(secoes: DiagSecao[], referencias: ReferenciasDiagnostico, pesos: number[]) {
  const total = secoes.reduce((a, _, i) => a + (pesos[i] ?? 0), 0) || 1;
  const fmt = (v: number, percentual: boolean) =>
    `${(percentual ? v * 100 : v).toLocaleString("pt-BR", { maximumFractionDigits: 4 })}${percentual ? "%" : "x"}`;
  return {
    pesos: secoes.map((s, i) => ({ grupo: s.titulo, peso: (pesos[i] ?? 0) / total })),
    limites: secoes.flatMap((s) => s.cards.flatMap((c) => {
      const ind = INDICADORES_DIAGNOSTICO.find((i) => i.titulo === c.titulo);
      if (!ind) return [];
      const { bom, atencao } = referencias[ind.id];
      return [{
        grupo: s.titulo, indicador: ind.titulo,
        direcao: ind.maiorMelhor ? "Quanto maior, melhor" : "Quanto menor, melhor",
        atencao: fmt(atencao, ind.percentual), saudavel: fmt(bom, ind.percentual),
      }];
    })),
  };
}
