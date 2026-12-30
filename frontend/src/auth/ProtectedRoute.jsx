import { Navigate, Outlet, useLocation } from "react-router-dom";
import useAuth from "./useAuth";

export default function ProtectedRoute({ allowedRoles = [] }) {
  const { user, loading, error } = useAuth();
  const location = useLocation();

  // Wait for authentication
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div
          className="size-10 animate-spin rounded-full border-4
          border-blue-100 border-t-blue-600"
        />
      </div>
    );
  }

  // Authentication error
  if (error) {
    return <p className="py-32 text-center text-red-600">{error}</p>;
  }

  // Redirect unauthenticated users
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Check user permissions
  if (
    allowedRoles.length > 0 &&
    !allowedRoles.some((role) => user.groups.includes(role))
  ) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
