import { create } from "zustand";
import {
  fetchUsersApi,
  fetchUserDetailApi,
  updateUserStatusApi,
  updateUserRoleApi,
  forceLogoutApi,
  addUserNoteApi,
  fetchSystemConfigsApi,
  updateSystemConfigsApi,
  fetchConfigHistoryApi,
  fetchOverviewAnalyticsApi,
  fetchUserAnalyticsApi,
  fetchLeaderboardApi,
  fetchAuditLogsApi,
  fetchOtpsApi,
  adminVerifyDirectApi,
  adminRegenerateOtpApi,
  fetchKnowledgeDocumentsApi,
  uploadKnowledgeDocumentApi,
  deleteKnowledgeDocumentApi,
  testKnowledgeSearchApi,
} from "../services/adminApi";

export type AdminTab =
  | "configs"
  | "users"
  | "otps"
  | "analytics"
  | "audit"
  | "knowledge"
  | "telegram";

interface AdminState {
  activeTab: AdminTab;
  setActiveTab: (tab: AdminTab) => void;

  // Users
  users: any[];
  totalUsers: number;
  usersLoading: boolean;
  selectedUser: any | null;
  selectedUserAnalytics: any | null;
  loadUsers: (token: string | null, search?: string) => Promise<void>;
  loadUserDetail: (token: string | null, userId: string) => Promise<void>;
  toggleUserStatus: (token: string | null, userId: string, isActive: boolean) => Promise<void>;
  changeUserRole: (token: string | null, userId: string, role: string) => Promise<void>;
  forceLogoutUser: (token: string | null, userId: string) => Promise<void>;
  addNote: (token: string | null, userId: string, note: string) => Promise<void>;

  // OTP Management
  otps: any[];
  otpsLoading: boolean;
  loadOtps: (token: string | null) => Promise<void>;
  directVerifyOtp: (token: string | null, emailOrUserId: string) => Promise<boolean>;
  regenerateOtp: (token: string | null, email: string) => Promise<any>;

  // System Configs
  configs: Record<string, any[]>;
  configsLoading: boolean;
  configHistory: any[];
  loadConfigs: (token: string | null) => Promise<void>;
  updateConfigs: (token: string | null, category: string, values: Record<string, any>, reason: string) => Promise<boolean>;
  loadConfigHistory: (token: string | null, category?: string) => Promise<void>;

  // Analytics
  overviewAnalytics: any | null;
  leaderboard: any[];
  analyticsLoading: boolean;
  loadAnalyticsOverview: (token: string | null) => Promise<void>;
  loadLeaderboard: (token: string | null) => Promise<void>;
  loadUserAnalytics: (token: string | null, userId: string) => Promise<void>;

  // Audit Logs
  auditLogs: any[];
  totalAuditLogs: number;
  auditLoading: boolean;
  loadAuditLogs: (token: string | null, email?: string, eventType?: string) => Promise<void>;

  // Knowledge Base (RAG)
  knowledgeDocs: any[];
  knowledgeTotal: number;
  knowledgeLoading: boolean;
  knowledgeUploadLoading: boolean;
  loadKnowledgeDocs: (token: string | null) => Promise<void>;
  uploadKnowledgeDoc: (token: string | null, file: File, title?: string) => Promise<any>;
  deleteKnowledgeDoc: (token: string | null, docId: string) => Promise<boolean>;
  testKnowledgeSearch: (token: string | null, query: string, top_k?: number) => Promise<any[]>;
}

