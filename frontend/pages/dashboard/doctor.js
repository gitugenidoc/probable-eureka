import React, { useEffect, useState } from "react";
import { useRouter } from "next/router";
import axios from "axios";
import { useAuthStore } from "../../lib/auth-store";

export default function DoctorDashboard() {
  const router = useRouter();
  const { user, token } = useAuthStore();
  const [patients, setPatients] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Protected route - redirect if not authenticated
  useEffect(() => {
    if (!token || !user || !user.roles.includes("doctor")) {
      router.push("/auth/login");
    }
  }, [token, user, router]);

  // Fetch dashboard data
  useEffect(() => {
    if (token) {
      fetchData();
    }
  }, [token]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const headers = { Authorization: `Bearer ${token}` };

      // Fetch patients
      const patientsRes = await axios.get("/api/patients", { headers });
      setPatients(patientsRes.data.patients || []);

      // Fetch appointments
      const appointmentsRes = await axios.get("/api/appointments", { headers });
      setAppointments(appointmentsRes.data.appointments || []);

      setError("");
    } catch (err) {
      console.error("Failed to fetch data:", err);
      setError("Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await axios.post("/api/auth/logout", {});
      localStorage.clear();
      router.push("/auth/login");
    } catch (err) {
      console.error("Logout error:", err);
    }
  };

  if (!token || !user) {
    return null; // Will redirect
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-xl text-gray-600">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 py-6 flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Doctor Dashboard
            </h1>
            <p className="text-gray-600">Welcome, Dr. {user.displayName}</p>
          </div>
          <button
            onClick={handleLogout}
            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
          >
            Logout
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6">
            {error}
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="text-2xl font-bold text-blue-600">
              {patients.length}
            </div>
            <div className="text-gray-600">My Patients</div>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <div className="text-2xl font-bold text-green-600">
              {appointments.filter((a) => a.status === "pending").length}
            </div>
            <div className="text-gray-600">Pending Appointments</div>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <div className="text-2xl font-bold text-purple-600">
              {user.hospital}
            </div>
            <div className="text-gray-600">Current Hospital</div>
          </div>
        </div>

        {/* Appointments */}
        <div className="bg-white rounded-lg shadow mb-8">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-xl font-bold text-gray-900">
              Upcoming Appointments
            </h2>
          </div>
          <div className="p-6">
            {appointments.length === 0 ? (
              <p className="text-gray-600">No appointments scheduled</p>
            ) : (
              <div className="space-y-4">
                {appointments.map((apt) => (
                  <div
                    key={apt.id}
                    className="border border-gray-200 rounded p-4"
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-semibold text-gray-900">
                          Patient: {apt.patientName}
                        </p>
                        <p className="text-gray-600">{apt.appointmentTime}</p>
                        <p className="text-sm text-gray-500 mt-1">
                          {apt.reason}
                        </p>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-sm font-semibold ${
                          apt.status === "confirmed"
                            ? "bg-green-100 text-green-800"
                            : "bg-yellow-100 text-yellow-800"
                        }`}
                      >
                        {apt.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-bold text-gray-900 mb-4">
              Quick Actions
            </h3>
            <div className="space-y-2">
              <button className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
                📋 New Consultation
              </button>
              <button className="w-full px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700">
                💊 Write Prescription
              </button>
              <button className="w-full px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700">
                🔍 Search Patient
              </button>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-bold text-gray-900 mb-4">My Profile</h3>
            <div className="space-y-3 text-sm">
              <div>
                <span className="font-semibold text-gray-700">Name:</span>{" "}
                {user.displayName}
              </div>
              <div>
                <span className="font-semibold text-gray-700">Email:</span>{" "}
                {user.email}
              </div>
              <div>
                <span className="font-semibold text-gray-700">Hospital:</span>{" "}
                {user.hospital}
              </div>
              <div>
                <span className="font-semibold text-gray-700">Roles:</span>{" "}
                {user.roles.join(", ")}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
