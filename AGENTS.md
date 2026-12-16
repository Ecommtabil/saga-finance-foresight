<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

# Agentes — leia antes de codar

1. Leia **[`docs/CONTEXTO.md`](docs/CONTEXTO.md)** por completo.
2. Trabalhe só via **Issue → branch → PR** (nunca commit direto em `main` sem PR).
3. Mencione a Issue no PR (`Closes #N`), valide, liste riscos e próximos passos.
4. Não reescreva engines/modelos existentes; estenda via ETL/`DadosImportados`.
5. Preferir soluções simples; GLiNER é fallback, não caminho feliz.
6. O Dashboard do Planejamento é compartilhado entre `/planejamento` e `/planejamento/dashboard`, mantendo a entrada do módulo e o link legado consistentes.
7. A entrada do app passa pela tela de seleção de projeto (`SelecaoProjeto`), controlada pela flag de sessão `saga.selecao.ok` (`CHAVE_SELECAO`) verificada em `src/routes/__root.tsx`; não remover essa barreira.

## NCG presentation
- Keep NCG premise mapping and chart data in a browser-safe presentation module and reuse the existing pure engine for both report and dashboard, so calculations cannot drift between views.
- Adapt NCG simulations through target average balances and call the existing engine; keep simulation controls separate from saved premises so experiments never overwrite source inputs.
- Store NCG analysis snapshots under project-scoped browser keys and recalculate from saved premises on opening/comparison; generate Excel and PDF locally from shared report data and capture the actual dashboard charts for PDF fidelity.

## Estudo de Volatilidade
- Keep volatility statistics in the pure `src/lib/volatilidade/stats.ts` module with unit tests; screens, PDF, Excel and diagnosis all read from it so numbers never drift between views.
- Volatility state lives in a Zustand store persisted under a `saga.*` browser key (rehydrated after mount) so studies follow the active local project; PDF captures the Relatório tab's live charts (`data-vol-chart`) and Excel writes native formulas with cached values.

## Análise PVM
- PVM math lives only in the pure `src/lib/pvm.ts` (tested, including reconciliation Volume + Preço + Mix = R1 − R0); dashboard, insights and exports consume its results. Import/format/export helpers live in `src/lib/analise-pvm/`, and the screen reuses the Ecommtabil UI tokens from `src/components/volatilidade/ui.tsx` via `.vol-tool.pvm-tool`.
- PVM base, client name and controls persist in a Zustand store under a `saga.*` key (rehydrated after mount); styled Excel exports use `xlsx-js-style` because plain SheetJS drops cell styles.

## Análise de Viabilidade
- Financial math (VPL/TIR/payback/CAUE/bisection/pt-BR formatting) lives only in the pure `src/lib/finance.ts`; each study is a pure module in `src/lib/viabilidade/` that returns a generic `RelatorioEstudo` (blocks, KPIs, parecer) so the page, comparator, PDF, Excel and summary text never recompute differently. Reference values are locked in `validacao.test.ts` — fix formulas, never the expected values.
- Study screens share `EstudoPagina` and persist premises, client header and saved scenarios under `saga.viabilidade.*` keys (follow the active local project); opening a scenario writes it to the study key before navigating.

## Cálculo do Simples Nacional
- Simples Nacional math lives only in the pure `src/lib/simples/calculo.ts` (tested, including the 2.825,71 reference case); screens, PDF and Excel read its `ResultadoEmpresa`. Tax tables are versioned by year (`tabelaParaAno` picks the latest version ≤ company year) and stay user-editable, so law changes never require code changes.
- Next-month rate projection (`src/lib/simples/projecao.ts`, tested) only feeds the current-month preview into the shared engine (`rbt12ParaMes`/`calcularMesAnexo`), so projected and calculated rates never diverge; the preview is stored on the company record. The client A4 report (`relatorio-projecao.ts`) only reads `projetarAliquota`/`calcularEmpresa` results, never recalculates.
- Companies, table versions and import history persist in a Zustand store under a `saga.*` key (rehydrated in the `/calculadoras` layout); imports always go through `montarPrevia` → `aplicarPrevia` and snapshot the previous data so the last import can be undone.

