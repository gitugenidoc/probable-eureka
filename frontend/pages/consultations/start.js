import React, { useState, useEffect } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { PlusIcon } from "@heroicons/react/24/outline";

import Layout from "../../components/layout/Layout";
import withProtectedRoute from "../../lib/protected-route";
import apiClient from "../../lib/api-client";

function StartConsultationPage() {
  const router = useRouter();
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedPatient, setSelectedPatient] = useState(null);
  
  const [formData, setFormData] = useState({
    encounterType: "outpatient",
    reasonForVisit: "",
    chiefComplaint: "",
    vitalSigns: {
      temperature: "",
      systolicBp: "",
      diastolicBp: "",
      heartRate: "",
      weight: ""
    }
  });

  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (search.length > 2) {
      const timer = setTimeout(async () => {
        try {
          const res = await apiClient.get(`/api/patients?search=${search}`);
          setPatients(res.data.patients || []);
        } catch (err) {
          console.error("Search failed:", err);
        }
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [search]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedPatient) return alert("Select a patient first");
    
    setIsLoading(true);
    try {
      // Clean up empty vital signs
      const vitals = {};
      Object.keys(formData.vitalSigns).forEach(k => {
        if (formData.vitalSigns[k] !== "") vitals[k] = parseFloat(formData.vitalSigns[k]);
      });

      const payload = {
        patientId: selectedPatient.id,
        encounterType: formData.encounterType,
        reasonForVisit: formData.reasonForVisit,
        chiefComplaint: formData.chiefComplaint,
        vitalSigns: Object.keys(vitals).length > 0 ? vitals : undefined
      };

      const res = await apiClient.post("/api/consultations", payload);
      router.push(`/consultations/${res.data.encounter.id}`);
    } catch (err) {
      console.error(err);
      alert("Failed to start consultation");
      setIsLoading(false);
    }
  };

  return (
    <Layout>
      <Head>
        <title>Start Consultation | GenidoChaYat</title>
      </Head>

      <div className="max-w-3xl mx-auto">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">Start New Consultation</h1>

        <div className="bg-white shadow sm:rounded-lg overflow-hidden border border-gray-200">
          <form onSubmit={handleSubmit} className="p-6 space-y-6">
            
            {/* Patient Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-700">Patient Search</label>
              {!selectedPatient ? (
                <div className="mt-1">
                  <input
                    type="text"
                    className="shadow-sm focus:ring-teal-500 focus:border-teal-500 block w-full sm:text-sm border-gray-300 rounded-md"
                    placeholder="Search by ID, Name, or NSS..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  {patients.length > 0 && (
                    <ul className="mt-2 border border-gray-200 rounded-md divide-y divide-gray-200 max-h-48 overflow-y-auto">
                      {patients.map(p => (
                        <li 
                          key={p.id} 
                          className="px-4 py-2 hover:bg-teal-50 cursor-pointer text-sm"
                          onClick={() => { setSelectedPatient(p); setPatients([]); setSearch(""); }}
                        >
                          <span className="font-medium text-gray-900">{p.first_name} {p.last_name}</span>
                          <span className="text-gray-500 ml-2">NSS: {p.nss}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : (
                <div className="mt-2 p-3 bg-teal-50 border border-teal-200 rounded-md flex justify-between items-center">
                  <span className="font-medium text-teal-800">{selectedPatient.first_name} {selectedPatient.last_name} (DOB: {new Date(selectedPatient.date_of_birth).toLocaleDateString()})</span>
                  <button type="button" onClick={() => setSelectedPatient(null)} className="text-sm text-teal-600 hover:text-teal-800 font-medium">Change</button>
                </div>
              )}
            </div>

            {/* Encounter Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700">Encounter Type</label>
                <select
                  className="mt-1 shadow-sm focus:ring-teal-500 focus:border-teal-500 block w-full sm:text-sm border-gray-300 rounded-md"
                  value={formData.encounterType}
                  onChange={e => setFormData({...formData, encounterType: e.target.value})}
                >
                  <option value="outpatient">Outpatient (Consultation table)</option>
                  <option value="emergency">Emergency</option>
                  <option value="inpatient">Inpatient</option>
                  <option value="telemedicine">Telemedicine</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Reason for Visit</label>
                <input
                  type="text"
                  className="mt-1 shadow-sm focus:ring-teal-500 focus:border-teal-500 block w-full sm:text-sm border-gray-300 rounded-md"
                  value={formData.reasonForVisit}
                  onChange={e => setFormData({...formData, reasonForVisit: e.target.value})}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">Chief Complaint</label>
              <textarea
                rows={2}
                className="mt-1 shadow-sm focus:ring-teal-500 focus:border-teal-500 block w-full sm:text-sm border-gray-300 rounded-md"
                value={formData.chiefComplaint}
                onChange={e => setFormData({...formData, chiefComplaint: e.target.value})}
              />
            </div>

            {/* Initial Vitals */}
            <div className="border-t border-gray-200 pt-6">
              <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">Initial Vitals (Optional)</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700">Temp (°C)</label>
                  <input type="number" step="0.1" className="mt-1 block w-full shadow-sm sm:text-sm border-gray-300 rounded-md"
                    value={formData.vitalSigns.temperature} onChange={e => setFormData({...formData, vitalSigns: {...formData.vitalSigns, temperature: e.target.value}})}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700">Heart Rate (bpm)</label>
                  <input type="number" className="mt-1 block w-full shadow-sm sm:text-sm border-gray-300 rounded-md"
                    value={formData.vitalSigns.heartRate} onChange={e => setFormData({...formData, vitalSigns: {...formData.vitalSigns, heartRate: e.target.value}})}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700">Systolic BP</label>
                  <input type="number" className="mt-1 block w-full shadow-sm sm:text-sm border-gray-300 rounded-md"
                    value={formData.vitalSigns.systolicBp} onChange={e => setFormData({...formData, vitalSigns: {...formData.vitalSigns, systolicBp: e.target.value}})}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700">Diastolic BP</label>
                  <input type="number" className="mt-1 block w-full shadow-sm sm:text-sm border-gray-300 rounded-md"
                    value={formData.vitalSigns.diastolicBp} onChange={e => setFormData({...formData, vitalSigns: {...formData.vitalSigns, diastolicBp: e.target.value}})}
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-gray-200 pt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => router.back()}
                className="px-4 py-2 border border-gray-300 rounded shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isLoading || !selectedPatient}
                className="inline-flex items-center px-4 py-2 border border-transparent rounded shadow-sm text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50"
              >
                {isLoading ? "Starting..." : "Start Encounter"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Layout>
  );
}

export default withProtectedRoute(StartConsultationPage, ["doctor", "nurse"]);