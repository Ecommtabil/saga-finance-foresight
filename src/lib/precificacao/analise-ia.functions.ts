import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import { esquemaPedidoIa, registroDaAnalise, type ResultadoAnaliseIa } from "./analise-ia";
import { gerarAnaliseMargem } from "./analise-ia.server";

/** Análise de margem com IA. Exige usuário conectado: a chamada consome créditos de IA do workspace.
 *  Cada análise gerada é gravada no histórico do usuário (data, projeto e produtos considerados). */
export const analisarMargemComIa = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => esquemaPedidoIa.parse(d))
  .handler(async ({ data, context }): Promise<ResultadoAnaliseIa> => {
    const r = await gerarAnaliseMargem(data.dados);
    if (!r.ok) return r;
    const reg = registroDaAnalise(data.projeto, data.dados, r.analise);
    const { error } = await context.supabase.from("precificacao_analises")
      .insert({ ...reg, dados: reg.dados satisfies Json, analise: reg.analise satisfies Json, user_id: context.userId });
    if (error) console.error("[analise-ia] análise não salva no histórico", error.code);
    return { ...r, salva: !error };
  });
