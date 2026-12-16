import type { DadosImportados, Empresa, Modo } from "./types";

export interface EstadoInicial {
  empresa: Pick<Empresa, "nome"> | null;
  modo: Modo | null;
  dados: Pick<DadosImportados, "anos"> | null;
}

export interface EtapaInicial {
  numero: number;
  titulo: string;
  descricao: string;
  url: "/empresa" | "/" | "/upload" | "/indices";
  concluida: boolean;
  /** Só fica acessível quando a etapa anterior foi concluída. */
  liberada: boolean;
}

/** Ordem obrigatória de entrada: cadastro → tipo de dados → importação → índices econômicos. */
export function etapasIniciais(e: EstadoInicial): EtapaInicial[] {
  const cadastro = Boolean(e.empresa?.nome?.trim());
  const tipo = cadastro && e.modo !== null;
  const importacao = tipo && e.dados !== null;
  return [
    { numero: 1, titulo: "Cadastro da Empresa", descricao: "Identificação da empresa", url: "/empresa", concluida: cadastro, liberada: true },
    { numero: 2, titulo: "Tipo de Dados", descricao: "Modelagem completa ou básica", url: "/", concluida: tipo, liberada: cadastro },
    { numero: 3, titulo: "Importação", descricao: "Envio da planilha modelo", url: "/upload", concluida: importacao, liberada: tipo },
    { numero: 4, titulo: "Índices Econômicos", descricao: "Revisão das premissas", url: "/indices", concluida: importacao, liberada: importacao },
  ];
}

/** Os demais menus só aparecem depois que o usuário escolhe o tipo de dados. */
export function menusLiberados(e: EstadoInicial): boolean {
  return Boolean(e.empresa?.nome?.trim()) && e.modo !== null;
}
