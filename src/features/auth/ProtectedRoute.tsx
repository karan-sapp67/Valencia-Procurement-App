import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "./AuthProvider";

export function ProtectedRoute() {
  const { profile, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-background text-secondary">
        <div className="flex items-center gap-2 rounded-lg border border-outline-variant bg-white px-4 py-3 text-sm shadow-soft">
          <Loader2 className="size-4 animate-spin" />
          Restoring session
        </div>
      </div>
    );
  }

  if (!profile) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}