export const useAdminStore = create<AdminState>((set, get) => ({
  activeTab: "configs",
  setActiveTab: (tab) => set({ activeTab: tab }),

  // Users
  users: [],
  totalUsers: 0,
  usersLoading: false,
  selectedUser: null,
  selectedUserAnalytics: null,

  loadUsers: async (token, search) => {
    try {
      set({ usersLoading: true });
      const res = await fetchUsersApi(token, search);
      set({ users: res.users, totalUsers: res.total, usersLoading: false });
    } catch {
      set({ usersLoading: false });
    }
  },

  loadUserDetail: async (token, userId) => {
    try {
      const res = await fetchUserDetailApi(token, userId);
      set({ selectedUser: res.user });
      // Also load analytics for this user
      await get().loadUserAnalytics(token, userId);
    } catch (e) {
      console.error(e);
    }
  },

  toggleUserStatus: async (token, userId, isActive) => {
    await updateUserStatusApi(token, userId, isActive);
    set((state) => ({
      users: state.users.map((u) => (u.id === userId ? { ...u, is_active: isActive ? 1 : 0 } : u)),
      selectedUser: state.selectedUser?.id === userId ? { ...state.selectedUser, is_active: isActive ? 1 : 0 } : state.selectedUser,
    }));
  },

  changeUserRole: async (token, userId, role) => {
    await updateUserRoleApi(token, userId, role);
    set((state) => ({
      users: state.users.map((u) => (u.id === userId ? { ...u, role } : u)),
      selectedUser: state.selectedUser?.id === userId ? { ...state.selectedUser, role } : state.selectedUser,
    }));
  },

  forceLogoutUser: async (token, userId) => {
    await forceLogoutApi(token, userId);
    if (get().selectedUser?.id === userId) {
      set((state) => ({
        selectedUser: { ...state.selectedUser, active_sessions: 0 },
      }));
    }
  },

  addNote: async (token, userId, note) => {
    const res = await addUserNoteApi(token, userId, note);
    if (get().selectedUser?.id === userId) {
      set((state) => ({
        selectedUser: {
          ...state.selectedUser,
          notes: [res.note, ...(state.selectedUser.notes || [])],
        },
      }));
    }
  },

  // OTP Management
  otps: [],
  otpsLoading: false,

  loadOtps: async (token) => {
    try {
      set({ otpsLoading: true });
      const res = await fetchOtpsApi(token);
      set({ otps: res.otps || [], otpsLoading: false });
    } catch {
      set({ otpsLoading: false });
    }
  },

  directVerifyOtp: async (token, emailOrUserId) => {
    try {
      await adminVerifyDirectApi(token, emailOrUserId);
      await get().loadOtps(token);
      if (get().users.length > 0) {
        await get().loadUsers(token);
      }
      return true;
    } catch {
      return false;
    }
  },

  regenerateOtp: async (token, email) => {
    const res = await adminRegenerateOtpApi(token, email);
    await get().loadOtps(token);
    return res;
  },

  // Configs
  configs: {},
  configsLoading: false,
  configHistory: [],

  loadConfigs: async (token) => {
    try {
      set({ configsLoading: true });
      const res = await fetchSystemConfigsApi(token);
      set({ configs: res.configs || {}, configsLoading: false });
    } catch {
      set({ configsLoading: false });
    }
  },

  updateConfigs: async (token, category, values, reason) => {
    try {
      await updateSystemConfigsApi(token, category, values, reason);
      await get().loadConfigs(token);
      await get().loadConfigHistory(token, category);
      return true;
    } catch {
      return false;
    }
  },

  loadConfigHistory: async (token, category) => {
    try {
      const res = await fetchConfigHistoryApi(token, category);
      set({ configHistory: res.history || [] });
    } catch (e) {
      console.error(e);
    }
  },

  // Analytics
  overviewAnalytics: null,
  leaderboard: [],
  analyticsLoading: false,

  loadAnalyticsOverview: async (token) => {
    try {
      set({ analyticsLoading: true });
      const res = await fetchOverviewAnalyticsApi(token);
      set({ overviewAnalytics: res.analytics, analyticsLoading: false });
    } catch {
      set({ analyticsLoading: false });
    }
  },

  loadLeaderboard: async (token) => {
    try {
      const res = await fetchLeaderboardApi(token);
      set({ leaderboard: res.leaderboard || [] });
    } catch (e) {
      console.error(e);
    }
  },

  loadUserAnalytics: async (token, userId) => {
    try {
      const res = await fetchUserAnalyticsApi(token, userId);
      set({ selectedUserAnalytics: res.analytics });
    } catch (e) {
      console.error(e);
    }
  },

  // Audit Logs
  auditLogs: [],
  totalAuditLogs: 0,
  auditLoading: false,

  loadAuditLogs: async (token, email, eventType) => {
    try {
      set({ auditLoading: true });
      const res = await fetchAuditLogsApi(token, email, eventType);
      set({ auditLogs: res.logs || [], totalAuditLogs: res.total || 0, auditLoading: false });
    } catch {
      set({ auditLoading: false });
    }
  },

  // Knowledge Base (RAG)
  knowledgeDocs: [],
  knowledgeTotal: 0,
  knowledgeLoading: false,
  knowledgeUploadLoading: false,

  loadKnowledgeDocs: async (token) => {
    try {
      set({ knowledgeLoading: true });
      const res = await fetchKnowledgeDocumentsApi(token);
      set({
        knowledgeDocs: res.documents || [],
        knowledgeTotal: res.total || 0,
        knowledgeLoading: false,
      });
    } catch {
      set({ knowledgeLoading: false });
    }
  },

  uploadKnowledgeDoc: async (token, file, title) => {
    try {
      set({ knowledgeUploadLoading: true });
      const res = await uploadKnowledgeDocumentApi(token, file, title);
      await get().loadKnowledgeDocs(token);
      set({ knowledgeUploadLoading: false });
      return res;
    } catch (e) {
      set({ knowledgeUploadLoading: false });
      throw e;
    }
  },

  deleteKnowledgeDoc: async (token, docId) => {
    try {
      await deleteKnowledgeDocumentApi(token, docId);
      await get().loadKnowledgeDocs(token);
      return true;
    } catch {
      return false;
    }
  },

  testKnowledgeSearch: async (token, query, top_k = 4) => {
    const res = await testKnowledgeSearchApi(token, query, top_k);
    return res.results || [];
  },
}));
