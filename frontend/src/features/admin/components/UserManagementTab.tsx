import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Users,
  Search,
  Lock,
  Unlock,
  Shield,
  LogOut,
  MessageSquare,
  ChevronRight,
  X,
  Send,
} from "lucide-react";
import { useAdminStore } from "../stores/adminStore";
import { useAuthStore } from "@/features/auth";
import { toast } from "sonner";

export function UserManagementTab() {
  const { t, i18n } = useTranslation();
  const { accessToken, user: currentUser } = useAuthStore();
  const {
    users,
    totalUsers,
    usersLoading,
    loadUsers,
    selectedUser,
    loadUserDetail,
    toggleUserStatus,
    changeUserRole,
    forceLogoutUser,
    addNote,
  } = useAdminStore();

  const [search, setSearch] = useState("");
  const [activeDrawerUserId, setActiveDrawerUserId] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");

  const isVi = i18n.language === "vi";
  const localeStr = isVi ? "vi-VN" : "en-US";

  useEffect(() => {
    loadUsers(accessToken, search);
  }, [accessToken, search, loadUsers]);

  const handleToggleStatus = async (u: any) => {
    if (u.id === currentUser?.id) {
      toast.error(t("admin.users.cannotLockSelf"));
      return;
    }
    const nextStatus = !u.is_active;
    try {
      await toggleUserStatus(accessToken, u.id, nextStatus);
      toast.success(
        t("admin.users.statusChangedSuccess", {
          email: u.email,
          status: nextStatus ? t("admin.users.active") : t("admin.users.locked"),
        })
      );
    } catch (e: any) {
      toast.error(e.message || t("admin.users.actionError"));
    }
  };

  const handleChangeRole = async (u: any) => {
    if (u.id === currentUser?.id) {
      toast.error(t("admin.users.cannotChangeSelfRole"));
      return;
    }
    const nextRole = u.role === "admin" ? "user" : "admin";
    try {
      await changeUserRole(accessToken, u.id, nextRole);
      toast.success(
        t("admin.users.roleChangedSuccess", {
          email: u.email,
          role: nextRole.toUpperCase(),
        })
      );
    } catch (e: any) {
      toast.error(e.message || t("admin.users.actionError"));
    }
  };

  const handleForceLogout = async (u: any) => {
    try {
      await forceLogoutUser(accessToken, u.id);
      toast.success(t("admin.users.forceLogoutSuccess", { email: u.email }));
    } catch (e: any) {
      toast.error(e.message || t("admin.users.actionError"));
    }
  };

  const handleOpenDetail = (userId: string) => {
    setActiveDrawerUserId(userId);
    loadUserDetail(accessToken, userId);
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim() || !activeDrawerUserId) return;
    try {
      await addNote(accessToken, activeDrawerUserId, noteText.trim());
      setNoteText("");
      toast.success(t("admin.users.noteSentSuccess"));
    } catch (e: any) {
      toast.error(e.message || t("admin.users.noteSentFailed"));
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("admin.users.searchPlaceholder")}
            className="w-full bg-card border border-border rounded-pill pl-9 pr-4 py-2 text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-brand-yellow focus:outline-none"
          />
        </div>
        <div className="text-2xs text-muted-foreground flex items-center gap-1.5 self-end sm:self-auto">
          <Users className="w-3.5 h-3.5" />
          <span>{t("admin.users.totalUsers", { count: totalUsers })}</span>
        </div>
      </div>

      {/* User Table */}
      <div className="bg-card border border-border rounded-card-md overflow-hidden shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-muted-foreground text-2xs">
                <th className="py-3 px-4 font-semibold">{t("admin.users.colEmail")}</th>
                <th className="py-3 px-3 font-semibold">{t("admin.users.colRole")}</th>
                <th className="py-3 px-3 font-semibold">{t("admin.users.colStatus")}</th>
                <th className="py-3 px-3 font-semibold">{t("admin.users.colTrades")}</th>
                <th className="py-3 px-3 font-semibold">{t("admin.users.colPnL")}</th>
                <th className="py-3 px-3 font-semibold">{t("admin.users.colLastLogin")}</th>
                <th className="py-3 px-4 font-semibold text-right">{t("admin.users.colActions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {usersLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted-foreground">
                    {t("admin.users.loading")}
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted-foreground">
                    {t("admin.users.noUsersFound")}
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-muted/30 transition">
                    <td className="py-3 px-4 font-medium text-foreground">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-brand-yellow/15 border border-brand-yellow/30 flex items-center justify-center text-brand-yellow text-xs font-bold">
                          {u.email.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-semibold">{u.email}</div>
                          <div className="text-2xs text-muted-foreground">
                            {new Date(u.created_at).toLocaleDateString(localeStr)}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-2xs font-bold ${
                          u.role === "admin"
                            ? "bg-brand-yellow/20 text-brand-yellow border border-brand-yellow/30"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>

                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex items-center gap-1 text-2xs font-semibold ${
                          u.is_active ? "text-financial-up" : "text-financial-down"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            u.is_active ? "bg-financial-up" : "bg-financial-down"
                          }`}
                        />
                        {u.is_active ? t("admin.users.active") : t("admin.users.locked")}
                      </span>
                    </td>

                    <td className="py-3 px-3 font-bold text-foreground tabular-nums">
                      {u.trade_count || 0}
                    </td>

                    <td className="py-3 px-3 font-bold tabular-nums">
                      <span
                        className={
                          (u.total_pnl || 0) >= 0 ? "text-financial-up" : "text-financial-down"
                        }
                      >
                        {(u.total_pnl || 0) >= 0 ? "+" : ""}
                        {u.total_pnl || 0} $
                      </span>
                    </td>

                    <td className="py-3 px-3 text-muted-foreground text-2xs tabular-nums">
                      {u.last_login_at
                        ? new Date(u.last_login_at).toLocaleString(localeStr)
                        : t("admin.users.neverLoggedIn")}
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(u)}
                          title={u.is_active ? t("admin.users.lockTooltip") : t("admin.users.unlockTooltip")}
                          className={`p-1.5 rounded-pill transition cursor-pointer ${
                            u.is_active
                              ? "text-financial-down hover:bg-financial-down/10"
                              : "text-financial-up hover:bg-financial-up/10"
                          }`}
                        >
                          {u.is_active ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleChangeRole(u)}
                          title={t("admin.users.changeRoleTooltip", { role: u.role === "admin" ? "User" : "Admin" })}
                          className="p-1.5 rounded-pill text-brand-yellow hover:bg-brand-yellow/10 transition cursor-pointer"
                        >
                          <Shield className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleForceLogout(u)}
                          title={t("admin.users.forceLogoutTooltip")}
                          className="p-1.5 rounded-pill text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenDetail(u.id)}
                          className="flex items-center gap-1 px-2.5 py-1 text-2xs font-semibold rounded-pill bg-muted hover:bg-muted/80 text-foreground transition cursor-pointer"
                        >
                          <span>{t("admin.users.detailsBtn")}</span>
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Detail & Advisory Notes Drawer */}
      {activeDrawerUserId && selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-lg h-full bg-card border-l border-border p-6 overflow-y-auto flex flex-col justify-between shadow-floating">
            <div className="space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-border">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-brand-yellow/20 border border-brand-yellow/30 flex items-center justify-center text-brand-yellow font-bold text-sm">
                    {selectedUser.email.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-foreground">{selectedUser.email}</h3>
                    <p className="text-2xs text-muted-foreground tabular-nums">ID: {selectedUser.id}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveDrawerUserId(null)}
                  className="p-1.5 text-muted-foreground hover:text-foreground rounded-full hover:bg-muted cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Status card */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 bg-background border border-border rounded-card-sm">
                  <span className="text-muted-foreground text-2xs block">{t("admin.users.colStatus")}</span>
                  <span className={selectedUser.is_active ? "text-financial-up font-bold" : "text-financial-down font-bold"}>
                    {selectedUser.is_active ? t("admin.users.active") : t("admin.users.locked")}
                  </span>
                </div>
                <div className="p-2.5 bg-background border border-border rounded-card-sm">
                  <span className="text-muted-foreground text-2xs block">
                    {t("admin.users.activeSessions")}
                  </span>
                  <span className="text-brand-yellow font-bold tabular-nums">{selectedUser.active_sessions || 0}</span>
                </div>
              </div>

              {/* Custom Config Overrides */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-muted-foreground">
                  {t("admin.users.customOverrides")}
                </h4>
                {selectedUser.custom_configs && Object.keys(selectedUser.custom_configs).length > 0 ? (
                  <pre className="p-3 bg-background border border-border rounded-card-sm text-2xs text-foreground overflow-x-auto">
                    {JSON.stringify(selectedUser.custom_configs, null, 2)}
                  </pre>
                ) : (
                  <p className="text-2xs text-muted-foreground italic">
                    {t("admin.users.usingDefaultConfigs")}
                  </p>
                )}
              </div>

              {/* Advisory Notes Area */}
              <div className="space-y-3 pt-3 border-t border-border">
                <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                  <MessageSquare className="w-3.5 h-3.5 text-brand-yellow" />
                  <span>{t("admin.users.notesLabel")}</span>
                </div>

                <form onSubmit={handleAddNote} className="space-y-2">
                  <textarea
                    rows={2}
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder={t("admin.users.notesPlaceholder")}
                    className="w-full bg-background border border-border rounded-card-sm p-2.5 text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-brand-yellow focus:outline-none resize-none"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={!noteText.trim()}
                      className="px-3 py-1.5 bg-brand-yellow hover:bg-brand-yellow-hover text-brand-dark font-bold text-2xs rounded-pill shadow-subtle transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-3 h-3" />
                      <span>{t("admin.users.sendNoteBtn")}</span>
                    </button>
                  </div>
                </form>

                {/* Notes History */}
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {(selectedUser.notes || []).map((n: any) => (
                    <div key={n.id} className="p-2.5 bg-background border border-border rounded-card-sm text-xs space-y-1">
                      <div className="flex items-center justify-between text-2xs text-muted-foreground">
                        <span>Admin: {n.admin_email}</span>
                        <span className="tabular-nums">{new Date(n.created_at).toLocaleString(localeStr)}</span>
                      </div>
                      <p className="text-foreground text-2xs leading-relaxed">{n.note}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-border flex justify-end">
              <button
                type="button"
                onClick={() => setActiveDrawerUserId(null)}
                className="px-4 py-2 bg-muted hover:bg-muted/80 text-foreground font-semibold text-xs rounded-pill transition cursor-pointer"
              >
                {t("common.close")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
