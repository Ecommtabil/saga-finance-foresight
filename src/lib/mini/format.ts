const fmtBrl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtNum = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const fmtPct = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const ok = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
/** Evita "-0,00": zera valores que arredondam para zero. */
const semZeroNegativo = (v: number, casas: number) => (Math.abs(v) < 0.5 * 10 ** -casas ? 0 : v);

export const brl = (v: number | null | undefined) => (ok(v) ? fmtBrl.format(semZeroNegativo(v, 2)) : "N/D");
export const pct = (v: number | null | undefined) => (ok(v) ? `${fmtPct.format(semZeroNegativo(v, 1))}%` : "N/D");
export const pp = (v: number | null | undefined) => (ok(v) ? `${v > 0 ? "+" : ""}${fmtPct.format(semZeroNegativo(v, 1))} p.p.` : "N/D");
export const num = (v: number | null | undefined) => (ok(v) ? fmtNum.format(semZeroNegativo(v, 0)) : "N/D");

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MESES_LONGOS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
export const rotuloMes = (m: string) => { const [a, mm] = m.split("-"); return `${MESES[Number(mm) - 1] ?? mm}/${a?.slice(2)}`; };
export const rotuloMesLongo = (m: string) => { const [a, mm] = m.split("-"); return `${MESES_LONGOS[Number(mm) - 1] ?? mm} ${a}`; };
