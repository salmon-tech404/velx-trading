import type React from "react";

export type CodeLang = "typescript" | "python" | "curl";
export type OsTab = "unix" | "windows";

export interface NavSubItem {
  id: string;
  label: string;
}

export interface NavCategory {
  id: string;
  title: string;
  items: NavSubItem[];
}

export interface TocItem {
  id: string;
  label: string;
}

export interface DocUiStrings {
  breadcrumbRoot: string;
  breadcrumbSub: string;
  searchPlaceholder: string;
  ctrlK: string;
  tocHeader: string;
  copyPage: string;
  copiedPageToast: string;
  copiedCodeToast: string;
  toChart: string;
}

export interface DocSectionProps {
  codeLang: CodeLang;
  setCodeLang: (lang: CodeLang) => void;
  osTab: OsTab;
  setOsTab: (os: OsTab) => void;
  copiedCodeId: string | null;
  handleCopy: (text: string, id: string) => void;
  onNavigateSection?: (sectionId: string) => void;
}

export interface DocsBundle {
  categories: NavCategory[];
  tableOfContents: Record<string, TocItem[]>;
  uiStrings: DocUiStrings;
  sections: Record<string, React.FC<DocSectionProps>>;
}