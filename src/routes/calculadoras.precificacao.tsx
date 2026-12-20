import { useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Download, FileDown, FileSpreadsheet, Plus, Sparkles, Upload } from "lucide-react";
import { toast } from "sonner";
import { NOME_REGIME, REGIMES, SUGESTAO_REGIME, empresaPadrao, type Regime } from "@/lib/precificacao/engine";
import { gerarPlanilha, lerPlanilha, mesclarProdutos, produtosExemplo } from "@/lib/precificacao/excel";
import { gerarPdfPrecificacao, type TipoRelatorio } from "@/lib/precificacao/pdf";
import { nomeArquivoPreco } from "@/lib/precificacao/cores";
import { usePrecificacao } from "@/lib/precificacao/store";
import { mascaraCnpj } from "@/lib/simples/store";
import { baixarArquivo } from "@/lib/ncg/download";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CAMPO_GRANDE, CampoNum } from "@/components/precificacao/ui";
import { CustoTab } from "@/components/precificacao/CustoTab";
import { PrecoTab } from "@/components/precificacao/PrecoTab";
import { DreTab, useProdutoDre } from "@/components/precificacao/DreTab";

const ABAS = [
  { id: "custo", nome: "1. Formação do custo", relatorio: "custos", pdf: "Custos" },
  { id: "preco", nome: "2. Precificação", relatorio: "precos", pdf: "Precos" },
  { id: "dre", nome: "3. DRE do produto", relatorio: "dre", pdf: "DRE" },
] as const satisfies ReadonlyArray<{ id: string; nome: string; relatorio: TipoRelatorio; pdf: string }>;
type Aba = (typeof ABAS)[number]["id"];

const TITULO = "Precificação Inteligente | Ecommtabil";
const DESC = "Forme o custo, defina o preço de venda e analise a DRE de cada produto, com importação por Excel e relatórios em PDF.";

