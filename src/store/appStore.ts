import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CommentThread, PurchaseComparison, Role, SavedVendor, UserProfile } from "../types";

interface AppState {
  demoMode: boolean;
  demoProfile?: UserProfile;
  comparisons: PurchaseComparison[];
  comments: CommentThread[];
  savedVendors: SavedVendor[];
  globalSearch: string;
  readNotificationIds: string[];
  setDemoSession: (profile: UserProfile) => void;
  clearDemoSession: () => void;
  clearWorkspaceData: () => void;
  setComparisons: (comparisons: PurchaseComparison[]) => void;
  upsertComparison: (comparison: PurchaseComparison) => void;
  removeComparison: (comparisonId: string) => void;
  addComment: (comment: CommentThread) => void;
  setSavedVendors: (vendors: SavedVendor[]) => void;
  upsertSavedVendor: (vendor: SavedVendor) => void;
  removeSavedVendor: (vendorId: string) => void;
  setGlobalSearch: (value: string) => void;
  markNotificationsRead: (ids: string[]) => void;
  markAllNotificationsRead: (ids: string[]) => void;
  updateRole: (role: Role) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      demoMode: false,
      comparisons: [],
      comments: [],
      savedVendors: [],
      globalSearch: "",
      readNotificationIds: [],
      setDemoSession: (profile) => set({ demoMode: true, demoProfile: profile }),
      clearDemoSession: () => set({ demoMode: false, demoProfile: undefined }),
      clearWorkspaceData: () => set({ comparisons: [], comments: [], savedVendors: [] }),
      setComparisons: (comparisons) => set({ comparisons }),
      upsertComparison: (comparison) =>
        set((state) => ({
          comparisons: state.comparisons.some((item) => item.id === comparison.id)
            ? state.comparisons.map((item) => (item.id === comparison.id ? comparison : item))
            : [comparison, ...state.comparisons],
        })),
      removeComparison: (comparisonId) =>
        set((state) => ({ comparisons: state.comparisons.filter((item) => item.id !== comparisonId) })),
      addComment: (comment) => set((state) => ({ comments: [...state.comments, comment] })),
      setSavedVendors: (savedVendors) => set({ savedVendors }),
      upsertSavedVendor: (vendor) =>
        set((state) => ({
          savedVendors: state.savedVendors.some((item) => item.id === vendor.id)
            ? state.savedVendors.map((item) => (item.id === vendor.id ? vendor : item))
            : [vendor, ...state.savedVendors],
        })),
      removeSavedVendor: (vendorId) =>
        set((state) => ({ savedVendors: state.savedVendors.filter((item) => item.id !== vendorId) })),
      setGlobalSearch: (globalSearch) => set({ globalSearch }),
      markNotificationsRead: (ids) =>
        set((state) => ({
          readNotificationIds: Array.from(new Set([...state.readNotificationIds, ...ids])),
        })),
      markAllNotificationsRead: (ids) =>
        set((state) => ({
          readNotificationIds: Array.from(new Set([...state.readNotificationIds, ...ids])),
        })),
      updateRole: (role) =>
        set((state) => ({
          demoProfile: state.demoProfile ? { ...state.demoProfile, role } : state.demoProfile,
        })),
    }),
    {
      name: "procuretrack-workspace-v2",
      version: 4,
      migrate: (persistedState) => {
        const state = persistedState as Partial<AppState>;
        return {
          globalSearch: state.globalSearch ?? "",
          savedVendors: state.savedVendors ?? [],
          readNotificationIds: state.readNotificationIds ?? [],
        };
      },
      partialize: (state) => ({
        globalSearch: state.globalSearch,
        savedVendors: state.savedVendors,
        readNotificationIds: state.readNotificationIds,
      }),
    },
  ),
);
