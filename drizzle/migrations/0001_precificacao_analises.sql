CREATE TABLE public.precificacao_analises (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  projeto_id text NOT NULL,
  projeto_nome text NOT NULL DEFAULT '',
  qtd_produtos integer NOT NULL DEFAULT 0,
  dados jsonb NOT NULL,
  analise jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX precificacao_analises_user_created_idx ON public.precificacao_analises (user_id, created_at DESC);
GRANT SELECT, INSERT, DELETE ON public.precificacao_analises TO authenticated;
GRANT ALL ON public.precificacao_analises TO service_role;
ALTER TABLE public.precificacao_analises ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Usuario le suas analises" ON public.precificacao_analises FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Usuario grava suas analises" ON public.precificacao_analises FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Usuario exclui suas analises" ON public.precificacao_analises FOR DELETE TO authenticated USING (user_id = (select auth.uid()));