import { supabase } from "@/integrations/supabase/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { initSentry, Sentry } from "../lib/sentry";
import { SagaProvider } from "../lib/saga/context";
import { SidebarProvider, SidebarTrigger } from "../components/ui/sidebar";
import { AppSidebar } from "../components/saga/AppSidebar";
import { ProjectActions } from "../components/saga/ProjectActions";
import { EtapasIniciais } from "../components/saga/EtapasIniciais";
import { CHAVE_SELECAO, SelecaoProjeto } from "../components/saga/SelecaoProjeto";
import { Toaster } from "../components/ui/sonner";
import { Trilha } from "../components/saga/Trilha";
import { BotaoBusca, BuscaRapida } from "../components/saga/BuscaRapida";
import { BarraInferior } from "../components/saga/BarraInferior";
import { useNavegacao } from "../lib/saga/navegacao-store";
import { destinoDaRota } from "../lib/saga/navegacao";

initSentry();

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: import("@tanstack/react-router").ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "SAGA — Análise e Avaliação de Empresas" },
      { name: "description", content: "SAGA: sistema de análise e valuation de empresas com upload de planilha modelo." },
      { property: "og:title", content: "SAGA — Análise e Avaliação de Empresas" },
      { property: "og:description", content: "Análise financeira, indicadores e valuation DCF a partir de planilha Excel." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" },
      // IBM Plex Sans: fonte dos números (algarismos tabulares, visual técnico).
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&display=swap" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const isSimpl = pathname.startsWith("/modelagem-simplificada");
  const isOrcamento = pathname.startsWith("/orcamento");
  const isolado = isSimpl || isOrcamento;
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);
  const router = useRouter();
  // Recentes e favoritas: lidos depois de montar e atualizados a cada tela aberta.
  useEffect(() => { useNavegacao.getState().carregar(); }, []);
  useEffect(() => {
    const destino = destinoDaRota(pathname);
    if (montado && destino && sessionStorage.getItem(CHAVE_SELECAO) === "1") useNavegacao.getState().visitar(destino.url);
  }, [pathname, montado]);
  useEffect(() => {
    // Volta à página pedida depois do login com Google (ex.: Saga Mini).
    const { data } = supabase.auth.onAuthStateChange((evento) => {
      if (evento !== "SIGNED_IN" && evento !== "SIGNED_OUT" && evento !== "USER_UPDATED") return;
      router.invalidate();
      const destino = sessionStorage.getItem("saga.auth.destino");
      if (evento === "SIGNED_IN" && destino) { sessionStorage.removeItem("saga.auth.destino"); router.navigate({ to: destino }); }
    });
    return () => data.subscription.unsubscribe();
  }, [router]);
  // Tela de seleção de projeto: exibida antes do menu principal a cada sessão.
  if (montado && sessionStorage.getItem(CHAVE_SELECAO) !== "1") {
    return (
      <QueryClientProvider client={queryClient}>
        <SelecaoProjeto />
        <Toaster richColors />
      </QueryClientProvider>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <SagaProvider>
        <SidebarProvider>
          <div className="flex min-h-screen w-full bg-background">
            <AppSidebar />
            <div className="flex min-w-0 flex-1 flex-col">
              <header className="flex min-h-12 flex-wrap items-center gap-2 border-b bg-card px-3 py-2">
                <SidebarTrigger />
                <Trilha pathname={pathname} {...(isolado ? { nota: "dados isolados" } : {})} />
                <div className="ml-auto flex items-center gap-2">
                  <BotaoBusca />
                  <ProjectActions />
                </div>
              </header>
              <main className="min-w-0 flex-1 overflow-auto p-4 pb-24 sm:p-6 sm:pb-24 md:pb-6">
                {(pathname === "/" || pathname === "/empresa" || pathname === "/upload" || pathname === "/indices") && (
                  <EtapasIniciais pathname={pathname} />
                )}
                <Outlet />
              </main>
            </div>
          </div>
          <BarraInferior pathname={pathname} />
          <BuscaRapida />
        </SidebarProvider>
        <Toaster richColors />
      </SagaProvider>
    </QueryClientProvider>
  );
}
