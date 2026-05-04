import React, { useState, useEffect } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import {
  CalendarIcon,
  MapPinIcon,
  UserIcon,
  ClockIcon,
  CheckCircleIcon,
  XCircleIcon,
  PencilSquareIcon,
  DocumentTextIcon,
} from "@heroicons/react/24/outline";

import Layout from "../../../components/layout/Layout";
import withProtectedRoute from "../../../lib/protected-route";
import useAuthStore from "../../../lib/auth-store";
import apiClient from "../../../lib/api-client";

function AppointmentDetailPage() {
  const router = useRouter();
  const { id } = router.query;
  const { user } = useAuthStore();

  const [appointment, setAppointment] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  // Edit mode
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({});

  const fetchAppointment = async () => {
    if (!id) return;
    setIsLoading(true);
    setError("");
    try {
      const response = await apiClient.get(`/api/appointments/${id}`);
      setAppointment(response.data.appointment);
      setEditForm(response.data.appointment);
    } catch (err) {
      console.error("Failed to load appointment:", err);
      setError("Failed to load appointment details.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAppointment();
  }, [id]);

  const handleStatusChange = async (newStatus) => {
    try {
      if (newStatus === "confirmed") {
        await apiClient.post(`/api/appointments/${id}/confirm`);
      } else if (newStatus === "cancelled") {
        const reason = prompt("Reason for cancellation?");
        if (!reason && reason !== "") return;
        await apiClient.post(`/api/appointments/${id}/cancel`, { reason });
      } else if (newStatus === "deleted") {
        if (confirm("Are you sure you want to delete this appointment?")) {
          await apiClient.delete(`/api/appointments/${id}`);
          router.push("/appointments");
          return;
        }
      }
      fetchAppointment();
    } catch (err) {
      console.error(`Failed to mark status ${newStatus}:`, err);
      alert("Failed to update status");
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    try {
      await apiClient.put(`/api/appointments/${id}`, {
        appointmentDate: editForm.appointment_date,
        appointmentTime: editForm.appointment_time,
        durationMinutes: editForm.duration_minutes,
        reason: editForm.reason,
        location: editForm.location,
        notes: editForm.notes,
      });
      setIsEditing(false);
      fetchAppointment();
    } catch (err) {
      alert("Failed to update appointment");
    }
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-4 border-gray-200 border-t-teal-600"></div>
        </div>
      </Layout>
    );
  }

  if (error || !appointment) {
    return (
      <Layout>
        <div className="bg-red-50 border-l-4 border-red-400 p-4 mb-6">
          <p className="text-sm text-red-700">
            {error || "Appointment not found"}
          </p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <Head>
        <title>Appointment Details | GenidoChaYat</title>
      </Head>

      <div className="mb-8 sm:flex mx-auto justify-between items-center max-w-4xl">
        <h1 className="text-2xl font-bold text-gray-900">
          Appointment Details
        </h1>

        <div className="mt-4 sm:mt-0 flex gap-2">
          <button
            onClick={() => router.back()}
            className="px-4 py-2 border border-gray-300 rounded shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none"
          >
            Back
          </button>
          {!isEditing && ["admin", "staff", "doctor"].includes(user?.role) && (
            <button
              onClick={() => setIsEditing(true)}
              className="inline-flex items-center px-4 py-2 border border-transparent rounded shadow-sm text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 focus:outline-none"
            >
              <PencilSquareIcon className="-ml-1 mr-2 h-5 w-5" />
              Edit
            </button>
          )}
        </div>
      </div>

      <div className="max-w-4xl mx-auto bg-white shadow overflow-hidden sm:rounded-lg border border-gray-200">
        <div className="px-4 py-5 sm:px-6 bg-gray-50 border-b border-gray-200 flex justify-between items-center">
          <div>
            <h3 className="text-lg leading-6 font-medium text-gray-900">
              {new Date(appointment.appointment_date).toLocaleDateString()} at{" "}
              {appointment.appointment_time}
            </h3>
            <p className="mt-1 max-w-2xl text-sm text-gray-500">
              Status:{" "}
              <span className="font-semibold uppercase">
                {appointment.status}
              </span>
            </p>
          </div>

          <div className="flex gap-2">
            {(appointment.status === "scheduled" ||
              appointment.status === "confirmed") && (
              <button
                onClick={() => handleStatusChange("cancelled")}
                className="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded-full shadow-sm text-white bg-red-600 hover:bg-red-700 focus:outline-none"
              >
                <XCircleIcon className="-ml-0.5 mr-1.5 h-4 w-4" />
                Cancel
              </button>
            )}
            {appointment.status === "scheduled" && (
              <button
                onClick={() => handleStatusChange("confirmed")}
                className="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded-full shadow-sm text-white bg-green-600 hover:bg-green-700 focus:outline-none"
              >
                <CheckCircleIcon className="-ml-0.5 mr-1.5 h-4 w-4" />
                Confirm
              </button>
            )}
          </div>
        </div>

        {isEditing ? (
          <div className="p-6">
            <form onSubmit={handleUpdate} className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:ring-teal-500"
                    value={editForm.appointment_date.split("T")[0]}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        appointment_date: e.target.value,
                      })
                    }
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Time
                  </label>
                  <input
                    type="time"
                    required
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:ring-teal-500"
                    value={editForm.appointment_time}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        appointment_time: e.target.value,
                      })
                    }
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Duration (Minutes)
                  </label>
                  <input
                    type="number"
                    min="15"
                    max="240"
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:ring-teal-500"
                    value={editForm.duration_minutes || ""}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        duration_minutes: parseInt(e.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Location
                  </label>
                  <input
                    type="text"
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:ring-teal-500"
                    value={editForm.location || ""}
                    onChange={(e) =>
                      setEditForm({ ...editForm, location: e.target.value })
                    }
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Reason
                </label>
                <textarea
                  rows={2}
                  className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:ring-teal-500"
                  value={editForm.reason || ""}
                  onChange={(e) =>
                    setEditForm({ ...editForm, reason: e.target.value })
                  }
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Notes
                </label>
                <textarea
                  rows={3}
                  className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:ring-teal-500"
                  value={editForm.notes || ""}
                  onChange={(e) =>
                    setEditForm({ ...editForm, notes: e.target.value })
                  }
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 border border-gray-300 rounded shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 border border-transparent rounded shadow-sm text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 focus:outline-none"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="border-t border-gray-200">
            <dl>
              <div className="bg-white px-4 py-5 sm:grid sm:grid-cols-3 sm:gap-4 sm:px-6">
                <dt className="text-sm font-medium text-gray-500 flex items-center">
                  <UserIcon className="h-4 w-4 mr-2" /> Patient
                </dt>
                <dd className="mt-1 text-sm text-gray-900 sm:mt-0 sm:col-span-2">
                  {appointment.patient_name}
                </dd>
              </div>
              <div className="bg-gray-50 px-4 py-5 sm:grid sm:grid-cols-3 sm:gap-4 sm:px-6">
                <dt className="text-sm font-medium text-gray-500 flex items-center">
                  <UserIcon className="h-4 w-4 mr-2 text-teal-600" /> Doctor
                </dt>
                <dd className="mt-1 text-sm text-gray-900 sm:mt-0 sm:col-span-2">
                  {appointment.doctor_name}
                  <span className="text-gray-500 ml-2">
                    ({appointment.specialization})
                  </span>
                </dd>
              </div>
              <div className="bg-white px-4 py-5 sm:grid sm:grid-cols-3 sm:gap-4 sm:px-6">
                <dt className="text-sm font-medium text-gray-500 flex items-center">
                  <ClockIcon className="h-4 w-4 mr-2" /> Duration
                </dt>
                <dd className="mt-1 text-sm text-gray-900 sm:mt-0 sm:col-span-2">
                  {appointment.duration_minutes} minutes
                </dd>
              </div>
              <div className="bg-gray-50 px-4 py-5 sm:grid sm:grid-cols-3 sm:gap-4 sm:px-6">
                <dt className="text-sm font-medium text-gray-500 flex items-center">
                  <MapPinIcon className="h-4 w-4 mr-2" /> Location
                </dt>
                <dd className="mt-1 text-sm text-gray-900 sm:mt-0 sm:col-span-2">
                  {appointment.location || "Not specified"}
                </dd>
              </div>
              <div className="bg-white px-4 py-5 sm:grid sm:grid-cols-3 sm:gap-4 sm:px-6">
                <dt className="text-sm font-medium text-gray-500">Reason</dt>
                <dd className="mt-1 text-sm text-gray-900 sm:mt-0 sm:col-span-2">
                  {appointment.reason}
                </dd>
              </div>
              {appointment.notes && (
                <div className="bg-gray-50 px-4 py-5 sm:grid sm:grid-cols-3 sm:gap-4 sm:px-6 border-t border-gray-200">
                  <dt className="text-sm font-medium text-gray-500 flex items-center">
                    <DocumentTextIcon className="h-4 w-4 mr-2" /> Notes
                  </dt>
                  <dd className="mt-1 text-sm text-gray-900 sm:mt-0 sm:col-span-2 whitespace-pre-wrap">
                    {appointment.notes}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        )}
      </div>

      {/* Danger Zone */}
      {!isEditing && ["admin", "staff"].includes(user?.role) && (
        <div className="max-w-4xl mx-auto mt-8 bg-red-50 sm:rounded-lg border border-red-200 p-4 flex justify-between items-center">
          <div>
            <h4 className="text-sm font-medium text-red-800">
              Delete Appointment
            </h4>
            <p className="text-xs text-red-600 mt-1">
              This is a soft delete, but will remove it from the active views.
            </p>
          </div>
          <button
            onClick={() => handleStatusChange("deleted")}
            className="px-4 py-2 border border-red-300 rounded shadow-sm text-sm font-medium text-red-700 bg-white hover:bg-red-50 focus:outline-none"
          >
            Delete
          </button>
        </div>
      )}
    </Layout>
  );
}

export default withProtectedRoute(AppointmentDetailPage, [
  "admin",
  "doctor",
  "staff",
  "patient",
]);
