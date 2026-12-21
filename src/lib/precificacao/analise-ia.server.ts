import { GatewayError, PaymentRequiredError, RateLimitError, streamResponse } from "@lovable.dev/ai-gateway";
import { esquemaAnaliseIa, type DadosAnaliseIa, type ResultadoGeracaoIa } from "./analise-ia";

const INSTRUCOES = `Você é um consultor de precificação que escreve para o dono de uma pequena ou média empresa brasileira, em português do Brasil, com linguagem simples e direta.
Você recebe a análise de margem já calculada: para cada produto, o custo, a margem desejada, o preço sugerido, o preço de mercado, a margem obtida no preço de mercado e a composição percentual desse preço.
Regras:
- Use somente os números recebidos; não recalcule nem invente valores, produtos ou alíquotas.
- "resumo": 2 a 3 frases com a visão geral (quantos produtos em cada situação e o que isso significa).
- "abaixo", "dentro" e "acima": um parágrafo curto para cada grupo, citando os produtos mais relevantes pelo nome e seus números. Se o grupo estiver vazio, diga isso em uma frase.
- "fatores": de 2 a 5 fatores principais que explicam as diferenças de margem (por exemplo peso do custo, impostos da venda, taxas, frete, despesas fixas, preço de mercado baixo), cada um com a evidência nos dados.
- "recomendacoes": de 2 a 5 ações práticas e específicas.
- Um produto pode ter alíquota de impostos da venda própria, diferente da alíquota geral da empresa; isso é uma escolha do usuário, não um erro.
- Valores em reais no formato R$ 1.234,56 e percentuais com vírgula decimal. Sem markdown.`;

const texto = { type: "string" } as const;
const ESQUEMA = {
  type: "object", additionalProperties: false,
  required: ["resumo", "abaixo", "dentro", "acima", "fatores", "recomendacoes"],
  properties: {
    resumo: texto, abaixo: texto, dentro: texto, acima: texto,
    fatores: { type: "array", items: { type: "object", additionalProperties: false, required: ["fator", "explicacao"], properties: { fator: texto, explicacao: texto } } },
    recomendacoes: { type: "array", items: texto },
  },
};

export async function gerarAnaliseMargem(dados: DadosAnaliseIa): Promise<ResultadoGeracaoIa> {
  try {
    const stream = await streamResponse({
      model: "openai/gpt-6.1-sol",
      instructions: INSTRUCOES,
      input: [{ role: "user", content: `Analise os dados abaixo e responda em JSON.\n${JSON.stringify(dados)}` }],
      text: { format: { type: "json_schema", name: "analise_margem", schema: ESQUEMA, strict: true } },
    });
    let saida = "";
    for await (const ev of stream) if (ev.type === "response.output_text.delta") saida += ev.delta;
    const lido = esquemaAnaliseIa.safeParse(JSON.parse(saida || "null"));
    if (!lido.success) {
      console.error("[analise-ia] resposta fora do formato esperado");
      return { ok: false, erro: "A IA não devolveu uma análise utilizável. Tente gerar novamente." };
    }
    return { ok: true, analise: lido.data };
  } catch (e) {
    if (e instanceof GatewayError) {
      console.error("[analise-ia]", e.code, e.httpStatus, e.ids);
      if (e instanceof PaymentRequiredError) return { ok: false, erro: "Os créditos de IA deste workspace acabaram. Adicione créditos para gerar a análise." };
      if (e instanceof RateLimitError) return { ok: false, erro: "Muitas solicitações de IA no momento. Aguarde um pouco e tente novamente." };
      return { ok: false, erro: "Não foi possível gerar a análise com IA agora. Tente novamente em instantes." };
    }
    if (e instanceof SyntaxError) return { ok: false, erro: "A IA não devolveu uma análise utilizável. Tente gerar novamente." };
    throw e;
  }
}
