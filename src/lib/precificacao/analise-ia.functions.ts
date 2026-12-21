import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { esquemaDadosIa } from "./analise-ia";
import { gerarAnaliseMargem } from "./analise-ia.server";

/** Análise de margem com IA. Exige usuário conectado: a chamada consome créditos de IA do workspace. */
export const analisarMargemComIa = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => esquemaDadosIa.parse(d))
  .handler(async ({ data }) => gerarAnaliseMargem(data));