export const Route = createFileRoute("/calculadoras/precificacao")({
  validateSearch: (s: Record<string, unknown>): { aba?: Aba } => {
    const a = ABAS.find((x) => x.id === s["aba"]);
    return a ? { aba: a.id } : {};
  },
  head: () => ({
    meta: [
      { title: TITULO }, { name: "description", content: DESC },
      { property: "og:title", content: TITULO }, { property: "og:description", content: DESC },
      { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Precificacao,
});

const BOTAO = "inline-flex items-center justify-center gap-2 rounded-md border border-via-border bg-via-surface px-3 py-2 text-sm font-medium text-via-ink hover:bg-via-sub disabled:opacity-50";
const BOTAO_FORTE = "inline-flex items-center justify-center gap-2 rounded-md bg-via-ink px-3 py-2 text-sm font-medium text-via-on-ink hover:bg-via-ink/90 disabled:opacity-50";

function Precificacao() {
  const { aba = "custo" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { empresa, produtos, definirEmpresa, definirProdutos, adicionarProduto } = usePrecificacao();
  const dre = useProdutoDre();
  const arquivo = useRef<HTMLInputElement>(null);
  const [ocupado, setOcupado] = useState(false);
  const atual = ABAS.find((a) => a.id === aba) ?? ABAS[0];
  const novoId = () => crypto.randomUUID();

  const baixarPlanilha = async (modelo: boolean) => {
    const blob = await gerarPlanilha(modelo ? empresaPadrao() : empresa, modelo ? produtosExemplo(novoId) : produtos);
    baixarArquivo(blob, modelo ? "Ecommtabil_Precificacao_Modelo.xlsx" : nomeArquivoPreco(empresa.razaoSocial, "Dados", "xlsx"));
  };
  const importar = async (f: File) => {
    setOcupado(true);
    try {
      const lido = await lerPlanilha(await f.arrayBuffer());
      if (!lido.produtos.length) { toast.error(lido.avisos[0] ?? "Nenhum produto encontrado na planilha."); return; }
      const r = mesclarProdutos(produtos, lido.produtos, novoId);
      definirProdutos(r.produtos);
      if (lido.empresa) definirEmpresa(lido.empresa);
      toast.success(`${r.novos} produto(s) adicionados, ${r.atualizados} atualizados.`, lido.avisos.length ? { description: lido.avisos.slice(0, 3).join(" ") } : undefined);
    } catch {
      toast.error("Não consegui ler o arquivo. Use o modelo em Excel (.xlsx).");
    } finally {
      setOcupado(false);
      if (arquivo.current) arquivo.current.value = "";
    }
  };
  const gerarPdf = () => {
    if (atual.relatorio === "dre" && !(dre.produto && dre.resultado)) { toast.error("Escolha um produto com preço para gerar a DRE."); return; }
    const blob = gerarPdfPrecificacao(atual.relatorio, {
      empresa, produtos,
      ...(dre.produto && dre.resultado ? { dre: { produto: dre.produto, resultado: dre.resultado, descontoPct: dre.operacao.descontoPct } } : {}),
    });
    baixarArquivo(blob, nomeArquivoPreco(empresa.razaoSocial, atual.pdf, "pdf"));
  };
  const trocarRegime = (regime: Regime) => definirEmpresa({ regime, ...SUGESTAO_REGIME[regime] });

  return (
    <div className="space-y-6">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-via-gold">Calculadoras</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-via-ink md:text-3xl">Precificação Inteligente</h1>
        <p className="mt-2 text-sm text-via-muted">Do custo ao preço de venda e ao resultado de cada operação, produto a produto.</p>
      </div>

      <section aria-labelledby="empresa-titulo" className="rounded-xl border border-via-border bg-via-surface p-4 shadow-[var(--via-shadow)]">
        <h2 id="empresa-titulo" className="mb-3 text-sm font-semibold text-via-ink">Cadastro da empresa</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_0.9fr_1.5fr]">
          <label className="min-w-0 text-[11px] font-medium text-via-muted">Razão social
            <input value={empresa.razaoSocial} onChange={(ev) => definirEmpresa({ razaoSocial: ev.target.value })} placeholder="Nome da empresa" className={`${CAMPO_GRANDE} mt-1 block w-full`} />
          </label>
          <label className="min-w-0 text-[11px] font-medium text-via-muted">CNPJ
            <input value={empresa.cnpj} inputMode="numeric" onChange={(ev) => definirEmpresa({ cnpj: mascaraCnpj(ev.target.value) })} placeholder="00.000.000/0000-00" className={`${CAMPO_GRANDE} mt-1 block w-full`} />
          </label>
          <div className="min-w-0 text-[11px] font-medium text-via-muted">
            <span id="regime-rotulo">Regime tributário</span>
            <Select value={empresa.regime} onValueChange={(v) => trocarRegime(v as Regime)}>
              <SelectTrigger aria-labelledby="regime-rotulo" className="mt-1 h-9 w-full border-via-border bg-via-input text-sm text-via-ink"><SelectValue /></SelectTrigger>
              <SelectContent>{REGIMES.map((r) => <SelectItem key={r} value={r}>{NOME_REGIME[r]}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <label className="min-w-0 text-[11px] font-medium text-via-muted">Impostos sobre vendas (%)
            <CampoNum rotulo="Impostos sobre vendas padrão" casas={1} grande valor={empresa.impostoVendaPadrao} onChange={(v) => definirEmpresa({ impostoVendaPadrao: v ?? 0 })} className="mt-1 block w-full" />
          </label>
          <fieldset className="min-w-0 text-[11px] font-medium text-via-muted">
            <legend>Impostos da compra na formação do custo</legend>
            <div className="mt-1 grid grid-cols-2 gap-1 rounded-md border border-via-border bg-via-sub p-1">
              {([[true, "Incluir"], [false, "Excluir"]] as const).map(([v, n]) => (
                <button key={n} type="button" aria-pressed={empresa.impostosNoCusto === v} onClick={() => definirEmpresa({ impostosNoCusto: v })}
                  className={`h-7 rounded text-xs font-semibold transition-colors ${empresa.impostosNoCusto === v ? "bg-via-ink text-via-on-ink" : "text-via-muted hover:text-via-ink"}`}>{n}</button>
              ))}
            </div>
          </fieldset>
        </div>
        <p className="mt-3 text-xs text-via-muted">
          {empresa.impostosNoCusto ? "Os impostos pagos na compra ficam no custo do produto." : "Os impostos pagos na compra saem do custo, por serem créditos recuperáveis."}
          {" "}Ao trocar o regime, a alíquota e esta opção recebem uma sugestão inicial — ajuste conforme a empresa.
        </p>
      </section>

      <div className="flex flex-wrap gap-2">
        <input ref={arquivo} type="file" accept=".xlsx,.xls,.csv" className="sr-only" aria-label="Arquivo Excel de produtos" onChange={(ev) => { const f = ev.target.files?.[0]; if (f) void importar(f); }} />
        <button type="button" className={BOTAO} onClick={() => void baixarPlanilha(true)}><FileSpreadsheet className="h-4 w-4" />Baixar modelo</button>
        <button type="button" className={BOTAO_FORTE} disabled={ocupado} onClick={() => arquivo.current?.click()}><Upload className="h-4 w-4 text-via-gold" />Importar Excel</button>
        {produtos.length > 0 && <>
          <button type="button" className={BOTAO} onClick={() => void baixarPlanilha(false)}><Download className="h-4 w-4" />Exportar Excel</button>
          <button type="button" className={BOTAO} onClick={gerarPdf}><FileDown className="h-4 w-4" />Relatório PDF</button>
        </>}
      </div>

      {produtos.length === 0 ? (
        <section className="rounded-xl border border-dashed border-via-border bg-via-surface p-8 text-center">
          <h2 className="text-base font-semibold text-via-ink">Nenhum produto cadastrado</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-via-muted">Baixe o modelo, preencha no Excel e importe — ou comece adicionando um produto aqui.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button type="button" className={BOTAO} onClick={() => { adicionarProduto(); void navigate({ to: ".", search: {} }); }}><Plus className="h-4 w-4" />Adicionar produto</button>
            <button type="button" className={BOTAO} onClick={() => definirProdutos(produtosExemplo(novoId))}><Sparkles className="h-4 w-4" />Carregar exemplo</button>
          </div>
        </section>
      ) : (
        <>
          <div role="tablist" aria-label="Etapas da precificação" className="-mx-1 flex gap-1 overflow-x-auto border-b border-via-border px-1">
            {ABAS.map((a) => (
              <button key={a.id} type="button" role="tab" aria-selected={aba === a.id} onClick={() => void navigate({ to: ".", search: a.id === "custo" ? {} : { aba: a.id } })}
                className={`-mb-px shrink-0 border-b-2 px-3 py-2 text-sm font-medium transition-colors ${aba === a.id ? "border-via-gold text-via-ink" : "border-transparent text-via-muted hover:text-via-ink"}`}>{a.nome}</button>
            ))}
          </div>
          <div role="tabpanel" aria-label={atual.nome}>
            {aba === "custo" && <CustoTab />}
            {aba === "preco" && <PrecoTab />}
            {aba === "dre" && <DreTab />}
          </div>
        </>
      )}
    </div>
  );
}
