import { montarLinhasDRE } from "./dre-view";
import { rotulo } from "./parser";
import type { DadosImportados } from "./types";

export type CategoriaCpc51 = "operacional" | "investimento" | "financiamento" | "tributos" | "descontinuadas";

export interface LinhaCpc51 {
  id: string;
  label: string;
  values: (number | null)[];
  bold?: boolean;
  indent?: boolean;
  categoria?: CategoriaCpc51;
  conciliacao?: boolean;
}

/** Presentation only: aggregated legacy inputs do not establish IFRS 18 classifications. */
export function montarDreCpc51(dados: DadosImportados): LinhaCpc51[] {
  const pendente = dados.anos.map(() => null);
  const linhas: LinhaCpc51[] = [
    { id: "operacional", label: "1. Categoria operacional", values: [], categoria: "operacional" },
  ];
  for (const linha of montarLinhasDRE(dados, "analitico")) {
    // EBITDA is a complementary management metric, not an IFRS 18 required subtotal.
    if (linha.values === dados.dre.ebitda) continue;
    if (linha.values === dados.dre.ebit) break;
    linhas.push({ ...linha, id: `operacional-${linhas.length}` });
  }
  linhas.push(
    { id: "resultado-operacional", label: "= Resultado operacional (EBIT da base; provisório)", values: dados.dre.ebit, bold: true },
    { id: "investimento", label: "2. Categoria de investimento", values: [], categoria: "investimento" },
    { id: "resultado-investimento", label: "Receitas e despesas de investimento — não segregadas", values: pendente, indent: true },
    { id: "antes-financiamento-tributos", label: "= Resultado antes de financiamento e tributos sobre o lucro", values: pendente, bold: true },
    { id: "financiamento", label: "3. Categoria de financiamento", values: [], categoria: "financiamento" },
    { id: "resultado-financiamento", label: "Receitas e despesas de financiamento — não segregadas", values: pendente, indent: true },
    { id: "conciliacao", label: "Conciliação com a base importada — classificação pendente", values: [], conciliacao: true },
    { id: "financeiro-nao-classificado", label: `${rotulo(dados, "dre.resultadoFinanceiro", "Resultado financeiro")} (base agregada; classificação pendente)`, values: dados.dre.resultadoFinanceiro, indent: true },
    { id: "antes-tributos", label: "= Resultado antes dos tributos sobre o lucro (base importada)", values: dados.dre.lair, bold: true },
    { id: "tributos", label: "4. Categoria de tributos sobre o lucro", values: [], categoria: "tributos" },
    { id: "tributos-lucro", label: rotulo(dados, "dre.impostos", "Tributos sobre o lucro"), values: dados.dre.impostos, indent: true },
    { id: "continuadas", label: "= Resultado das operações continuadas — não segregado", values: pendente, bold: true },
    { id: "descontinuadas", label: "5. Categoria de operações descontinuadas", values: [], categoria: "descontinuadas" },
    { id: "resultado-descontinuadas", label: "Resultado das operações descontinuadas — não informado", values: pendente, indent: true },
    { id: "resultado-periodo", label: `= ${rotulo(dados, "dre.lucroLiquido", "Lucro Líquido")} do período (base importada)`, values: dados.dre.lucroLiquido, bold: true },
  );
  return linhas;
}