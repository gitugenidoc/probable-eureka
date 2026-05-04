import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import axios from "axios";
import useAuthStore from "../../lib/auth-store";

export default function Login() {
  const router = useRouter();
  const { setUser, setToken } = useAuthStore();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [hospital, setHospital] = useState("HCK");
  const [rememberMe, setRememberMe] = useState(false);
  const [hospitals, setHospitals] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Fetch supported hospitals
  useEffect(() => {
    const fetchHospitals = async () => {
      try {
        const response = await axios.get("/api/auth/hospitals");
        setHospitals(response.data.hospitals || []);
      } catch (err) {
        console.error("Failed to fetch hospitals:", err);
        // Fallback hospitals
        setHospitals(["HCK", "HM6"]);
      }
    };

    fetchHospitals();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      // Send login request
      const response = await axios.post("/api/auth/login", {
        username,
        password,
        hospital,
        rememberMe,
      });

      const { user, tokens, sessionId } = response.data;

      // Store in auth store
      setUser(user);
      setToken(tokens.accessToken);

      // Store tokens in localStorage
      localStorage.setItem("accessToken", tokens.accessToken);
      localStorage.setItem("refreshToken", tokens.refreshToken);
      localStorage.setItem("sessionId", sessionId);
      localStorage.setItem("user", JSON.stringify(user));

      setSuccess("Login successful! Redirecting...");

      // Redirect based on role
      setTimeout(() => {
        if (user.roles.includes("doctor")) {
          router.push("/dashboard/doctor");
        } else if (user.roles.includes("pharmacist")) {
          router.push("/dashboard/pharmacist");
        } else if (user.roles.includes("admin")) {
          router.push("/dashboard/admin");
        } else {
          router.push("/dashboard/patient");
        }
      }, 1000);
    } catch (err) {
      const errorMsg =
        err.response?.data?.error || "Login failed. Please try again.";
      setError(errorMsg);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-800 mb-2">
            GenidoChaYat
          </h1>
          <p className="text-gray-600">Healthcare Platform for Morocco</p>
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-lg shadow-lg p-8">
          <h2 className="text-2xl font-bold text-gray-800 mb-6">Login</h2>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-4">
              <p className="font-semibold">Error</p>
              <p>{error}</p>
            </div>
          )}

          {success && (
            <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg mb-4">
              <p>{success}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Hospital Selection */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Hospital
              </label>
              <select
                value={hospital}
                onChange={(e) => setHospital(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                {hospitals.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>

            {/* Username */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              />
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              />
            </div>

            {/* Remember Me */}
            <div className="flex items-center">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label className="ml-2 block text-sm text-gray-700">
                Remember me for 30 days
              </label>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-semibold py-2 px-4 rounded-lg transition"
            >
              {loading ? "Logging in..." : "Login"}
            </button>
          </form>

          {/* Footer */}
          <div className="mt-6 pt-6 border-t border-gray-200">
            <p className="text-center text-gray-600 text-sm">
              Demo credentials:
              <br />
              Username:{" "}
              <code className="bg-gray-100 px-2 py-1 rounded">demo</code>
              <br />
              Password:{" "}
              <code className="bg-gray-100 px-2 py-1 rounded">demo123</code>
            </p>
          </div>
        </div>

        {/* Info Section */}
        <div className="mt-8 bg-white rounded-lg shadow p-6">
          <h3 className="font-semibold text-gray-800 mb-4">
            About GenidoChaYat
          </h3>
          <ul className="space-y-2 text-sm text-gray-600">
            <li>✓ Secure LDAP authentication</li>
            <li>✓ Multi-hospital support</li>
            <li>✓ Role-based access control</li>
            <li>✓ FHIR-compliant medical records</li>
            <li>✓ RGPD/HIPAA compliant</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
