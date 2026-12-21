import { useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Download, FileDown, FileSpreadsheet, Plus, Sparkles, Upload } from "lucide-react";
import { toast } from "sonner";
import { ATIVIDADES, NOME_ATIVIDADE, type Atividade, CAMPOS_REGIME, ITENS_CUSTO, NOME_REGIME, NOTA_REGIME, REGIMES, empresaPadrao, impostosVendaEmpresa, sugestaoRegime, type Regime } from "@/lib/precificacao/engine";
import { gerarPlanilha, lerPlanilha, mesclarProdutos, produtosExemplo } from "@/lib/precificacao/excel";
import { gerarPdfPrecificacao, type TipoRelatorio } from "@/lib/precificacao/pdf";
import { nomeArquivoPreco, pct2 } from "@/lib/precificacao/cores";
import { usePrecificacao } from "@/lib/precificacao/store";
import { mascaraCnpj } from "@/lib/simples/store";
import { baixarArquivo } from "@/lib/ncg/download";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CAMPO_GRANDE, CampoNum } from "@/components/precificacao/ui";
import { CustoTab } from "@/components/precificacao/CustoTab";
import { PrecoTab } from "@/components/precificacao/PrecoTab";
import { MargemTab } from "@/components/precificacao/MargemTab";
import { DreTab, useProdutoDre } from "@/components/precificacao/DreTab";

const ABAS = [
  { id: "custo", nome: "1. Formação do custo", relatorio: "custos", pdf: "Custos" },
  { id: "preco", nome: "2. Precificação", relatorio: "precos", pdf: "Precos" },
  { id: "dre", nome: "3. DRE do produto", relatorio: "dre", pdf: "DRE" },
  { id: "margem", nome: "4. Análise de margem", relatorio: "margens", pdf: "Margens" },
] as const satisfies ReadonlyArray<{ id: string; nome: string; relatorio: TipoRelatorio; pdf: string }>;
type Aba = (typeof ABAS)[number]["id"];

