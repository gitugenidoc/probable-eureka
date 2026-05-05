import React, { useEffect, useState } from "react";
import { useRouter } from "next/router";
import axios from "axios";
import { useAuthStore } from "../../lib/auth-store";

export default function PharmacistDashboard() {
  const router = useRouter();
  const { user, token } = useAuthStore();
  const [prescriptions, setPrescriptions] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token || !user || !user.roles.includes("pharmacist")) {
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

      const [presc, inv] = await Promise.all([
        axios.get("/api/prescriptions?status=pending", { headers }),
        axios.get("/api/pharmacy/inventory", { headers }),
      ]);

      setPrescriptions(presc.data.prescriptions || []);
      setInventory(inv.data.inventory || []);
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
          Loading pharmacy dashboard...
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
              Pharmacy Dashboard
            </h1>
            <p className="text-gray-600">Welcome, {user.displayName}</p>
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
        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="text-2xl font-bold text-orange-600">
              {prescriptions.filter((p) => p.status === "pending").length}
            </div>
            <div className="text-gray-600">Pending Prescriptions</div>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <div className="text-2xl font-bold text-red-600">
              {inventory.filter((m) => m.quantity < m.minStock).length}
            </div>
            <div className="text-gray-600">Low Stock Alerts</div>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <div className="text-2xl font-bold text-green-600">
              {inventory.length}
            </div>
            <div className="text-gray-600">Total Medications</div>
          </div>
        </div>

        {/* Pending Prescriptions */}
        <div className="bg-white rounded-lg shadow mb-8">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-xl font-bold text-gray-900">
              Pending Prescriptions
            </h2>
          </div>
          <div className="p-6">
            {prescriptions.length === 0 ? (
              <p className="text-gray-600">No pending prescriptions</p>
            ) : (
              <div className="space-y-4">
                {prescriptions.map((presc) => (
                  <div
                    key={presc.id}
                    className="border border-gray-200 rounded p-4"
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-semibold text-gray-900">
                          Patient: {presc.patientName}
                        </p>
                        <p className="text-gray-600">
                          Medication: {presc.medication}
                        </p>
                        <p className="text-sm text-gray-500">
                          Dosage: {presc.dosage}
                        </p>
                      </div>
                      <button className="px-3 py-1 bg-green-600 text-white rounded hover:bg-green-700 text-sm">
                        Dispense
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Inventory Alerts */}
        <div className="bg-white rounded-lg shadow">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-xl font-bold text-gray-900">
              Low Stock Medications
            </h2>
          </div>
          <div className="p-6">
            {inventory.filter((m) => m.quantity < m.minStock).length === 0 ? (
              <p className="text-gray-600">All medications are well stocked</p>
            ) : (
              <div className="space-y-3">
                {inventory
                  .filter((m) => m.quantity < m.minStock)
                  .map((med) => (
                    <div
                      key={med.id}
                      className="border border-red-200 rounded p-3 bg-red-50"
                    >
                      <p className="font-semibold text-gray-900">{med.name}</p>
                      <p className="text-sm text-red-600">
                        Stock: {med.quantity} (Min: {med.minStock})
                      </p>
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
