import { describe, expect, it } from "vitest";
import { parseMes, parseNumero } from "./import";
describe("datas e números da importação", () => {
  it.each([["2026-07-31", "2026-07"], ["31/07/2026 13:21", "2026-07"], ["07/2026", "2026-07"], ["31 de julho de 2026 13:21 hs.", "2026-07"], ["jul/2026", "2026-07"]])("%s", (e, s) => expect(parseMes(e)).toBe(s));
  it("números brasileiros", () => { expect(parseNumero("R$ 1.234,56")).toBe(1234.56); expect(parseNumero("-12,5")).toBe(-12.5); expect(parseNumero("")).toBeNull(); });
});
