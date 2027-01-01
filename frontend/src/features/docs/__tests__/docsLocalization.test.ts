import { describe, it, expect } from "vitest";
import { getDocsBundle, docsBundleEn, docsBundleVi } from "../content";

describe("Docs Localization and Modular Architecture", () => {
  it("should return Vietnamese bundle when language is 'vi' or starts with 'vi'", () => {
    const bundleVi = getDocsBundle("vi");
    expect(bundleVi.uiStrings.breadcrumbRoot).toBe("Tài liệu");
    expect(bundleVi.uiStrings.toChart).toBe("Đến Biểu đồ");

    const bundleViVN = getDocsBundle("vi-VN");
    expect(bundleViVN.uiStrings.breadcrumbRoot).toBe("Tài liệu");
  });

  it("should return English bundle when language is 'en' or defaults for other locales", () => {
    const bundleEn = getDocsBundle("en");
    expect(bundleEn.uiStrings.breadcrumbRoot).toBe("Documentation");
    expect(bundleEn.uiStrings.toChart).toBe("To Chart");

    // Fallback for other locales (ja, ko, zh-CN, etc.)
    const bundleJa = getDocsBundle("ja");
    expect(bundleJa.uiStrings.breadcrumbRoot).toBe("Documentation");

    const bundleUndefined = getDocsBundle(undefined);
    expect(bundleUndefined.uiStrings.breadcrumbRoot).toBe("Documentation");
  });

  it("should contain exactly 31 sections in both English and Vietnamese bundles", () => {
    const enKeys = Object.keys(docsBundleEn.sections);
    const viKeys = Object.keys(docsBundleVi.sections);

    expect(enKeys.length).toBe(31);
    expect(viKeys.length).toBe(31);
    expect(enKeys.sort()).toEqual(viKeys.sort());
  });

  it("should have complete and valid categories with matching section IDs", () => {
    expect(docsBundleEn.categories.length).toBe(8);
    expect(docsBundleVi.categories.length).toBe(8);

    // Verify all item IDs map to valid sections
    for (const cat of docsBundleEn.categories) {
      expect(cat.title).toBeTruthy();
      for (const item of cat.items) {
        expect(docsBundleEn.sections[item.id]).toBeDefined();
        expect(docsBundleVi.sections[item.id]).toBeDefined();
      }
    }
  });

  it("should have matching TOC anchor IDs between English and Vietnamese for seamless navigation", () => {
    for (const [sectionId, viTocs] of Object.entries(docsBundleVi.tableOfContents)) {
      const enTocs = docsBundleEn.tableOfContents[sectionId];
      expect(enTocs).toBeDefined();
      expect(enTocs.length).toBe(viTocs.length);

      const viIds = viTocs.map((t) => t.id);
      const enIds = enTocs.map((t) => t.id);
      expect(enIds).toEqual(viIds);
    }
  });
});
