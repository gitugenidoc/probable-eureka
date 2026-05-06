/**
 * Protected Route Component
 * Handles protected routes and authentication redirects
 */

import React, { useEffect } from "react";
import { useRouter } from "next/router";
import { useAuthStore } from "./auth-store";

export const withProtectedRoute = (Component, requiredRole = null) => {
  return function ProtectedRoute(props) {
    const router = useRouter();
    const { user, token } = useAuthStore();
    const [isLoading, setIsLoading] = React.useState(true);

    useEffect(() => {
      // Check authentication
      if (!token || !user) {
        // Redirect to login if not authenticated
        router.push("/auth/login");
        return;
      }

      // Check role if required
      if (requiredRole && !user.roles.includes(requiredRole)) {
        // Redirect to appropriate dashboard based on role
        if (user.roles.includes("admin")) {
          router.push("/dashboard/admin");
        } else if (user.roles.includes("doctor")) {
          router.push("/dashboard/doctor");
        } else if (user.roles.includes("pharmacist")) {
          router.push("/dashboard/pharmacist");
        } else {
          router.push("/dashboard/patient");
        }
        return;
      }

      setIsLoading(false);
    }, [token, user, router]);

    if (isLoading) {
      return (
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-xl text-gray-600">Loading...</div>
        </div>
      );
    }

    return <Component {...props} />;
  };
};

export default withProtectedRoute;
