import React, { useState, useEffect } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { 
  CheckCircleIcon,
  PlusIcon,
  BeakerIcon,
  HeartIcon
} from "@heroicons/react/24/outline";

import Layout from "../../../components/layout/Layout";
import withProtectedRoute from "../../../lib/protected-route";
import apiClient from "../../../lib/api-client";

function ActiveConsultationPage() {
  const router = useRouter();
  const { id } = router.query;
  
  const [encounter, setEncounter] = useState(null);
  const [prescriptions, setPrescriptions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Forms limits
  const [notes, setNotes] = useState("");
  const [assessmentPlan, setAssessmentPlan] = useState("");
  
  // RX form
  const [showRxForm, setShowRxForm] = useState(false);
  const [rxForm, setRxForm] = useState({
    medicationName: "", dosageValue: "", dosageUnit: "mg", frequency: "1x/day", routeOfAdministration: "Oral", durationDays: "7", quantity: "1", instructions: ""
  });

  const fetchEncounter = async () => {
    if (!id) return;
    try {
      const res = await apiClient.get(`/api/consultations/${id}`);
      setEncounter(res.data.encounter);
      setNotes(res.data.encounter.notes || "");
      setAssessmentPlan(res.data.encounter.assessment_plan || "");
      setPrescriptions(res.data.encounter.prescriptions || []);
    } catch (err) {
      console.error(err);
      alert("Failed to load encounter");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchEncounter();
  }, [id]);

  const handleSaveNotes = async () => {
    setIsSaving(true);
    try {
      await apiClient.put(`/api/consultations/${id}`, {
        notes,
        assessmentPlan
      });
      fetchEncounter();
    } catch (err) {
      alert("Failed to save changes");
    } finally {
      setIsSaving(false);
    }
  };

  const handleComplete = async () => {
    if (!confirm("Are you sure you want to complete this consultation? It will be locked.")) return;
    try {
      await handleSaveNotes(); // save first
      await apiClient.post(`/api/consultations/${id}/complete`);
      fetchEncounter();
    } catch(err) {
      alert("Failed to complete consultation");
    }
  };

  const handleAddRx = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(`/api/consultations/${id}/prescriptions`, rxForm);
      setShowRxForm(false);
      setRxForm({ medicationName: "", dosageValue: "", dosageUnit: "mg", frequency: "1x/day", routeOfAdministration: "Oral", durationDays: "7", quantity: "1", instructions: "" });
      fetchEncounter();
    } catch(err) {
      alert("Failed to add prescription");
    }
  };

  if (isLoading) {
    return <Layout><div className="flex justify-center items-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-4 border-teal-600 border-t-transparent"></div></div></Layout>;
  }

  if (!encounter) return <Layout><p>Consultation not found.</p></Layout>;

  const isCompleted = encounter.status === 'completed';

  return (
    <Layout>
      <Head>
        <title>Consultation | GenidoChaYat</title>
      </Head>

      {/* Header */}
      <div className="mb-6 flex justify-between items-center bg-white p-4 shadow sm:rounded-lg border border-gray-200">
        <div>
          <h1 className="text-xl font-bold text-gray-900">
            {encounter.patient.first_name} {encounter.patient.last_name}
          </h1>
          <div className="flex mt-1 text-sm text-gray-500 space-x-4">
            <span>DOB: {new Date(encounter.patient.date_of_birth).toLocaleDateString()}</span>
            <span>Gender: {encounter.patient.gender}</span>
            <span className={`capitalize font-semibold ${isCompleted ? 'text-green-600' : 'text-yellow-600'}`}>
              Status: {encounter.status}
            </span>
          </div>
        </div>
        <div className="flex space-x-3">
          {!isCompleted && (
            <>
              <button
                onClick={handleSaveNotes}
                disabled={isSaving}
                className="px-4 py-2 border border-gray-300 rounded shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none"
              >
                {isSaving ? "Saving..." : "Save Draft"}
              </button>
              <button
                onClick={handleComplete}
                className="inline-flex items-center px-4 py-2 border border-transparent rounded shadow-sm text-sm font-medium text-white bg-green-600 hover:bg-green-700 focus:outline-none"
              >
                <CheckCircleIcon className="-ml-1 mr-2 h-5 w-5" />
                Complete Visit
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Vitals & History */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white shadow sm:rounded-lg border border-gray-200 p-4">
            <h3 className="text-md font-medium text-gray-900 border-b pb-2 mb-3 flex items-center">
              <HeartIcon className="h-5 w-5 mr-2 text-red-500" />
              Chief Complaint & Vitals
            </h3>
            <p className="text-sm font-semibold">Chief Complaint:</p>
            <p className="text-sm text-gray-700 mb-4">{encounter.chief_complaint || "Not specified"}</p>
            
            <p className="text-sm font-semibold">Vital Signs Recorded:</p>
            {encounter.vital_signs && Object.keys(encounter.vital_signs).length > 0 ? (
              <ul className="mt-2 text-sm text-gray-600 space-y-1">
                {encounter.vital_signs.temperature && <li>Temp: {encounter.vital_signs.temperature} °C</li>}
                {encounter.vital_signs.systolicBp && <li>BP: {encounter.vital_signs.systolicBp}/{encounter.vital_signs.diastolicBp}</li>}
                {encounter.vital_signs.heartRate && <li>Pulse: {encounter.vital_signs.heartRate} bpm</li>}
                {encounter.vital_signs.weight && <li>Weight: {encounter.vital_signs.weight} kg</li>}
              </ul>
            ) : <p className="text-sm text-gray-500 italic mt-1">No vitals recorded.</p>}
          </div>

          <div className="bg-white shadow sm:rounded-lg border border-gray-200 p-4">
             <h3 className="text-md font-medium text-gray-900 border-b pb-2 mb-3 flex items-center">
              <BeakerIcon className="h-5 w-5 mr-2 text-teal-500" />
              Prescriptions
            </h3>
            {prescriptions.length === 0 ? (
               <p className="text-sm text-gray-500">No active prescriptions for this visit.</p>
            ) : (
              <ul className="divide-y divide-gray-200">
                {prescriptions.map(rx => (
                  <li key={rx.id} className="py-3">
                    <p className="text-sm font-semibold text-gray-900">{rx.medication_name}</p>
                    <p className="text-xs text-gray-600">{rx.dosage_value} {rx.dosage_unit}, {rx.frequency}</p>
                    <p className="text-xs text-gray-500">{rx.duration_days} days. {rx.instructions}</p>
                  </li>
                ))}
              </ul>
            )}

            {!isCompleted && (
              <div className="mt-4">
                {showRxForm ? (
                  <form onSubmit={handleAddRx} className="space-y-3 bg-gray-50 p-3 rounded-md border border-gray-200">
                    <input type="text" required placeholder="Medication Name" className="w-full text-sm border-gray-300 rounded" value={rxForm.medicationName} onChange={e => setRxForm({...rxForm, medicationName: e.target.value})} />
                    <div className="grid grid-cols-2 gap-2">
                      <input type="number" required placeholder="Dosage" className="text-sm border-gray-300 rounded" value={rxForm.dosageValue} onChange={e => setRxForm({...rxForm, dosageValue: e.target.value})} />
                      <select className="text-sm border-gray-300 rounded" value={rxForm.dosageUnit} onChange={e => setRxForm({...rxForm, dosageUnit: e.target.value})}>
                        <option>mg</option><option>ml</option><option>g</option><option>units</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                       <input type="text" placeholder="Frequency" className="text-sm border-gray-300 rounded" value={rxForm.frequency} onChange={e => setRxForm({...rxForm, frequency: e.target.value})} />
                       <input type="number" required placeholder="Duration (days)" className="text-sm border-gray-300 rounded" value={rxForm.durationDays} onChange={e => setRxForm({...rxForm, durationDays: e.target.value})} />
                    </div>
                    <textarea rows="2" placeholder="Instructions" className="w-full text-sm border-gray-300 rounded" value={rxForm.instructions} onChange={e => setRxForm({...rxForm, instructions: e.target.value})} />
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => setShowRxForm(false)} className="text-xs px-2 py-1 text-gray-500">Cancel</button>
                      <button type="submit" className="text-xs px-3 py-1 bg-teal-600 text-white rounded">Add</button>
                    </div>
                  </form>
                ) : (
                  <button onClick={() => setShowRxForm(true)} className="text-sm text-teal-600 hover:text-teal-800 font-medium flex items-center">
                    <PlusIcon className="h-4 w-4 mr-1" /> Add Prescription
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Charting (SOAP notes basically) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white shadow sm:rounded-lg border border-gray-200 overflow-hidden">
             <div className="p-4 bg-gray-50 border-b border-gray-200">
               <h2 className="text-lg font-medium text-gray-900">Clinical Notes</h2>
             </div>
             <div className="p-4 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Objective / Subjective Notes (History of Present Illness)</label>
                  <textarea
                    rows={6}
                    disabled={isCompleted}
                    className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-teal-500 focus:border-teal-500 sm:text-sm disabled:bg-gray-100 disabled:text-gray-600"
                    placeholder="Enter observation notes..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Assessment & Plan</label>
                  <textarea
                    rows={5}
                    disabled={isCompleted}
                    className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-teal-500 focus:border-teal-500 sm:text-sm disabled:bg-gray-100 disabled:text-gray-600"
                    placeholder="Diagnoses and treatment plan..."
                    value={assessmentPlan}
                    onChange={(e) => setAssessmentPlan(e.target.value)}
                  />
                </div>
             </div>
          </div>
        </div>

      </div>
    </Layout>
  );
}

export default withProtectedRoute(ActiveConsultationPage, ["doctor", "nurse"]);