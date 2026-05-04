import React, { useEffect, useState } from "react";
import { useRouter } from "next/router";
import axios from "axios";
import { useAuthStore } from "../../lib/auth-store";

export default function PatientDashboard() {
  const router = useRouter();
  const { user, token } = useAuthStore();
  const [appointments, setAppointments] = useState([]);
  const [medicalRecords, setMedicalRecords] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token || !user || !user.roles.includes("patient")) {
      router.push("/auth/login");
    }
  }, [token, user, router]);

  useEffect(() => {
    if (token) {
      fetchData();
    }
  }, [token]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const headers = { Authorization: `Bearer ${token}` };

      const [apt, records, presc] = await Promise.all([
        axios.get("/api/appointments?owned=true", { headers }),
        axios.get("/api/patients/dpi", { headers }),
        axios.get("/api/prescriptions?owned=true", { headers }),
      ]);

      setAppointments(apt.data.appointments || []);
      setMedicalRecords(records.data.records || []);
      setPrescriptions(presc.data.prescriptions || []);
    } catch (err) {
      console.error("Failed to fetch data:", err);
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
    return null;
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-xl text-gray-600">
          Loading your health information...
        </div>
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
              Your Health Portal
            </h1>
            <p className="text-gray-600">Welcome, {user.displayName}</p>
          </div>
          <div className="flex gap-3">
            <a
              href="/digital-card"
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium"
            >
              🎫 Digital Card
            </a>
            <button
              onClick={handleLogout}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="text-2xl font-bold text-blue-600">
              {appointments.length}
            </div>
            <div className="text-gray-600">Appointments</div>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <div className="text-2xl font-bold text-green-600">
              {medicalRecords.length}
            </div>
            <div className="text-gray-600">Medical Records</div>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <div className="text-2xl font-bold text-purple-600">
              {prescriptions.length}
            </div>
            <div className="text-gray-600">Active Prescriptions</div>
          </div>
        </div>

        {/* Appointments */}
        <div className="bg-white rounded-lg shadow mb-8">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-xl font-bold text-gray-900">My Appointments</h2>
          </div>
          <div className="p-6">
            {appointments.length === 0 ? (
              <p className="text-gray-600">No appointments</p>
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
                          Dr. {apt.doctorName}
                        </p>
                        <p className="text-gray-600">{apt.appointmentTime}</p>
                      </div>
                      <span className="px-3 py-1 rounded-full text-sm font-semibold bg-blue-100 text-blue-800">
                        {apt.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <button className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
              Book New Appointment
            </button>
          </div>
        </div>

        {/* Prescriptions */}
        <div className="bg-white rounded-lg shadow mb-8">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-xl font-bold text-gray-900">
              My Prescriptions
            </h2>
          </div>
          <div className="p-6">
            {prescriptions.length === 0 ? (
              <p className="text-gray-600">No prescriptions</p>
            ) : (
              <div className="space-y-3">
                {prescriptions.map((presc) => (
                  <div
                    key={presc.id}
                    className="border border-gray-200 rounded p-4"
                  >
                    <p className="font-semibold text-gray-900">
                      {presc.medication}
                    </p>
                    <p className="text-sm text-gray-600">{presc.dosage}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
