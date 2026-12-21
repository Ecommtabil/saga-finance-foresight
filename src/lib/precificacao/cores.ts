/** Cores das fatias (custo e composição do preço), iguais na tela e no PDF. */
export const COR_FATIA: Record<string, string> = {
  custo: "#0F2A44", mercadoria: "#0F2A44", impostos: "#A8742B", comissao: "#5A7FB0", taxas: "#9DB4D3",
  frete: "#7E8FA3", fixas: "#E3CD7E", lucro: "#3E8E5A", descontos: "#C0352B",
  embalagem: "#C9A227", maoDeObra: "#5A7FB0", outros: "#9DB4D3", icms: "#A8742B", pisCofins: "#C58F4A", ipi: "#E3CD7E",
};
export const corFatia = (chave: string) => COR_FATIA[chave] ?? "#7E8FA3";
export const pct1 = (v: number) => `${v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
export const pct2 = (v: number) => `${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
export function nomeArquivoPreco(razao: string, sufixo: string, ext: string) {
  const nome = razao.trim().replace(/[^\p{L}\p{N} _-]/gu, "").replace(/\s+/g, "_").slice(0, 60) || "Empresa";
  return `Ecommtabil_Precificacao_${sufixo}_${nome}.${ext}`;
}
