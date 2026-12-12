import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@frontend/authentication/AuthContext";

export const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div
        className="min-h-screen bg-bloom-cream flex items-center justify-center p-6"
        role="status"
        aria-live="polite"
      >
        <p className="text-base font-medium text-bloom-ink">
          Loading your learning space...
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};
