import { describe, it, expect } from "vitest";
import enLocale from "@/i18n/locales/en.json";
import viLocale from "@/i18n/locales/vi.json";

// Vietnamese diacritics regex to ensure no Vietnamese leaks into the English bundle
const VIETNAMESE_ACCENT_REGEX = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐ]/i;

describe("Macro Calendar Localization Parity", () => {
  it("ensures nav.calendar is present in both en and vi locales", () => {
    expect(enLocale.nav.calendar).toBeDefined();
    expect(viLocale.nav.calendar).toBeDefined();
    expect(enLocale.nav.calendar).toBe("Macro Calendar");
    expect(viLocale.nav.calendar).toBe("Lịch Vĩ Mô");
  });

  it("ensures all keys in macroCalendar bundle match 1:1 between en and vi", () => {
    const enKeys = Object.keys((enLocale as any).macroCalendar || {}).sort();
    const viKeys = Object.keys((viLocale as any).macroCalendar || {}).sort();

    expect(enKeys.length).toBeGreaterThanOrEqual(30);
    expect(enKeys).toEqual(viKeys);
  });

  it("ensures values in macroCalendar bundle are non-empty strings", () => {
    const enObj = (enLocale as any).macroCalendar;
    const viObj = (viLocale as any).macroCalendar;

    for (const key of Object.keys(enObj)) {
      expect(enObj[key]).toBeTruthy();
      expect(viObj[key]).toBeTruthy();
      expect(typeof enObj[key]).toBe("string");
      expect(typeof viObj[key]).toBe("string");
    }
  });

  it("verifies essential keys exist and English values have zero Vietnamese leakage", () => {
    const enObj = (enLocale as any).macroCalendar;
    const requiredKeys = [
      "title",
      "today",
      "month",
      "week",
      "day",
      "focusMode",
      "previous",
      "revised",
      "original",
      "consensus",
      "actual",
      "personalNote",
      "whyItMatters",
      "syncError",
    ];

    for (const k of requiredKeys) {
      expect(enObj[k]).toBeDefined();
      expect(VIETNAMESE_ACCENT_REGEX.test(enObj[k])).toBe(false);
    }
  });
});
