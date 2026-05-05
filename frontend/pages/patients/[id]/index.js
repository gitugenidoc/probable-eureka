import React, { useEffect, useState } from "react";
import { useRouter } from "next/router";
import axios from "axios";
import { useAuthStore } from "../../../lib/auth-store";

export default function PatientDetail() {
  const router = useRouter();
  const { id } = router.query;
  const { user, token } = useAuthStore();
  const [patient, setPatient] = useState(null);
  const [dpi, setDpi] = useState(null);
  const [allergies, setAllergies] = useState([]);
  const [conditions, setConditions] = useState([]);
  const [vitals, setVitals] = useState([]);
  const [activeTab, setActiveTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [showAddAllergy, setShowAddAllergy] = useState(false);
  const [showAddCondition, setShowAddCondition] = useState(false);
  const [showRecordVitals, setShowRecordVitals] = useState(false);

  useEffect(() => {
    if (!token || !user) {
      router.push("/auth/login");
    }
  }, [token, user, router]);

  useEffect(() => {
    if (id && token) {
      fetchPatientData();
    }
  }, [id, token]);

  const fetchPatientData = async () => {
    try {
      setLoading(true);
      const headers = { Authorization: `Bearer ${token}` };

      // Fetch patient details
      const patientRes = await axios.get(`/api/patients/${id}`, { headers });
      setPatient(patientRes.data.patient);

      // Fetch DPI
      const dpiRes = await axios.get(`/api/patients/${id}/dpi`, { headers });
      setDpi(dpiRes.data.dpi);

      // Fetch allergies
      const allergiesRes = await axios.get(`/api/patients/${id}/allergies`, {
        headers,
      });
      setAllergies(allergiesRes.data.allergies || []);

      // Fetch conditions
      const conditionsRes = await axios.get(`/api/patients/${id}/conditions`, {
        headers,
      });
      setConditions(conditionsRes.data.conditions || []);

      // Fetch vital signs
      const vitalsRes = await axios.get(
        `/api/patients/${id}/vital-signs?limit=10`,
        { headers },
      );
      setVitals(vitalsRes.data.vitals || []);
    } catch (err) {
      console.error("Failed to fetch patient data:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddAllergy = async (e) => {
    e.preventDefault();
    const substance = e.target.substance.value;
    const severity = e.target.severity.value;
    const reaction = e.target.reaction.value;

    try {
      const headers = { Authorization: `Bearer ${token}` };
      const res = await axios.post(
        `/api/patients/${id}/allergies`,
        { substance, severity, reaction },
        { headers },
      );
      setAllergies([res.data.allergy, ...allergies]);
      setShowAddAllergy(false);
      e.target.reset();
    } catch (err) {
      console.error("Failed to add allergy:", err);
    }
  };

  const handleAddCondition = async (e) => {
    e.preventDefault();
    const cim10Code = e.target.cim10.value;
    const conditionName = e.target.name.value;
    const status = e.target.status.value;

    try {
      const headers = { Authorization: `Bearer ${token}` };
      const res = await axios.post(
        `/api/patients/${id}/conditions`,
        { cim10Code, conditionName, status },
        { headers },
      );
      setConditions([res.data.condition, ...conditions]);
      setShowAddCondition(false);
      e.target.reset();
    } catch (err) {
      console.error("Failed to add condition:", err);
    }
  };

  const handleRecordVitals = async (e) => {
    e.preventDefault();
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const vitalsData = {
        bpSystolic: parseInt(e.target.bpSys.value),
        bpDiastolic: parseInt(e.target.bpDia.value),
        heartRate: parseInt(e.target.hr.value),
        temperature: parseFloat(e.target.temp.value),
        respiratoryRate: parseInt(e.target.rr.value),
        o2Saturation: parseInt(e.target.o2.value),
        weight: parseFloat(e.target.weight.value),
        height: parseFloat(e.target.height.value),
      };
      const res = await axios.post(
        `/api/patients/${id}/vital-signs`,
        vitalsData,
        { headers },
      );
      setVitals([res.data.vitals, ...vitals]);
      setShowRecordVitals(false);
      e.target.reset();
    } catch (err) {
      console.error("Failed to record vitals:", err);
    }
  };

  if (!token || !user || loading) {
    return <div className="text-center py-8">Loading...</div>;
  }

  if (!patient) {
    return <div className="text-center py-8">Patient not found</div>;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <button
            onClick={() => router.back()}
            className="mb-4 text-blue-600 hover:text-blue-800"
          >
            ← Back
          </button>
          <h1 className="text-3xl font-bold text-gray-900">
            {patient.first_name} {patient.last_name}
          </h1>
          <p className="text-gray-600">Patient ID: {patient.id}</p>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Patient Overview Card */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">
              Personal Information
            </h2>
            <div className="space-y-3">
              <div>
                <p className="text-sm text-gray-600">Email</p>
                <p className="font-semibold text-gray-900">
                  {patient.email || "N/A"}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Phone</p>
                <p className="font-semibold text-gray-900">
                  {patient.phone || "N/A"}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Date of Birth</p>
                <p className="font-semibold text-gray-900">
                  {patient.date_of_birth
                    ? new Date(patient.date_of_birth).toLocaleDateString()
                    : "N/A"}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Gender</p>
                <p className="font-semibold text-gray-900">
                  {patient.gender || "N/A"}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">
              Medical Information
            </h2>
            <div className="space-y-3">
              <div>
                <p className="text-sm text-gray-600">NSS</p>
                <p className="font-semibold text-gray-900">
                  {patient.nss || "N/A"}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Healthcare ID</p>
                <p className="font-semibold text-gray-900">
                  {patient.healthcare_id || "N/A"}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Blood Type</p>
                <p className="font-semibold text-gray-900">
                  {patient.blood_type || "N/A"}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Address</p>
                <p className="font-semibold text-gray-900">
                  {patient.address || "N/A"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="bg-white rounded-lg shadow">
          <div className="flex border-b border-gray-200">
            {["overview", "dpi", "allergies", "conditions", "vitals"].map(
              (tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-6 py-3 font-medium text-sm ${
                    activeTab === tab
                      ? "text-blue-600 border-b-2 border-blue-600"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  {tab.charAt(0).toUpperCase() + tab.slice(1)}
                </button>
              ),
            )}
          </div>

          <div className="p-6">
            {/* Overview Tab */}
            {activeTab === "overview" && (
              <div>
                <h3 className="text-lg font-semibold mb-4">Medical Overview</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-blue-50 p-4 rounded-lg">
                    <p className="text-gray-600 text-sm">Allergies</p>
                    <p className="text-2xl font-bold text-blue-600">
                      {allergies.length}
                    </p>
                  </div>
                  <div className="bg-green-50 p-4 rounded-lg">
                    <p className="text-gray-600 text-sm">Conditions</p>
                    <p className="text-2xl font-bold text-green-600">
                      {conditions.length}
                    </p>
                  </div>
                  <div className="bg-purple-50 p-4 rounded-lg">
                    <p className="text-gray-600 text-sm">Records</p>
                    <p className="text-2xl font-bold text-purple-600">
                      {dpi?.totalRecords || 0}
                    </p>
                  </div>
                  <div className="bg-orange-50 p-4 rounded-lg">
                    <p className="text-gray-600 text-sm">Vitals</p>
                    <p className="text-2xl font-bold text-orange-600">
                      {vitals.length}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* DPI Tab */}
            {activeTab === "dpi" && (
              <div>
                <h3 className="text-lg font-semibold mb-4">
                  Medical Records (DPI)
                </h3>
                {dpi && dpi.records.length > 0 ? (
                  <div className="space-y-3">
                    {dpi.records.map((record) => (
                      <div
                        key={record.id}
                        className="border border-gray-200 rounded-lg p-4"
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-semibold text-gray-900">
                              {record.title}
                            </p>
                            <p className="text-sm text-gray-600">
                              Type: {record.type}
                            </p>
                            <p className="text-xs text-gray-500">
                              By: {record.createdBy}
                            </p>
                          </div>
                          <p className="text-xs text-gray-500">
                            {new Date(record.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-600">No medical records yet</p>
                )}
              </div>
            )}

            {/* Allergies Tab */}
            {activeTab === "allergies" && (
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold">Allergies</h3>
                  <button
                    onClick={() => setShowAddAllergy(!showAddAllergy)}
                    className="px-3 py-1 bg-blue-600 text-white rounded text-sm hover:bg-blue-700"
                  >
                    + Add
                  </button>
                </div>

                {showAddAllergy && (
                  <form
                    onSubmit={handleAddAllergy}
                    className="mb-4 p-4 bg-gray-50 rounded-lg"
                  >
                    <div className="space-y-2">
                      <input
                        type="text"
                        name="substance"
                        placeholder="Substance"
                        className="w-full px-3 py-2 border border-gray-300 rounded"
                        required
                      />
                      <select
                        name="severity"
                        className="w-full px-3 py-2 border border-gray-300 rounded"
                        required
                      >
                        <option value="mild">Mild</option>
                        <option value="moderate">Moderate</option>
                        <option value="severe">Severe</option>
                      </select>
                      <input
                        type="text"
                        name="reaction"
                        placeholder="Reaction"
                        className="w-full px-3 py-2 border border-gray-300 rounded"
                      />
                      <button
                        type="submit"
                        className="w-full px-3 py-2 bg-green-600 text-white rounded hover:bg-green-700"
                      >
                        Save Allergy
                      </button>
                    </div>
                  </form>
                )}

                {allergies.length > 0 ? (
                  <div className="space-y-3">
                    {allergies.map((allergy) => (
                      <div
                        key={allergy.id}
                        className="border border-gray-200 rounded-lg p-4"
                      >
                        <p className="font-semibold text-gray-900">
                          {allergy.substance}
                        </p>
                        <p className="text-sm text-gray-600">
                          Severity: {allergy.severity}
                        </p>
                        {allergy.reaction && (
                          <p className="text-sm text-gray-600">
                            Reaction: {allergy.reaction}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-600">No allergies recorded</p>
                )}
              </div>
            )}

            {/* Conditions Tab */}
            {activeTab === "conditions" && (
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold">Medical Conditions</h3>
                  <button
                    onClick={() => setShowAddCondition(!showAddCondition)}
                    className="px-3 py-1 bg-blue-600 text-white rounded text-sm hover:bg-blue-700"
                  >
                    + Add
                  </button>
                </div>

                {showAddCondition && (
                  <form
                    onSubmit={handleAddCondition}
                    className="mb-4 p-4 bg-gray-50 rounded-lg"
                  >
                    <div className="space-y-2">
                      <input
                        type="text"
                        name="cim10"
                        placeholder="CIM-10 Code"
                        className="w-full px-3 py-2 border border-gray-300 rounded"
                      />
                      <input
                        type="text"
                        name="name"
                        placeholder="Condition Name"
                        className="w-full px-3 py-2 border border-gray-300 rounded"
                        required
                      />
                      <select
                        name="status"
                        className="w-full px-3 py-2 border border-gray-300 rounded"
                        required
                      >
                        <option value="active">Active</option>
                        <option value="resolved">Resolved</option>
                        <option value="chronic">Chronic</option>
                      </select>
                      <button
                        type="submit"
                        className="w-full px-3 py-2 bg-green-600 text-white rounded hover:bg-green-700"
                      >
                        Save Condition
                      </button>
                    </div>
                  </form>
                )}

                {conditions.length > 0 ? (
                  <div className="space-y-3">
                    {conditions.map((condition) => (
                      <div
                        key={condition.id}
                        className="border border-gray-200 rounded-lg p-4"
                      >
                        <p className="font-semibold text-gray-900">
                          {condition.condition_name}
                        </p>
                        <p className="text-sm text-gray-600">
                          Code: {condition.cim_10_code}
                        </p>
                        <p className="text-sm text-gray-600">
                          Status: {condition.status}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-600">No conditions recorded</p>
                )}
              </div>
            )}

            {/* Vitals Tab */}
            {activeTab === "vitals" && (
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold">Vital Signs</h3>
                  <button
                    onClick={() => setShowRecordVitals(!showRecordVitals)}
                    className="px-3 py-1 bg-blue-600 text-white rounded text-sm hover:bg-blue-700"
                  >
                    + Record
                  </button>
                </div>

                {showRecordVitals && (
                  <form
                    onSubmit={handleRecordVitals}
                    className="mb-4 p-4 bg-gray-50 rounded-lg"
                  >
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        name="bpSys"
                        placeholder="BP Systolic"
                        className="px-3 py-2 border border-gray-300 rounded"
                        required
                      />
                      <input
                        type="number"
                        name="bpDia"
                        placeholder="BP Diastolic"
                        className="px-3 py-2 border border-gray-300 rounded"
                        required
                      />
                      <input
                        type="number"
                        name="hr"
                        placeholder="Heart Rate"
                        className="px-3 py-2 border border-gray-300 rounded"
                        required
                      />
                      <input
                        type="number"
                        step="0.1"
                        name="temp"
                        placeholder="Temperature"
                        className="px-3 py-2 border border-gray-300 rounded"
                        required
                      />
                      <input
                        type="number"
                        name="rr"
                        placeholder="Respiratory Rate"
                        className="px-3 py-2 border border-gray-300 rounded"
                        required
                      />
                      <input
                        type="number"
                        name="o2"
                        placeholder="O2 Saturation"
                        className="px-3 py-2 border border-gray-300 rounded"
                        required
                      />
                      <input
                        type="number"
                        step="0.1"
                        name="weight"
                        placeholder="Weight (kg)"
                        className="px-3 py-2 border border-gray-300 rounded"
                      />
                      <input
                        type="number"
                        step="0.1"
                        name="height"
                        placeholder="Height (cm)"
                        className="px-3 py-2 border border-gray-300 rounded"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full mt-2 px-3 py-2 bg-green-600 text-white rounded hover:bg-green-700"
                    >
                      Save Vitals
                    </button>
                  </form>
                )}

                {vitals.length > 0 ? (
                  <div className="space-y-3">
                    {vitals.map((vital) => (
                      <div
                        key={vital.id}
                        className="border border-gray-200 rounded-lg p-4"
                      >
                        <p className="text-xs text-gray-500">
                          {new Date(vital.recorded_at).toLocaleString()}
                        </p>
                        <div className="grid grid-cols-2 gap-2 mt-2">
                          <p className="text-sm">
                            BP: {vital.blood_pressure_sys}/
                            {vital.blood_pressure_dia}
                          </p>
                          <p className="text-sm">HR: {vital.heart_rate}</p>
                          <p className="text-sm">Temp: {vital.temperature}°C</p>
                          <p className="text-sm">
                            RR: {vital.respiratory_rate}
                          </p>
                          <p className="text-sm">
                            O2: {vital.oxygen_saturation}%
                          </p>
                          <p className="text-sm">Wt: {vital.weight}kg</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-600">No vital signs recorded</p>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
