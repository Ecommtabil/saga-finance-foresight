export type Modo = "completa" | "basica";

export interface Empresa {
  nome: string;
  setor: string;
  porte: string;
  moeda: string;
}

export interface DRE {
  receitaBruta: number[];
  deducoes: number[];
  receitaLiquida: number[];
  cmv: number[];
  lucroBruto: number[];
  despOperacionais: number[];
  ebitda: number[];
  depreciacao: number[];
  ebit: number[];
  resultadoFinanceiro: number[];
  lair: number[];
  impostos: number[];
  lucroLiquido: number[];
}

export interface Balanco {
  caixa: number[];
  contasReceber: number[];
  estoques: number[];
  ativoCirculante: number[];
  ativoNaoCirculante: number[];
  ativoTotal: number[];
  fornecedores: number[];
  emprestimosCP: number[];
  passivoCirculante: number[];
  emprestimosLP: number[];
  passivoNaoCirculante: number[];
  patrimonioLiquido: number[];
  passivoTotal: number[];
}

export interface Premissas {
  selic: number;
  cdi: number;
  ipca: number;
  rf: number;
  beta: number;
  erp: number;
  aliquotaIR: number;
  custoDivida: number;
  dividaTotal: number;
  equityMercado: number;
  crescimentoPerp: number;
  crescimentoProj: number;
}

export interface ContaExtraDRE {
  /** Identidade estável para persistência e personalização do nome. */
  id: string;
  nome: string;
  /** Conta do modelo sob a qual a linha extra foi adicionada. */
  contaPai: keyof DRE;
  /** Valores com o mesmo sinal usado na conta pai. */
  valores: number[];
}

export interface DadosImportados {
  modo: Modo;
  empresaPlanilha: string;
  anos: number[];
  dre: DRE;
  balanco: Balanco | null; // null quando modo básico
  premissas: Premissas;
  /** Nomes de contas personalizados (chave "dre.campo" / "bp.campo"). */
  rotulos?: Record<string, string>;
  /** Linhas adicionadas pelo usuário, preservadas para o DRE analítico. */
  contasExtrasDre?: ContaExtraDRE[];
  /** Aba opcional "Complementos": dados de mercado/regime/capex para o laudo. */
  complementos?: Complementos;
  /** DFC informada (aba DFC ou extrato OFX); quando ausente, o fluxo é reconstruído de DRE + Balanço. */
  dfc?: DFCImportada;
  /** Partes efetivamente importadas. Ausente = importação completa antiga. */
  partes?: PartesImportadas;
}

export type ParteImportacao = "dre" | "balanco" | "dfc" | "premissas" | "complementos";
export type PartesImportadas = Record<ParteImportacao, boolean>;

export interface DFCImportada {
  fco: number[];
  fci: number[];
  fcf: number[];
  /** Capex por ano (magnitude positiva). */
  capex: number[];
  fonte: "planilha" | "ofx";
  arquivo?: string;
}

export interface Complementos {
  crescimentoMercado?: number;
  marketShare?: number;
  margemEbitdaSetor?: number;
  regimeTributario?: string;
  /** Capex por ano (magnitude positiva); null quando não informado. */
  capex?: (number | null)[];
}