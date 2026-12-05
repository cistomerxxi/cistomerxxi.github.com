import { Navigate, Outlet } from "react-router";
import { useAuth } from "@/lib/auth";

export default function ProtectedRoute() {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <div className="p-6 text-center text-sm text-muted-foreground">
        Memuat...
      </div>
    );
  }
  if (!session) return <Navigate to="/login" replace />;
  return <Outlet />;
}
