import { createFileRoute, useNavigate, Navigate } from "@tanstack/react-router";
import { BookOpen, Layers } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useSaga } from "@/lib/saga/context";
import type { Modo } from "@/lib/saga/types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SAGA — Tipo de Dados" },
      { name: "description", content: "Escolha o modo de análise: Contabilidade Completa ou Dados Básicos." },
      { property: "og:title", content: "SAGA — Tipo de Dados" },
      { property: "og:description", content: "Comece pela seleção do modo de análise." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { modo, setModo, empresa, carregado } = useSaga();
  const navigate = useNavigate();

  const selecionar = (m: Modo) => {
    setModo(m);
    navigate({ to: "/upload" });
  };

  // A entrada do sistema começa sempre pelo cadastro da empresa.
  if (!carregado) return null;
  if (!empresa?.nome) return <Navigate to="/empresa" replace />;

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-semibold tracking-tight">{empresa.nome}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Etapa 2 — escolha o tipo de dados da empresa. Depois dessa escolha, os demais menus aparecem.
        </p>
        {modo && (
          <p className="mt-3 text-xs uppercase tracking-wide text-accent-foreground">
            Tipo atual: <strong>{modo === "completa" ? "Modelagem Financeira Completa" : "Modelagem Financeira Básica"}</strong>
          </p>
        )}
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="rounded-2xl border-2 shadow-sm motion-safe:transition-all motion-safe:hover:-translate-y-1 hover:border-primary hover:shadow-lg">
          <CardHeader>
            <BookOpen className="h-8 w-8 text-primary" />
            <CardTitle className="mt-2">Modelagem Financeira Completa</CardTitle>
            <CardDescription>
              Para empresas com DRE e Balanço Patrimonial detalhados. Habilita os demonstrativos,
              indicadores, diagnóstico, laudo e valuation do modelo completo.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button className="w-full" onClick={() => selecionar("completa")}>
              Selecionar modelagem completa
            </Button>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-2 shadow-sm motion-safe:transition-all motion-safe:hover:-translate-y-1 hover:border-primary hover:shadow-lg">
          <CardHeader>
            <Layers className="h-8 w-8 text-primary" />
            <CardTitle className="mt-2">Modelagem Financeira Básica</CardTitle>
            <CardDescription>
              Para empresas com DRE e dados resumidos de balanço (caixa, dívida e patrimônio). Traz DRE,
              Fluxo de Caixa, Balanço, Indicadores e Diagnóstico adaptados a esses dados, além das
              ferramentas independentes ficam em Outras Ferramentas. A modelagem completa fica oculta.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" className="w-full" onClick={() => selecionar("basica")}>
              Selecionar modelagem básica
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}