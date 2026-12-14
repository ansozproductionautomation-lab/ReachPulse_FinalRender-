import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { canAccess, firstAllowedPath } from "../lib/permissions";

// <ProtectedRoute>                    -> any logged-in user
// <ProtectedRoute adminOnly>          -> admins only
// <ProtectedRoute permission="billing"> -> admins, or agents who were given that page
export default function ProtectedRoute({ children, adminOnly = false, permission }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="grid min-h-screen place-items-center text-gray-500">Loading…</div>;
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;

  const blocked = (adminOnly && user.role !== "admin") || (permission && !canAccess(user, permission));
  if (blocked) {
    const fallback = firstAllowedPath(user);
    if (fallback) return <Navigate to={fallback} replace />;

    return (
      <div className="grid min-h-[60vh] place-items-center px-6 text-center">
        <div className="max-w-sm">
          <h1 className="mb-2 text-xl font-semibold text-gray-900">No access yet</h1>
          <p className="text-sm text-gray-500">
            Your admin hasn't given you access to any pages. Ask them to update your permissions.
          </p>
        </div>
      </div>
    );
  }

  return children;
}