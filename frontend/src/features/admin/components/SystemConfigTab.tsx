import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Sliders, Save, History, RefreshCw, ShieldAlert, Cpu, Sparkles } from "lucide-react";
import { useAdminStore } from "../stores/adminStore";
import { useAuthStore } from "@/features/auth";
import { toast } from "sonner";

export function SystemConfigTab() {
  const { t, i18n } = useTranslation();
  const { accessToken } = useAuthStore();
  const { configs, configsLoading, loadConfigs, updateConfigs, configHistory, loadConfigHistory } = useAdminStore();

  const [activeCategory, setActiveCategory] = useState<"risk" | "strategy" | "llm">("risk");
  const [formValues, setFormValues] = useState<Record<string, any>>({});
  const [reason, setReason] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  const isVi = i18n.language === "vi";
  const localeStr = isVi ? "vi-VN" : "en-US";

  useEffect(() => {
    loadConfigs(accessToken);
    loadConfigHistory(accessToken, activeCategory);
  }, [accessToken, activeCategory, loadConfigs, loadConfigHistory]);

  useEffect(() => {
    if (configs && configs[activeCategory]) {
      const initial: Record<string, any> = {};
      configs[activeCategory].forEach((item) => {
        initial[item.key] = item.value;
      });
      setFormValues(initial);
    }
  }, [configs, activeCategory]);

  const handleInputChange = (key: string, val: any, type: string) => {
    const parsed = type === "number" ? Number(val) : type === "boolean" ? Boolean(val) : val;
    setFormValues((prev) => ({ ...prev, [key]: parsed }));
  };

  const handleSave = async () => {
    if (!reason.trim()) {
      toast.error(t("admin.configs.reasonRequired"));
      return;
    }
    try {
      setIsSaving(true);
      const success = await updateConfigs(accessToken, activeCategory, formValues, reason.trim());
      if (success) {
        toast.success(t("admin.configs.saveSuccess", { category: activeCategory.toUpperCase() }));
        setReason("");
      } else {
        toast.error(t("admin.configs.saveFailed"));
      }
    } catch (e: any) {
      toast.error(e.message || t("admin.configs.saveFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  const currentItems = configs[activeCategory] || [];

  return (
    <div className="space-y-6">
      {/* Category selector & actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2 p-1 bg-card rounded-pill border border-border shrink-0">
          <button
            type="button"
            onClick={() => setActiveCategory("risk")}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-pill transition-colors duration-150 cursor-pointer whitespace-nowrap select-none shrink-0 ${
              activeCategory === "risk"
                ? "bg-brand-yellow text-brand-dark shadow-subtle"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>{t("admin.configs.tabRisk")}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveCategory("strategy")}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-pill transition-colors duration-150 cursor-pointer whitespace-nowrap select-none shrink-0 ${
              activeCategory === "strategy"
                ? "bg-brand-yellow text-brand-dark shadow-subtle"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>{t("admin.configs.tabStrategy")}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveCategory("llm")}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-pill transition-colors duration-150 cursor-pointer whitespace-nowrap select-none shrink-0 ${
              activeCategory === "llm"
                ? "bg-brand-yellow text-brand-dark shadow-subtle"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t("admin.configs.tabLlm")}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              loadConfigs(accessToken);
              loadConfigHistory(accessToken, activeCategory);
            }}
            className="p-2 text-muted-foreground hover:text-foreground bg-card border border-border rounded-pill hover:bg-muted transition cursor-pointer"
            title={t("macroCalendar.refresh", "Refresh")}
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowHistoryModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-card border border-border rounded-pill hover:bg-muted transition text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            <span>{t("admin.configs.historyBtn")}</span>
          </button>
        </div>
      </div>

      {/* Notice info */}
      <div className="p-3 bg-brand-yellow/10 border border-brand-yellow/20 rounded-card-md text-xs text-foreground flex items-start gap-2.5">
        <Sliders className="w-4 h-4 text-brand-yellow shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-brand-yellow">{t("admin.configs.title")}</p>
          <p className="text-muted-foreground text-2xs mt-0.5">
            {t("admin.configs.subtitle")}
          </p>
        </div>
      </div>

      {/* Grid of parameters */}
      {configsLoading ? (
        <div className="py-12 text-center text-xs text-muted-foreground">{t("macroCalendar.loading", "Loading...")}</div>
      ) : (
        <div key={activeCategory} className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-in fade-in duration-150">
          {currentItems.map((item) => (
            <div
              key={item.key}
              className="bg-card border border-border rounded-card-md p-4 space-y-2 hover:border-brand-yellow/30 transition shadow-subtle"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs text-foreground">{item.key}</span>
                <span className="text-2xs text-muted-foreground px-2 py-0.5 bg-muted rounded-full">
                  {item.value_type}
                </span>
              </div>
              <p className="text-2xs text-muted-foreground">
                {item.description || t("admin.configs.systemAlgoParam")}
              </p>

              <div className="pt-2">
                {item.value_type === "number" ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      step="any"
                      min={item.min_val ?? undefined}
                      max={item.max_val ?? undefined}
                      value={formValues[item.key] ?? ""}
                      onChange={(e) => handleInputChange(item.key, e.target.value, "number")}
                      className="w-full bg-background border border-border rounded-pill px-3 py-1.5 text-xs text-foreground tabular-nums focus:border-brand-yellow focus:outline-none"
                    />
                    {(item.min_val !== null || item.max_val !== null) && (
                      <span className="text-2xs text-muted-foreground shrink-0 tabular-nums">
                        [{item.min_val ?? "-∞"} .. {item.max_val ?? "+∞"}]
                      </span>
                    )}
                  </div>
                ) : item.value_type === "boolean" ? (
                  <label className="flex items-center gap-2 cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      checked={Boolean(formValues[item.key])}
                      onChange={(e) => handleInputChange(item.key, e.target.checked, "boolean")}
                      className="rounded accent-brand-yellow"
                    />
                    <span>{t("admin.configs.enable")}</span>
                  </label>
                ) : (
                  <input
                    type="text"
                    value={formValues[item.key] ?? ""}
                    onChange={(e) => handleInputChange(item.key, e.target.value, "string")}
                    className="w-full bg-background border border-border rounded-pill px-3 py-1.5 text-xs text-foreground focus:border-brand-yellow focus:outline-none"
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Save panel */}
      <div className="bg-card border border-border rounded-card-md p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shadow-card">
        <div className="flex-1">
          <input
            type="text"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t("admin.configs.reasonPlaceholder")}
            className="w-full bg-background border border-border rounded-pill px-4 py-2 text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-brand-yellow focus:outline-none"
          />
        </div>
        <button
          type="button"
          disabled={isSaving}
          onClick={handleSave}
          className="px-5 py-2 bg-brand-yellow hover:bg-brand-yellow-hover text-brand-dark font-bold text-xs rounded-pill shadow-subtle transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
        >
          <Save className="w-4 h-4" />
          <span>{isSaving ? t("admin.configs.savingBtn") : t("admin.configs.saveBtn")}</span>
        </button>
      </div>

      {/* History Modal */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-2xl bg-card border border-border rounded-card-md shadow-floating p-6 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
                <History className="w-4 h-4 text-brand-yellow" />
                <span>
                  {t("admin.configs.historyModalTitle")} - [{activeCategory.toUpperCase()}]
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="text-xs text-muted-foreground hover:text-foreground cursor-pointer"
              >
                {t("common.close")}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-3">
              {configHistory.length === 0 ? (
                <div className="text-center py-8 text-xs text-muted-foreground">
                  {t("admin.configs.noHistory")}
                </div>
              ) : (
                configHistory.map((h) => (
                  <div key={h.id} className="p-3 bg-background border border-border rounded-card-sm text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-brand-yellow">{h.key}</span>
                      <span className="text-2xs text-muted-foreground tabular-nums">
                        {new Date(h.created_at).toLocaleString(localeStr)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-2xs tabular-nums">
                      <span className="text-financial-down line-through bg-financial-down/10 px-1.5 py-0.5 rounded">
                        {JSON.stringify(h.old_value)}
                      </span>
                      <span>➔</span>
                      <span className="text-financial-up bg-financial-up/10 px-1.5 py-0.5 rounded">
                        {JSON.stringify(h.new_value)}
                      </span>
                    </div>
                    <div className="text-2xs text-muted-foreground flex justify-between pt-1">
                      <span>{t("admin.configs.by")} {h.changed_by_email || "Admin"}</span>
                      <span>{t("admin.configs.reasonPrefix")} <em>{h.reason || t("admin.configs.periodicUpdate")}</em></span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
