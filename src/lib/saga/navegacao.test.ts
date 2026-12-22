import { describe, expect, it } from "vitest";
import { alternarFavorito, destinoDaRota, destinosDisponiveis, proximaAcao, registrarVisita, textoDeBusca, trilha, DESTINOS, destinoPorUrl } from "./navegacao";

describe("navegação", () => {
  it("marca só um destino por tela: Rolling Forecast não ativa Base Zero", () => {
    expect(destinoDaRota("/orcamento/rolling")?.titulo).toBe("Rolling Forecast");
    expect(destinoDaRota("/orcamento")?.titulo).toBe("Base Zero");
    expect(destinoDaRota("/orcamento/budget")?.titulo).toBe("Base Zero");
    expect(destinoDaRota("/calculadoras/precificacao")?.titulo).toBe("Precificação Inteligente");
    expect(destinoDaRota("/calculadoras/simples-nacional/abc")?.titulo).toBe("Simples Nacional");
  });

  it("a raiz é só o Tipo de Dados e telas desconhecidas não têm destino", () => {
    expect(destinoDaRota("/")?.titulo).toBe("2. Tipo de Dados");
    expect(destinoDaRota("/termos")).toBeUndefined();
  });

  it("não repete endereços no catálogo", () => {
    expect(new Set(DESTINOS.map((d) => d.url)).size).toBe(DESTINOS.length);
  });

  it("monta a trilha da área até a tela", () => {
    expect(trilha("/calculadoras/precificacao").map((m) => m.titulo)).toEqual(["Outras Ferramentas", "Precificação Inteligente"]);
    expect(trilha("/viabilidade/nova-linha").map((m) => m.titulo)).toEqual(["Outras Ferramentas", "Análise de Viabilidade", "Nova Linha de Produtos"]);
    expect(trilha("/balanco", "basica").map((m) => m.titulo)).toEqual(["Modelagem Financeira", "Balanço Simplificado"]);
    expect(trilha("/central").map((m) => m.titulo)).toEqual(["Central de trabalho"]);
  });

  it("só oferece modelagem e ferramentas depois do tipo de dados; Laudo e Valuation só na completa", () => {
    const urls = (modo: "completa" | "basica" | null, lib: boolean) => destinosDisponiveis(modo, lib).map((d) => d.url);
    expect(urls(null, false)).toEqual(["/central", "/empresa", "/", "/upload", "/indices"]);
    expect(urls("basica", true)).not.toContain("/valuation");
    expect(urls("basica", true)).toContain("/ncg");
    expect(urls("completa", true)).toContain("/laudo");
  });

  it("recentes: o último visitado vem primeiro, sem repetir, sem hubs e no máximo seis", () => {
    let r: string[] = [];
    for (const u of ["/dre", "/ncg", "/ferramentas", "/dre", "/empresa"]) r = registrarVisita(r, u);
    expect(r).toEqual(["/dre", "/ncg"]);
    for (const u of ["/pvm", "/laudo", "/valuation", "/balanco", "/indicadores"]) r = registrarVisita(r, u);
    expect(r).toHaveLength(6);
    expect(r[0]).toBe("/indicadores");
  });

  it("favoritas: marca, desmarca e ignora hubs", () => {
    expect(alternarFavorito([], "/ncg")).toEqual(["/ncg"]);
    expect(alternarFavorito(["/ncg"], "/ncg")).toEqual([]);
    expect(alternarFavorito([], "/ferramentas")).toEqual([]);
  });

  it("recomenda a primeira etapa pendente e, com tudo pronto, a modelagem", () => {
    expect(proximaAcao({ empresa: null, modo: null, dados: null }).url).toBe("/empresa");
    expect(proximaAcao({ empresa: { nome: "X" }, modo: "completa", dados: null }).url).toBe("/upload");
    expect(proximaAcao({ empresa: { nome: "X" }, modo: "completa", dados: { anos: [2024] } }).url).toBe("/modelagem");
  });

  it("a busca ignora acentos e aceita o nome antigo", () => {
    const preco = destinoPorUrl("/calculadoras/precificacao");
    const m3 = destinoPorUrl("/modelagem-simplificada-3");
    expect(preco && textoDeBusca(preco)).toContain("precificacao");
    expect(m3 && textoDeBusca(m3)).toContain("modelagem simplificada 3");
  });
});
