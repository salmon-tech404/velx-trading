import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  BookOpen,
  UploadCloud,
  FileText,
  Trash2,
  Search,
  CheckCircle2,
  AlertCircle,
  Layers,
  Sparkles,
  RefreshCw,
  ArrowRight,
  Database,
  Check,
} from "lucide-react";
import { useAdminStore } from "../stores/adminStore";
import { useAuthStore } from "@/features/auth";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function KnowledgeBaseTab() {
  const { t, i18n } = useTranslation();
  const { accessToken } = useAuthStore();
  const {
    knowledgeDocs,
    knowledgeLoading,
    knowledgeUploadLoading,
    loadKnowledgeDocs,
    uploadKnowledgeDoc,
    deleteKnowledgeDoc,
    testKnowledgeSearch,
  } = useAdminStore();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [docTitle, setDocTitle] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isVi = i18n.language === "vi";
  const localeStr = isVi ? "vi-VN" : "en-US";

  useEffect(() => {
    loadKnowledgeDocs(accessToken);
  }, [accessToken, loadKnowledgeDocs]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = [".pdf", ".epub", ".docx", ".txt", ".md"];
    const ext = "." + (file.name.split(".").pop()?.toLowerCase() || "");
    if (!allowed.includes(ext)) {
      toast.error(t("admin.knowledge.formatError", { ext }));
      return;
    }

    if (file.size > 25 * 1024 * 1024) {
      toast.error(t("admin.knowledge.sizeError"));
      return;
    }

    setSelectedFile(file);
    if (!docTitle) {
      setDocTitle(file.name.replace(/\.[^/.]+$/, ""));
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      toast.error(t("admin.knowledge.pleaseSelectFile"));
      return;
    }

    try {
      const res = await uploadKnowledgeDoc(accessToken, selectedFile, docTitle.trim() || undefined);
      if (res?.success) {
        toast.success(t("admin.knowledge.uploadSuccess"));
        setSelectedFile(null);
        setDocTitle("");
        if (fileInputRef.current) fileInputRef.current.value = "";
      } else {
        toast.error(res?.detail || t("admin.knowledge.uploadFailed"));
      }
    } catch (err: any) {
      toast.error(err?.message || t("admin.knowledge.uploadFailed"));
    }
  };

  const handleDelete = async (docId: string, _title?: string) => {
    if (!confirm(t("admin.knowledge.deleteConfirm"))) {
      return;
    }

    setDeletingId(docId);
    try {
      const ok = await deleteKnowledgeDoc(accessToken, docId);
      if (ok) {
        toast.success(t("admin.knowledge.deleteSuccess"));
        setSearchResults((prev) => prev.filter((r) => r.document_id !== docId));
      } else {
        toast.error(t("admin.knowledge.deleteFailed"));
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleSearchTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setSearching(true);
    try {
      const results = await testKnowledgeSearch(accessToken, searchQuery.trim(), 4);
      setSearchResults(results);
      if (results.length === 0) {
        toast.info(t("admin.knowledge.noResults"));
      }
    } catch (err: any) {
      toast.error(err?.message || t("admin.knowledge.searchFailed", { defaultValue: "Vector search error." }));
    } finally {
      setSearching(false);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (!bytes || bytes === 0) return "0 KB";
    const k = 1024;
    if (bytes < k * 1024) return `${(bytes / k).toFixed(1)} KB`;
    return `${(bytes / (k * k)).toFixed(2)} MB`;
  };

  const totalChunksAll = knowledgeDocs.reduce(
    (acc, d) => acc + (Number(d.total_chunks) || 0),
    0
  );

  return (
    <div className="space-y-6">
      {/* 1. Header Metrics & Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="bg-card border border-border rounded-card-md p-4 space-y-1">
          <div className="flex items-center justify-between text-2xs text-muted-foreground font-semibold">
            <span>{t("admin.knowledge.embeddedDocs")}</span>
            <BookOpen className="w-4 h-4 text-brand-yellow" />
          </div>
          <div className="text-2xl font-black text-foreground tabular-nums">
            {knowledgeDocs.length}
          </div>
          <div className="text-2xs text-muted-foreground">PDF, EPUB, DOCX, TXT, MD</div>
        </div>

        <div className="bg-card border border-border rounded-card-md p-4 space-y-1">
          <div className="flex items-center justify-between text-2xs text-muted-foreground font-semibold">
            <span>{t("admin.knowledge.totalVectorChunks")}</span>
            <Layers className="w-4 h-4 text-primary" />
          </div>
          <div className="text-2xl font-black text-foreground tabular-nums">
            {totalChunksAll}
          </div>
          <div className="text-2xs text-muted-foreground">~1,000 chars / chunk (150 overlap)</div>
        </div>

        <div className="bg-card border border-border rounded-card-md p-4 space-y-1">
          <div className="flex items-center justify-between text-2xs text-muted-foreground font-semibold">
            <span>{t("admin.knowledge.embeddingModel")}</span>
            <Sparkles className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-sm font-bold text-foreground">
            gemini-embedding-001
          </div>
          <div className="text-2xs text-emerald-500 font-bold">
            768 Dimensions • Gemini API
          </div>
        </div>

        <div className="bg-card border border-border rounded-card-md p-4 space-y-1">
          <div className="flex items-center justify-between text-2xs text-muted-foreground font-semibold">
            <span>{t("admin.knowledge.vectorDb")}</span>
            <Database className="w-4 h-4 text-financial-up" />
          </div>
          <div className="text-sm font-bold text-foreground">
            Supabase pgvector
          </div>
          <div className="text-2xs text-muted-foreground">
            HNSW Index (Cosine Ops)
          </div>
        </div>
      </div>

      {/* 2. Upload Document Card */}
      <div className="bg-card border border-border rounded-card-md p-5 space-y-4 shadow-subtle">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <UploadCloud className="w-4 h-4 text-brand-yellow" />
              {t("admin.knowledge.uploadTitle")}
            </h3>
            <p className="text-xs text-muted-foreground">
              {t("admin.knowledge.uploadDesc")}
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-2xs font-bold">
            {t("admin.knowledge.maxSizeNotice")}
          </span>
        </div>

        <form onSubmit={handleUpload} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* File drop zone / picker */}
            <div
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                "border-2 border-dashed rounded-card-md p-5 flex flex-col items-center justify-center text-center cursor-pointer transition-all",
                selectedFile
                  ? "border-brand-yellow/80 bg-brand-yellow/5"
                  : "border-border hover:border-brand-yellow/50 hover:bg-muted/30"
              )}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.epub,.docx,.txt,.md"
                onChange={handleFileSelect}
                className="hidden"
              />
              {selectedFile ? (
                <div className="space-y-1">
                  <CheckCircle2 className="w-8 h-8 text-brand-yellow mx-auto" />
                  <div className="text-xs font-bold text-foreground truncate max-w-[280px]">
                    {selectedFile.name}
                  </div>
                  <div className="text-2xs text-muted-foreground">
                    {formatFileSize(selectedFile.size)} • {t("admin.knowledge.readyToEmbed")}
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    className="text-2xs text-rose-500 hover:underline pt-1 block mx-auto"
                  >
                    {t("admin.knowledge.clearSelection")}
                  </button>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <UploadCloud className="w-8 h-8 text-muted-foreground mx-auto" />
                  <div className="text-xs font-semibold text-foreground">
                    {t("admin.knowledge.uploadDropzone")}
                  </div>
                  <div className="text-2xs text-muted-foreground">
                    {t("admin.knowledge.supportedFormats")}{" "}
                    <b className="text-foreground">.PDF, .EPUB, .DOCX, .TXT, .MD</b>
                  </div>
                </div>
              )}
            </div>

            {/* Document Title & Submit */}
            <div className="space-y-3 flex flex-col justify-between">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  {t("admin.knowledge.docTitleLabel")}
                </label>
                <input
                  type="text"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder={t("admin.knowledge.docTitlePlaceholder")}
                  className="w-full px-3 py-2 text-xs bg-muted/30 border border-border rounded-card-sm focus:outline-hidden focus:ring-1 focus:ring-brand-yellow text-foreground"
                />
                <p className="text-2xs text-muted-foreground leading-relaxed">
                  {t("admin.knowledge.docTitleDesc")}
                </p>
              </div>

              <button
                type="submit"
                disabled={!selectedFile || knowledgeUploadLoading}
                className={cn(
                  "w-full py-2.5 px-4 rounded-card-sm text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-subtle",
                  !selectedFile || knowledgeUploadLoading
                    ? "bg-muted text-muted-foreground cursor-not-allowed opacity-60"
                    : "bg-brand-yellow text-brand-dark hover:brightness-105 active:scale-[0.99]"
                )}
              >
                {knowledgeUploadLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>{t("admin.knowledge.uploadingBtn")}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>{t("admin.knowledge.uploadBtn")}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* 3. Vector Similarity Search Sandbox */}
      <div className="bg-card border border-border rounded-card-md p-5 space-y-4 shadow-subtle">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <Search className="w-4 h-4 text-primary" />
              {t("admin.knowledge.searchTitle")}
            </h3>
            <p className="text-xs text-muted-foreground">
              {t("admin.knowledge.semanticSandboxDesc")}
            </p>
          </div>
        </div>

        <form onSubmit={handleSearchTest} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t("admin.knowledge.searchPlaceholder")}
              className="w-full pl-9 pr-3 py-2 text-xs bg-muted/30 border border-border rounded-card-sm focus:outline-hidden focus:ring-1 focus:ring-primary text-foreground"
            />
          </div>
          <button
            type="submit"
            disabled={searching || !searchQuery.trim()}
            className={cn(
              "px-4 py-2 rounded-card-sm text-xs font-bold flex items-center gap-2 transition-all cursor-pointer",
              searching || !searchQuery.trim()
                ? "bg-muted text-muted-foreground cursor-not-allowed"
                : "bg-primary text-primary-foreground hover:bg-primary/90"
            )}
          >
            {searching ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ArrowRight className="w-3.5 h-3.5" />
            )}
            <span>{searching ? t("admin.knowledge.searchingBtn") : t("admin.knowledge.searchBtn")}</span>
          </button>
        </form>

        {/* Search Results Display */}
        {searchResults.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-border/40">
            <div className="text-2xs font-semibold text-muted-foreground flex items-center justify-between">
              <span>
                {t("admin.knowledge.matchesCount", { count: searchResults.length })}
              </span>
              <span className="text-2xs text-primary">Cosine Distance &lt;=&gt;</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {searchResults.map((r, i) => (
                <div
                  key={i}
                  className="p-3 rounded-card-sm bg-muted/40 border border-border/60 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-foreground truncate max-w-[220px]" title={r.document_title}>
                      {r.document_title}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 text-2xs font-bold">
                      {(r.similarity * 100).toFixed(1)}% {t("admin.knowledge.match")}
                    </span>
                  </div>
                  <div className="text-2xs text-muted-foreground flex items-center gap-2">
                    <span>Chunk #{r.chunk_index}</span>
                    {r.metadata?.page && <span>• {t("admin.knowledge.page")} {r.metadata.page}</span>}
                    {r.metadata?.section && <span>• {r.metadata.section}</span>}
                  </div>
                  <p className="text-2xs text-muted-foreground/90 line-clamp-3 leading-relaxed bg-background/60 p-2 rounded border border-border/40">
                    {r.content}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 4. Document List Table */}
      <div className="bg-card border border-border rounded-card-md overflow-hidden shadow-subtle">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <FileText className="w-4 h-4 text-brand-yellow" />
              {t("admin.knowledge.existingDocsTitle")} ({knowledgeDocs.length})
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {t("admin.knowledge.ragReadyDesc")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => loadKnowledgeDocs(accessToken)}
            disabled={knowledgeLoading}
            className="p-2 text-muted-foreground hover:text-foreground rounded-card-sm hover:bg-muted transition-all cursor-pointer"
            title={t("macroCalendar.refresh", "Refresh")}
          >
            <RefreshCw className={cn("w-4 h-4", knowledgeLoading && "animate-spin")} />
          </button>
        </div>

        {knowledgeLoading && knowledgeDocs.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground space-y-2">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto text-brand-yellow" />
            <div>{t("macroCalendar.loading", "Loading...")}</div>
          </div>
        ) : knowledgeDocs.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <BookOpen className="w-10 h-10 text-muted-foreground/40 mx-auto" />
            <div className="text-sm font-bold text-foreground">{t("admin.knowledge.noDocsFound")}</div>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              {t("admin.knowledge.uploadPrompt")}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-muted/40 text-muted-foreground border-b border-border text-2xs">
                  <th className="py-2.5 px-4 font-semibold">{t("admin.knowledge.colName")}</th>
                  <th className="py-2.5 px-3 font-semibold">{t("admin.knowledge.colFormat")}</th>
                  <th className="py-2.5 px-3 font-semibold">{t("admin.knowledge.colSize")}</th>
                  <th className="py-2.5 px-3 font-semibold">{t("admin.knowledge.colChunks")}</th>
                  <th className="py-2.5 px-3 font-semibold">{t("admin.knowledge.colStatus")}</th>
                  <th className="py-2.5 px-3 font-semibold">{t("admin.knowledge.colUploadedAt")}</th>
                  <th className="py-2.5 px-4 text-right font-semibold">{t("admin.knowledge.colActions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {knowledgeDocs.map((doc) => (
                  <tr key={doc.id} className="hover:bg-muted/20 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-foreground max-w-[280px] truncate" title={doc.title}>
                        {doc.title}
                      </div>
                      <div className="text-2xs text-muted-foreground truncate max-w-[280px]">
                        {doc.filename}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded text-2xs font-bold bg-muted text-foreground border border-border/60">
                        {doc.file_type || "TXT"}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-2xs text-muted-foreground tabular-nums">
                      {formatFileSize(doc.file_size)}
                    </td>
                    <td className="py-3 px-3 font-bold text-foreground tabular-nums">
                      {doc.total_chunks || 0}
                    </td>
                    <td className="py-3 px-3">
                      {doc.status === "ready" ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-2xs font-semibold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                          <Check className="w-3 h-3" />
                          Ready
                        </span>
                      ) : doc.status === "processing" ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-2xs font-semibold bg-amber-500/10 text-amber-500 border border-amber-500/20">
                          <RefreshCw className="w-3 h-3 animate-spin" />
                          Processing
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-2xs font-semibold bg-rose-500/10 text-rose-500 border border-rose-500/20" title={doc.error_message}>
                          <AlertCircle className="w-3 h-3" />
                          Failed
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-2xs text-muted-foreground">
                      {doc.created_at ? new Date(doc.created_at).toLocaleDateString(localeStr) : "—"}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        disabled={deletingId === doc.id}
                        onClick={() => handleDelete(doc.id, doc.title)}
                        className="p-1.5 text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 rounded transition-colors cursor-pointer"
                        title={t("admin.knowledge.deleteTooltip")}
                      >
                        {deletingId === doc.id ? (
                          <RefreshCw className="w-4 h-4 animate-spin text-rose-500" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