const TITULO = "Precificação Inteligente | Ecommtabil";
const DESC = "Forme o custo, calcule o preço sugerido com os impostos do regime, compare com o preço de mercado e analise a DRE de cada produto.";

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
  const trocarRegime = (regime: Regime) => definirEmpresa({ regime, ...sugestaoRegime(regime, empresa.atividade) });
  const impostos = impostosVendaEmpresa(empresa);

  return (
    <div className="space-y-6">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-via-gold">Calculadoras</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-via-ink md:text-3xl">Precificação Inteligente</h1>
        <p className="mt-2 text-sm text-via-muted">Do custo ao preço de venda e ao resultado de cada operação, produto a produto.</p>
      </div>

      <section aria-labelledby="empresa-titulo" className="rounded-xl border border-via-border bg-via-surface p-4 shadow-[var(--via-shadow)]">
        <h2 id="empresa-titulo" className="mb-3 text-sm font-semibold text-via-ink">Cadastro da empresa</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="min-w-0 text-[11px] font-medium text-via-muted">Razão social
            <input value={empresa.razaoSocial} onChange={(ev) => definirEmpresa({ razaoSocial: ev.target.value })} placeholder="Nome da empresa" className={`${CAMPO_GRANDE} mt-1 block w-full`} />
          </label>
          <label className="min-w-0 text-[11px] font-medium text-via-muted">CNPJ
            <input value={empresa.cnpj} inputMode="numeric" onChange={(ev) => definirEmpresa({ cnpj: mascaraCnpj(ev.target.value) })} placeholder="00.000.000/0000-00" className={`${CAMPO_GRANDE} mt-1 block w-full`} />
          </label>
          <div className="min-w-0 text-[11px] font-medium text-via-muted">
            <span id="atividade-rotulo">Atividade da empresa</span>
            <Select value={empresa.atividade} onValueChange={(v) => definirEmpresa({ atividade: v as Atividade })}>
              <SelectTrigger aria-labelledby="atividade-rotulo" className="mt-1 h-9 w-full border-via-border bg-via-input text-sm text-via-ink"><SelectValue /></SelectTrigger>
              <SelectContent>{ATIVIDADES.map((a) => <SelectItem key={a} value={a}>{NOME_ATIVIDADE[a]}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="min-w-0 text-[11px] font-medium text-via-muted">
            <span id="regime-rotulo">Regime tributário</span>
            <Select value={empresa.regime} onValueChange={(v) => trocarRegime(v as Regime)}>
              <SelectTrigger aria-labelledby="regime-rotulo" className="mt-1 h-9 w-full border-via-border bg-via-input text-sm text-via-ink"><SelectValue /></SelectTrigger>
              <SelectContent>{REGIMES.map((r) => <SelectItem key={r} value={r}>{NOME_REGIME[r]}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>

        <div className="mt-4 grid gap-4 xl:grid-cols-2">
          <fieldset className="min-w-0 rounded-lg border border-via-border p-3">
            <legend className="px-1 text-xs font-semibold text-via-ink">Impostos sobre a venda — {NOME_REGIME[empresa.regime]}</legend>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {CAMPOS_REGIME[empresa.regime].map((c) => (
                <label key={c.chave} className={`min-w-0 text-[11px] font-medium text-via-muted ${c.tipo === "moeda" || c.chave === "outros" || c.chave === "das" ? "col-span-2" : ""}`}>{c.rotulo}
                  <CampoNum rotulo={c.rotulo} casas={2} grande valor={empresa.impostosVenda[c.chave] ?? 0} placeholder="0,00"
                    onChange={(v) => definirEmpresa({ impostosVenda: { ...empresa.impostosVenda, [c.chave]: v ?? 0 } })} className="mt-1 block w-full" />
                </label>
              ))}
            </div>
            <p className="mt-3 text-sm text-via-ink">Total sobre a venda: <b className="tabular-nums" data-testid="total-impostos-venda">{pct2(impostos.total)}</b></p>
            <p className="mt-1 text-xs text-via-muted">{NOTA_REGIME[empresa.regime]}</p>
          </fieldset>

          <fieldset className="min-w-0 rounded-lg border border-via-border p-3">
            <legend className="px-1 text-xs font-semibold text-via-ink">O que compõe o custo do produto</legend>
            <div className="grid gap-x-4 gap-y-2.5 sm:grid-cols-2">
              <label className="flex items-center gap-2 text-sm text-via-muted"><Checkbox checked disabled aria-label="Mercadoria / insumos" />Mercadoria / insumos (sempre)</label>
              {ITENS_CUSTO.map((i) => (
                <label key={i.chave} className="flex items-center gap-2 text-sm text-via-ink">
                  <Checkbox checked={empresa.compoeCusto[i.chave]} onCheckedChange={(v) => definirEmpresa({ compoeCusto: { ...empresa.compoeCusto, [i.chave]: v === true } })} />
                  {i.rotulo}
                </label>
              ))}
            </div>
            <div className="mt-3 rounded-md border border-via-border bg-via-sub p-3">
              <p className="text-xs text-via-ink">{empresa.atividade === "industria"
                ? "Indústria: a sugestão exclui o IPI da compra no Lucro Presumido ou Real, simulando seu aproveitamento como crédito. No Simples e MEI, mantém o IPI no custo."
                : "Revenda e serviço: a sugestão mantém o IPI da compra no custo. Operações especiais devem ser avaliadas pelo responsável tributário."}</p>
              <p className="mt-1 text-xs text-via-muted">A atividade não garante direito a crédito. Confirme regime, produto e operação antes de excluir impostos. Alterar a atividade preserva suas escolhas atuais.</p>
              <button type="button" className={`${BOTAO} mt-2`} onClick={() => definirEmpresa({ compoeCusto: sugestaoRegime(empresa.regime, empresa.atividade).compoeCusto })}>Aplicar sugestão de créditos</button>
            </div>
            <p className="mt-3 text-xs text-via-muted">Imposto da compra desmarcado é tratado como crédito recuperável e sai do custo. Os demais itens desmarcados ficam fora do custo e do preço.</p>
          </fieldset>
        </div>
        <p className="mt-3 text-xs text-via-muted">Ao trocar o regime, os impostos e a composição do custo recebem uma sugestão inicial — ajuste conforme a empresa.</p>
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
            {aba === "margem" && <MargemTab />}
          </div>
        </>
      )}
    </div>
  );
}
