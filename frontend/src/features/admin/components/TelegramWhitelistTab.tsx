import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Loader2, Plus, Send, Trash2, Lock } from "lucide-react";
import { toast } from "sonner";
import { useAuthStore } from "@/features/auth";
import {
  addTelegramWhitelistApi,
  fetchTelegramWhitelistApi,
  removeTelegramWhitelistApi,
  type TelegramWhitelistEntry,
} from "../services/adminApi";

/**
 * Grants a Telegram account access to the bot.
 *
 * The bot re-reads this list on every command, so access changes here take
 * effect without restarting the bot process.
 */
export function TelegramWhitelistTab() {
  const { t } = useTranslation();
  const accessToken = useAuthStore((s) => s.accessToken);

  const [entries, setEntries] = useState<TelegramWhitelistEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [newId, setNewId] = useState("");
  const [newLabel, setNewLabel] = useState("");

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetchTelegramWhitelistApi(accessToken);
      setEntries(res?.entries || []);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Telegram whitelist.");
    } finally {
      setIsLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    const id = newId.trim();
    if (!/^\d+$/.test(id)) {
      toast.error(t("admin.telegram.invalidId", "Telegram user id phải là dãy số."));
      return;
    }

    setIsSaving(true);
    try {
      await addTelegramWhitelistApi(accessToken, id, newLabel.trim() || undefined);
      toast.success(t("admin.telegram.granted", "Đã cấp quyền sử dụng chatbot."));
      setNewId("");
      setNewLabel("");
      await load();
    } catch (err: any) {
      toast.error(err?.message || "Failed to grant access.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemove = async (entry: TelegramWhitelistEntry) => {
    try {
      await removeTelegramWhitelistApi(accessToken, entry.telegramUserId);
      toast.success(t("admin.telegram.revoked", "Đã thu hồi quyền."));
      await load();
    } catch (err: any) {
      toast.error(err?.message || "Failed to revoke access.");
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-card/80 border border-border rounded-card-md p-5 shadow-subtle">
        <div className="flex items-center gap-2.5 mb-1">
          <Send className="w-4 h-4 text-brand-yellow" />
          <h2 className="text-base font-bold text-foreground">
            {t("admin.telegram.title", "Telegram Chatbot Whitelist")}
          </h2>
        </div>
        <p className="text-xs text-muted-foreground mb-4">
          {t(
            "admin.telegram.subtitle",
            "Chỉ những Telegram ID trong danh sách này mới sử dụng được chatbot."
          )}
        </p>

        <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-2">
          <input
            value={newId}
            onChange={(e) => setNewId(e.target.value)}
            inputMode="numeric"
            placeholder={t("admin.telegram.idPlaceholder", "Telegram user id (ví dụ: 123456789)")}
            className="flex-1 bg-background border border-border hover:border-brand-yellow/50 focus:border-brand-yellow rounded-pill px-4 py-2 text-xs text-foreground outline-none transition"
          />
          <input
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder={t("admin.telegram.labelPlaceholder", "Ghi chú (tên người dùng)")}
            className="flex-1 bg-background border border-border hover:border-brand-yellow/50 focus:border-brand-yellow rounded-pill px-4 py-2 text-xs text-foreground outline-none transition"
          />
          <button
            type="submit"
            disabled={isSaving}
            className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-pill bg-brand-yellow text-black text-xs font-bold shadow-subtle transition disabled:opacity-60 cursor-pointer"
          >
            {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{t("admin.telegram.add", "Cấp quyền")}</span>
          </button>
        </form>
      </div>

      <div className="bg-card/80 border border-border rounded-card-md shadow-subtle overflow-hidden">
        {isLoading ? (
          <div className="p-8 flex items-center justify-center text-xs text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin text-brand-yellow mr-2" />
            {t("admin.telegram.loading", "Đang tải danh sách...")}
          </div>
        ) : entries.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground">
            {t("admin.telegram.empty", "Chưa có Telegram ID nào được cấp quyền.")}
          </div>
        ) : (
          <ul className="divide-y divide-border/70">
            {entries.map((entry) => (
              <li
                key={`${entry.source}-${entry.telegramUserId}`}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-foreground tabular-nums">
                    {entry.telegramUserId}
                  </div>
                  <div className="text-2xs text-muted-foreground truncate">{entry.label || "—"}</div>
                </div>

                {entry.source === "env" ? (
                  <span className="flex items-center gap-1 text-2xs text-muted-foreground px-2 py-1 rounded-pill border border-border">
                    <Lock className="w-3 h-3" />
                    {t("admin.telegram.fromEnv", "Cố định trong .env")}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleRemove(entry)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-pill border border-border text-2xs font-bold text-muted-foreground hover:text-financial-down hover:border-financial-down/40 transition cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    {t("admin.telegram.revoke", "Thu hồi")}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
