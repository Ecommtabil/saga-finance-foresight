CREATE TABLE public.mini_clientes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  nome text NOT NULL,
  aliquota_simples_padrao numeric NOT NULL DEFAULT 6,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX mini_clientes_user_idx ON public.mini_clientes (user_id, created_at DESC);

CREATE TABLE public.mini_empresas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  cliente_id uuid NOT NULL REFERENCES public.mini_clientes(id) ON DELETE CASCADE,
  nome text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (cliente_id, nome)
);
CREATE INDEX mini_empresas_user_idx ON public.mini_empresas (user_id);

CREATE TABLE public.mini_vendas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  cliente_id uuid NOT NULL REFERENCES public.mini_clientes(id) ON DELETE CASCADE,
  empresa_id uuid NOT NULL REFERENCES public.mini_empresas(id) ON DELETE CASCADE,
  marketplace text NOT NULL DEFAULT 'Outros',
  mes text NOT NULL,
  sku text NOT NULL DEFAULT '',
  nome_produto text NOT NULL DEFAULT '',
  fornecedor text,
  unidades numeric NOT NULL DEFAULT 0,
  receita numeric NOT NULL DEFAULT 0,
  custo numeric,
  tarifa_venda numeric NOT NULL DEFAULT 0,
  tarifa_envio numeric NOT NULL DEFAULT 0,
  receita_envio numeric NOT NULL DEFAULT 0,
  cupom numeric NOT NULL DEFAULT 0,
  comissao_afiliado numeric NOT NULL DEFAULT 0,
  frete_entrega_direta numeric NOT NULL DEFAULT 0,
  cancelamentos numeric NOT NULL DEFAULT 0
);
CREATE INDEX mini_vendas_cliente_mes_idx ON public.mini_vendas (cliente_id, mes);
CREATE INDEX mini_vendas_empresa_idx ON public.mini_vendas (empresa_id);
CREATE INDEX mini_vendas_user_idx ON public.mini_vendas (user_id);

CREATE TABLE public.mini_despesas_fixas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  cliente_id uuid NOT NULL REFERENCES public.mini_clientes(id) ON DELETE CASCADE,
  empresa_id uuid REFERENCES public.mini_empresas(id) ON DELETE CASCADE,
  mes text NOT NULL,
  nome text NOT NULL,
  valor numeric NOT NULL DEFAULT 0
);
CREATE INDEX mini_desp_cliente_mes_idx ON public.mini_despesas_fixas (cliente_id, mes);
CREATE INDEX mini_desp_empresa_idx ON public.mini_despesas_fixas (empresa_id);
CREATE INDEX mini_desp_user_idx ON public.mini_despesas_fixas (user_id);

CREATE TABLE public.mini_parametros (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  cliente_id uuid NOT NULL REFERENCES public.mini_clientes(id) ON DELETE CASCADE,
  empresa_id uuid REFERENCES public.mini_empresas(id) ON DELETE CASCADE,
  mes text NOT NULL,
  aliquota_simples_pct numeric NOT NULL
);
CREATE UNIQUE INDEX mini_param_geral_uq ON public.mini_parametros (cliente_id, mes) WHERE empresa_id IS NULL;
CREATE UNIQUE INDEX mini_param_empresa_uq ON public.mini_parametros (cliente_id, empresa_id, mes) WHERE empresa_id IS NOT NULL;
CREATE INDEX mini_param_empresa_idx ON public.mini_parametros (empresa_id);
CREATE INDEX mini_param_user_idx ON public.mini_parametros (user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.mini_clientes, public.mini_empresas, public.mini_vendas, public.mini_despesas_fixas, public.mini_parametros TO authenticated;
GRANT ALL ON public.mini_clientes, public.mini_empresas, public.mini_vendas, public.mini_despesas_fixas, public.mini_parametros TO service_role;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['mini_clientes','mini_empresas','mini_vendas','mini_despesas_fixas','mini_parametros'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY "own select" ON public.%I FOR SELECT TO authenticated USING ((select auth.uid()) = user_id)', t);
    EXECUTE format('CREATE POLICY "own insert" ON public.%I FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id)', t);
    EXECUTE format('CREATE POLICY "own update" ON public.%I FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id)', t);
    EXECUTE format('CREATE POLICY "own delete" ON public.%I FOR DELETE TO authenticated USING ((select auth.uid()) = user_id)', t);
  END LOOP;
END $$;