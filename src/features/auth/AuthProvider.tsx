import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { User } from "firebase/auth";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { toast } from "sonner";
import { auth, authPersistenceReady, db, firebaseReady } from "../../lib/firebase";
import { isValenciaNutritionEmail, normalizeAccountEmail, safeDepartment } from "../../lib/projectHeads";
import { useAppStore } from "../../store/appStore";
import type { Role, SignatureRecord, UserProfile } from "../../types";

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isDemo: boolean;
  signIn: (email: string, password: string) => Promise<UserProfile>;
  register: (email: string, password: string, displayName: string, department: string | undefined, signature: SignatureRecord) => Promise<UserProfile>;
  resetPassword: (email: string) => Promise<void>;
  updateProfileData: (data: Partial<UserProfile>) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const DEFAULT_ADMIN_EMAILS = ["admin@procuretrack.local", "admin@valencianutrition.com"];
const CONFIGURED_ADMIN_EMAILS = [
  ...(import.meta.env.VITE_ADMIN_EMAILS ?? "")
    .split(",")
    .map((email: string) => normalizeAccountEmail(email))
    .filter(Boolean),
  ...(import.meta.env.VITE_ADMIN_EMAIL ? [normalizeAccountEmail(String(import.meta.env.VITE_ADMIN_EMAIL))] : []),
  ...DEFAULT_ADMIN_EMAILS,
];
const ADMIN_EMAILS = Array.from(new Set(CONFIGURED_ADMIN_EMAILS));

function isAdminEmail(email: string) {
  return ADMIN_EMAILS.includes(normalizeAccountEmail(email));
}

function mapProfile(uid: string, email: string, role: Role, displayName?: string, department?: string): UserProfile {
  const normalizedEmail = normalizeAccountEmail(email);
  return {
    uid,
    email: normalizedEmail,
    displayName: displayName || normalizedEmail.split("@")[0] || "ProcureTrack User",
    role,
    department: safeDepartment(department),
    createdAt: new Date().toISOString(),
  };
}

function roleForEmail(email: string, fallbackRole: Role): Role {
  return isAdminEmail(email) ? "admin" : fallbackRole;
}

function normalizeProfile(profile: UserProfile): UserProfile {
  const email = normalizeAccountEmail(profile.email);
  return {
    ...profile,
    email,
    role: roleForEmail(email, profile.role),
    department: safeDepartment(profile.department),
  };
}

async function loadOrCreateProfile(user: User, fallbackRole: Role, department?: string): Promise<UserProfile> {
  const ref = doc(db, "users", user.uid);
  const snapshot = await getDoc(ref);
  if (snapshot.exists()) {
    return normalizeProfile(snapshot.data() as UserProfile);
  }

  const email = user.email ?? "";
  const profile = mapProfile(user.uid, email, roleForEmail(email, fallbackRole), user.displayName ?? undefined, department);
  await setDoc(ref, { ...profile, createdAtServer: serverTimestamp() }, { merge: true });
  return profile;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const clearDemoSession = useAppStore((state) => state.clearDemoSession);
  const clearWorkspaceData = useAppStore((state) => state.clearWorkspaceData);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(firebaseReady);

  useEffect(() => {
    clearDemoSession();
    clearWorkspaceData();

    if (!firebaseReady) {
      setLoading(false);
      return;
    }

    return onAuthStateChanged(auth, async (user) => {
      setLoading(true);
      setFirebaseUser(user);
      clearWorkspaceData();

      if (!user) {
        setProfile(null);
        setLoading(false);
        return;
      }

      try {
        const userProfile = await loadOrCreateProfile(user, "employee");
        setProfile(userProfile);
      } catch (error) {
        console.error(error);
        toast.error("Unable to load your user profile");
      } finally {
        setLoading(false);
      }
    });
  }, [clearDemoSession, clearWorkspaceData]);

  const value = useMemo<AuthContextValue>(
    () => ({
      firebaseUser,
      profile,
      loading,
      isDemo: false,
      signIn: async (email, password) => {
        const normalizedEmail = normalizeAccountEmail(email);
        await authPersistenceReady;
        clearDemoSession();
        clearWorkspaceData();

        const credential = await signInWithEmailAndPassword(auth, normalizedEmail, password);
        const userProfile = await loadOrCreateProfile(credential.user, roleForEmail(normalizedEmail, "employee"));
        setProfile(userProfile);
        toast.success(userProfile.role === "admin" ? "Signed in as admin" : "Signed in");
        return userProfile;
      },
      register: async (email, password, displayName, department, signature) => {
        const normalizedEmail = normalizeAccountEmail(email);
        await authPersistenceReady;
        clearDemoSession();
        clearWorkspaceData();
        if (isAdminEmail(normalizedEmail)) {
          throw new Error("Admin accounts must be created in Firebase Authentication by the organization owner.");
        }
        if (!isValenciaNutritionEmail(normalizedEmail)) {
          throw new Error("Use your @valencianutrition.com email to create an account.");
        }
        if (auth.currentUser) {
          await signOut(auth);
          setFirebaseUser(null);
          setProfile(null);
        }
        const credential = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
        await updateProfile(credential.user, { displayName });
        const userProfile = { ...mapProfile(credential.user.uid, normalizedEmail, "employee", displayName, department), signature };
        await setDoc(doc(db, "users", credential.user.uid), { ...userProfile, createdAtServer: serverTimestamp() });
        await signOut(auth);
        setFirebaseUser(null);
        setProfile(null);
        clearWorkspaceData();
        return userProfile;
      },
      resetPassword: async (email) => {
        const normalizedEmail = normalizeAccountEmail(email);
        if (!normalizedEmail) {
          throw new Error("Enter your account email first.");
        }
        clearDemoSession();
        await authPersistenceReady;
        if (!firebaseReady) {
          throw new Error("Firebase is not configured for password reset.");
        }
        await sendPasswordResetEmail(auth, normalizedEmail);
      },
      updateProfileData: async (data) => {
        const normalizedData: Partial<UserProfile> = { ...data };
        if (normalizedData.email) {
          normalizedData.email = normalizeAccountEmail(normalizedData.email);
          if (!isValenciaNutritionEmail(normalizedData.email) && !isAdminEmail(normalizedData.email)) {
            throw new Error("Use your @valencianutrition.com email.");
          }
        }
        if (normalizedData.department !== undefined) {
          normalizedData.department = safeDepartment(normalizedData.department);
        }

        if (firebaseUser && profile) {
          const ref = doc(db, "users", firebaseUser.uid);
          await updateDoc(ref, normalizedData);
          setProfile(normalizeProfile({ ...profile, ...normalizedData }));
        }
      },
      logout: async () => {
        clearDemoSession();
        clearWorkspaceData();
        setProfile(null);
        setFirebaseUser(null);
        if (auth.currentUser) {
          await signOut(auth);
        }
      },
    }),
    [clearDemoSession, clearWorkspaceData, firebaseUser, loading, profile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}
