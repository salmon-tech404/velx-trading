import { docsBundleVi } from "./docsContent.vi";
import { docsBundleEn } from "./docsContent.en";
import type { DocsBundle } from "../types";

export function getDocsBundle(language?: string): DocsBundle {
  if (language && language.toLowerCase().startsWith("vi")) {
    return docsBundleVi;
  }
  return docsBundleEn;
}

export { docsBundleVi, docsBundleEn };
export * from "../types";
