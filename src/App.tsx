import { lazy, Suspense, type ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { ProtectedRoute } from "./features/auth/ProtectedRoute";
import { useAuth } from "./features/auth/AuthProvider";
import { AppShell } from "./components/AppShell";
import LoginPage from "./pages/LoginPage";
import EmployeeDashboard from "./pages/EmployeeDashboard";
import AdminDashboard from "./pages/AdminDashboard";
import ComparisonsPage from "./pages/ComparisonsPage";
import VendorsPage from "./pages/VendorsPage";
import DocumentsPage from "./pages/DocumentsPage";
import SettingsPage from "./pages/SettingsPage";

const CreateComparisonPage = lazy(() => import("./pages/CreateComparisonPage"));
const ReviewComparisonPage = lazy(() => import("./pages/ReviewComparisonPage"));

function PageLoader() {
  return (
    <div className="grid min-h-screen place-items-center bg-background text-secondary">
      <div className="flex items-center gap-2 rounded-lg border border-outline-variant bg-white px-4 py-3 text-sm shadow-soft">
        <Loader2 className="size-4 animate-spin" />
        Loading workspace
      </div>
    </div>
  );
}

function HomeRedirect() {
  const { profile } = useAuth();
  return <Navigate to={profile?.role === "admin" ? "/admin" : "/dashboard"} replace />;
}

function RoleGate({ role, children }: { role: "admin" | "employee"; children: ReactNode }) {
  const { profile } = useAuth();
  if (profile?.role !== role) {
    return <Navigate to={profile?.role === "admin" ? "/admin" : "/dashboard"} replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route index element={<HomeRedirect />} />
            <Route path="/dashboard" element={<RoleGate role="employee"><EmployeeDashboard /></RoleGate>} />
            <Route path="/admin" element={<RoleGate role="admin"><AdminDashboard /></RoleGate>} />
            <Route path="/comparisons" element={<ComparisonsPage />} />
            <Route path="/comparisons/new" element={<RoleGate role="employee"><CreateComparisonPage /></RoleGate>} />
            <Route path="/comparisons/:comparisonId" element={<ReviewComparisonPage />} />
            <Route path="/vendors" element={<VendorsPage />} />
            <Route path="/documents" element={<DocumentsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Suspense>
  );
}
