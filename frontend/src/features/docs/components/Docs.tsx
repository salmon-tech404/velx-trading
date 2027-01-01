import { useState, useMemo, useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  Copy,
  Search,
  BarChart2,
  ChevronRight,
} from "lucide-react";
import { toast } from "sonner";
import { Link } from "react-router";
import { getDocsBundle } from "../content";
import type { CodeLang, OsTab } from "../types";

export function Docs() {
  const { i18n } = useTranslation();
  const bundle = useMemo(() => getDocsBundle(i18n.language), [i18n.language]);

  const [activeSection, setActiveSection] = useState("quickstart");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategoryTab, setActiveCategoryTab] = useState("getting-started");

  // Code Block interactive tabs
  const [codeLang, setCodeLang] = useState<CodeLang>("typescript");
  const [osTab, setOsTab] = useState<OsTab>("unix");
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);

  const categories = bundle.categories;
  const ui = bundle.uiStrings;

  // Ensure active category syncs if category tab or active section changes
  useEffect(() => {
    const parentCat = categories.find((cat) => cat.items.some((it) => it.id === activeSection));
    if (parentCat && parentCat.id !== activeCategoryTab) {
      setActiveCategoryTab(parentCat.id);
    }
  }, [categories, activeSection, activeCategoryTab]);

  const activeCategory = useMemo(() => {
    return categories.find((cat) => cat.items.some((it) => it.id === activeSection)) || categories[0];
  }, [categories, activeSection]);

  const activeCategoryTitle = activeCategory?.title || ui.breadcrumbSub;

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCodeId(id);
    toast.success(ui.copiedCodeToast);
    setTimeout(() => setCopiedCodeId(null), 2000);
  };

  const currentToc = useMemo(() => {
    return bundle.tableOfContents[activeSection] || bundle.tableOfContents["quickstart"] || [];
  }, [bundle, activeSection]);

  const filteredCategories = useMemo(() => {
    if (!searchQuery.trim()) return categories;
    const q = searchQuery.toLowerCase();
    return categories.map((cat) => ({
      ...cat,
      items: cat.items.filter(
        (item) => item.label.toLowerCase().includes(q) || cat.title.toLowerCase().includes(q)
      ),
    })).filter((cat) => cat.items.length > 0);
  }, [categories, searchQuery]);

  // Sync active category tab when clicking sub-items
  const handleSelectSection = (itemId: string) => {
    setActiveSection(itemId);
    const parentCat = categories.find((cat) => cat.items.some((it) => it.id === itemId));
    if (parentCat) {
      setActiveCategoryTab(parentCat.id);
    }
  };

  const ActiveSectionComponent = bundle.sections[activeSection] || bundle.sections["quickstart"];

  return (
    <div className="flex-1 w-full h-full min-h-0 flex flex-col bg-background text-foreground select-none overflow-hidden font-sans">
      {/* Constrained Max-Width Centered Container */}
      <div className="max-w-[1600px] mx-auto w-full h-full flex flex-col p-3 sm:p-4 space-y-3 min-h-0 overflow-hidden">
        {/* ========================================================================= */}
        {/* 1. TOP SUB-HEADER (OpenAI Platform Style Minimalist Bar) */}
        {/* ========================================================================= */}
        <div className="rounded-card-md border border-border bg-card/90 backdrop-blur-md shrink-0 px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3 shadow-subtle min-w-0 overflow-x-auto scrollbar-none">
        <div className="flex items-center gap-4 sm:gap-6 shrink-0">
          {/* Breadcrumb title */}
          <div className="flex items-center gap-2 text-xs text-muted-foreground shrink-0 whitespace-nowrap">
            <span className="text-foreground font-semibold">{ui.breadcrumbRoot}</span>
            <span>/</span>
            <span className="text-primary font-medium">{activeCategoryTitle}</span>
          </div>

          {/* Category Navigation Quick Buttons */}
          <div className="flex items-center gap-1 text-xs">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setActiveCategoryTab(cat.id);
                  if (cat.items.length > 0) {
                    setActiveSection(cat.items[0].id);
                  }
                }}
                className={`px-3 py-1 rounded-lg transition cursor-pointer whitespace-nowrap ${
                  activeCategoryTab === cat.id
                    ? "bg-muted text-foreground font-semibold border border-border/60"
                    : "text-muted-foreground hover:text-foreground font-normal"
                }`}
              >
                {cat.title}
              </button>
            ))}
          </div>
        </div>

        {/* Search Bar with Quick Filter */}
        <div className="relative w-48 sm:w-64">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder={ui.searchPlaceholder}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-12 py-1 text-xs rounded-lg border bg-background text-foreground placeholder:text-muted-foreground outline-none focus:border-border"
          />
          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-2xs tabular-nums text-muted-foreground bg-muted px-1.5 py-0.2 rounded border border-border/60">
            {ui.ctrlK}
          </span>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. THREE-COLUMN DOCUMENTATION VIEWPORT */}
      {/* ========================================================================= */}
      <div className="flex-1 min-h-0 flex rounded-card-lg border border-border bg-card/30 overflow-hidden shadow-subtle">
        {/* ======================================================================= */}
        {/* LEFT COLUMN: NAVIGATION SIDEBAR */}
        {/* ======================================================================= */}
        <aside className="w-64 lg:w-72 border-e border-border bg-card/40 overflow-y-auto shrink-0 p-3 space-y-6 hidden md:block">
          {filteredCategories.map((category) => (
            <div key={category.id} className="space-y-1.5">
              <div className="text-xs font-semibold text-foreground px-2.5 py-1">
                {category.title}
              </div>

              <div className="space-y-0.5">
                {category.items.map((item) => {
                  const isActive = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectSection(item.id)}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition cursor-pointer text-left ${
                        isActive
                          ? "bg-muted text-foreground font-semibold border border-border/60 shadow-2xs"
                          : "text-muted-foreground hover:bg-muted/50 hover:text-foreground font-normal"
                      }`}
                    >
                      <span className="truncate">{item.label}</span>
                      {isActive && <ChevronRight className="w-3.5 h-3.5 text-primary shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </aside>

        {/* ======================================================================= */}
        {/* MIDDLE COLUMN: MAIN DOCUMENTATION CONTENT */}
        {/* ======================================================================= */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-8 max-w-4xl mx-auto text-foreground/90 select-text">
          {ActiveSectionComponent && (
            <ActiveSectionComponent
              codeLang={codeLang}
              setCodeLang={setCodeLang}
              osTab={osTab}
              setOsTab={setOsTab}
              copiedCodeId={copiedCodeId}
              handleCopy={handleCopy}
              onNavigateSection={handleSelectSection}
            />
          )}
        </main>

        {/* ======================================================================= */}
        {/* RIGHT COLUMN: TABLE OF CONTENTS (On This Page - OpenAI Style) */}
        {/* ======================================================================= */}
        <aside className="w-64 border-s border-border bg-card/20 p-4 space-y-4 shrink-0 hidden xl:block overflow-y-auto">
          <div className="space-y-2">
            <span className="text-xs font-semibold text-foreground tracking-wide block">
              {ui.tocHeader}
            </span>

            <div className="space-y-1 border-s border-border ps-2.5">
              {currentToc.map((toc) => (
                <a
                  key={toc.id}
                  href={`#${toc.id}`}
                  className="block text-xs text-muted-foreground hover:text-foreground transition py-1 leading-snug"
                >
                  {toc.label}
                </a>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-border space-y-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(window.location.href);
                toast.success(ui.copiedPageToast);
              }}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-card hover:bg-muted text-xs text-muted-foreground hover:text-foreground transition cursor-pointer font-medium shadow-subtle"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{ui.copyPage}</span>
            </button>

            <Link
              to="/chart"
              className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-brand-yellow/30 bg-brand-yellow/10 hover:bg-brand-yellow/20 text-xs text-brand-yellow transition cursor-pointer font-medium shadow-subtle"
            >
              <BarChart2 className="w-3.5 h-3.5" />
              <span>{ui.toChart}</span>
            </Link>
          </div>
        </aside>
      </div>
      </div>
    </div>
  );
}