## Diagnostic scoring
- Keep deterministic logistic diagnostic scoring and aggregation in the pure `src/lib/saga/diagnostico-score.ts` module, anchored at the configured warning/healthy thresholds; cards, ranking and group scores consume the same unrounded evaluation to avoid premature saturation and divergent scores.
- Keep editable indicator thresholds and direction metadata in the browser-safe `diagnostico-referencias` module, validate before applying, and persist them under a project-scoped `saga.*` key; scoring, status, interpretation and exported references must all consume the same saved thresholds to prevent contradictory diagnoses.

## Saga Mini
- Marketplace DRE math lives only in the pure `src/lib/mini/engine.ts` (tested): cancelled lines zero everything, fees normalized positive, Simples per line (company→month→client default), fixed costs never split by channel. Screens, simulators and the PPTX (`src/lib/mini/pptx.ts`) all read from it.
- Saga Mini data is in Lovable Cloud tables `mini_*` (per-user RLS) behind the `_authenticated` gate at `/saga-mini`; imports replace only the months present in the file.

## Importação por demonstração
- Partial imports (DRE, Balanço, DFC, Premissas, Complementos) live in `src/lib/saga/importacao-parcial.ts`, keep the `DadosImportados` shape and mark presence in `partes` (absent = legacy full import) so existing screens keep working; reports check `partesDe` to show only imported parts.
- An imported DFC (`dados.dfc`, from the DFC sheet or OFX/Fluxo Reverso transactions grouped by year) takes precedence over the DRE+BP reconstruction in the laudo; the full template does not ship a DFC sheet so sample values never leak into analyses.

## Fluxo de caixa (DRE + Balanço)
- Direct and indirect cash flow both derive from `fluxoCaixaBase` in `src/lib/saga/calculations.ts` (balance-sheet deltas, real capex from Complementos when present, residual ANC line), so both always equal Δcaixa of the Balanço; the screen shows a reconciliation row. Tested in `fluxo-caixa.test.ts`.

## Laudo personalizável
- The Laudo lives in its own menu `/laudo` (before Valuation); sections are user-selected checkboxes persisted under `saga.laudo.secoes`, with "Três demonstrações" always first. Section tables come from `src/lib/saga/laudo-secoes.ts`; the diagnosis summary comes from `montarDiagnostico` (`diagnostico-montar.ts`), shared with the Diagnóstico screen, and its weights persist under `saga.diagnostico.pesos` so laudo and screen show the same scores.

## DRE presentation
- Use CDN asset pointers for shared logos and the compact symbol; convert the selected report logo to PNG data on dialog opening and pass it explicitly to PDF generation so preview/download share artwork. Keep only the padded favicon in public.
- Keep the CPC 51 preview in a browser-safe presentation adapter, reusing imported results and analytical rows; aggregated financial data cannot establish investment/financing classifications, so missing categories and subtotals stay null rather than inventing compliance or changing the engine.
- Laudo DRE selection is project-scoped and passed explicitly to preview/download; exported CPC 51 rows reuse the screen adapter, while the default gerencial export remains backward-compatible.

## Financial indicator presentation
- Keep indicator charts in a browser-safe presentation component consuming existing engines; show one metric at a time with explicit units and literal interpretations, without introducing diagnostic thresholds.

## Modelagem Financeira Básica
- Basic-mode analyses (Balanço Simplificado, Fluxo de Caixa, Diagnóstico) read only DRE + caixa, dívida total and PL through the pure `src/lib/saga/basico.ts` (tested); never show the balance accounts the basic parser fills with placeholders, and keep unexplained cash movement in one undetailed line rather than estimating accounts.

## Etapas iniciais
- Entry order (cadastro → tipo de dados → importação → índices) and the rule that unlocks the other sidebar groups live in the pure `src/lib/saga/etapas-iniciais.ts` (tested); the sidebar and the `EtapasIniciais` stepper both read it, so the order and the unlock rule cannot diverge.
