import React, { useState, useEffect } from "react";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import {
  CalendarIcon,
  ClockIcon,
  MapPinIcon,
  UserIcon,
  PlusIcon,
  CheckCircleIcon,
  XCircleIcon,
  EyeIcon,
  FunnelIcon,
} from "@heroicons/react/24/outline";

import Layout from "../../components/layout/Layout";
import withProtectedRoute from "../../lib/protected-route";
import useAuthStore from "../../lib/auth-store";
import apiClient from "../../lib/api-client";

function AppointmentsPage() {
  const { user } = useAuthStore();
  const router = useRouter();
  const [appointments, setAppointments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters
  const [statusFilter, setStatusFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");

  const fetchAppointments = async () => {
    setIsLoading(true);
    setError("");
    try {
      let url = "/api/appointments?limit=50";

      // Basic filtering support
      if (statusFilter) url += `&status=${statusFilter}`;
      if (dateFilter) url += `&date=${dateFilter}`;

      // If user is a doctor, they might want to see only their appointments initially
      // Or if a patient, only theirs, but let's assume this is a general dashboard for staff/admin/doctors

      const response = await apiClient.get(url);
      setAppointments(response.data.appointments || []);
    } catch (err) {
      console.error("Failed to fetch appointments:", err);
      setError("Failed to load appointments. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAppointments();
  }, [statusFilter, dateFilter]);

  const handleStatusChange = async (id, newStatus) => {
    try {
      if (newStatus === "confirmed") {
        await apiClient.post(`/api/appointments/${id}/confirm`);
      } else if (newStatus === "cancelled") {
        await apiClient.post(`/api/appointments/${id}/cancel`, {
          reason: "Cancelled from dashboard",
        });
      }
      // Refresh list
      fetchAppointments();
    } catch (err) {
      console.error(`Failed to mark status ${newStatus}:`, err);
      alert("Failed to update status");
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "scheduled":
        return (
          <span className="px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 text-blue-800">
            Scheduled
          </span>
        );
      case "confirmed":
        return (
          <span className="px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">
            Confirmed
          </span>
        );
      case "completed":
        return (
          <span className="px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-gray-100 text-gray-800">
            Completed
          </span>
        );
      case "cancelled":
        return (
          <span className="px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-red-100 text-red-800">
            Cancelled
          </span>
        );
      default:
        return (
          <span className="px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-gray-100 text-gray-800">
            {status}
          </span>
        );
    }
  };

  return (
    <Layout>
      <Head>
        <title>Appointments | GenidoChaYat</title>
      </Head>

      <div className="sm:flex sm:items-center sm:justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Appointments</h1>
          <p className="mt-2 text-sm text-gray-700">
            Manage patient appointments and schedules.
          </p>
        </div>
        <div className="mt-4 sm:mt-0 flex gap-2">
          <Link
            href="/doctor-availability"
            className="inline-flex items-center justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 sm:w-auto"
          >
            <CalendarIcon className="-ml-1 mr-2 h-5 w-5 text-gray-400" />
            Doctor Schedules
          </Link>
          <Link
            href="/appointments/book"
            className="inline-flex items-center justify-center rounded-md border border-transparent bg-teal-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 sm:w-auto"
          >
            <PlusIcon className="-ml-1 mr-2 h-5 w-5" />
            Book Appointment
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 mb-6 flex flex-wrap gap-4 items-end">
        <div>
          <label
            htmlFor="status"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Status
          </label>
          <select
            id="status"
            className="block w-48 rounded-md border-gray-300 shadow-sm focus:border-teal-500 focus:ring-teal-500 sm:text-sm"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="scheduled">Scheduled</option>
            <option value="confirmed">Confirmed</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="date"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Date
          </label>
          <input
            type="date"
            id="date"
            className="block w-48 rounded-md border-gray-300 shadow-sm focus:border-teal-500 focus:ring-teal-500 sm:text-sm"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setStatusFilter("");
            setDateFilter("");
          }}
          className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none"
        >
          <FunnelIcon className="h-4 w-4 mr-1 text-gray-500" />
          Clear Filters
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border-l-4 border-red-400 p-4 mb-6">
          <div className="flex">
            <div className="ml-3">
              <p className="text-sm text-red-700">{error}</p>
            </div>
          </div>
        </div>
      )}

      {/* Appointments Data */}
      <div className="bg-white shadow overflow-hidden sm:rounded-lg border border-gray-200">
        {isLoading ? (
          <div className="p-8 text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-gray-200 border-t-teal-600"></div>
            <p className="mt-2 text-gray-500">Loading appointments...</p>
          </div>
        ) : appointments.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            <p>No appointments found matching your criteria.</p>
          </div>
        ) : (
          <ul className="divide-y divide-gray-200">
            {appointments.map((appointment) => (
              <li key={appointment.id} className="hover:bg-gray-50">
                <div className="px-4 py-4 sm:px-6">
                  <div className="flex items-center justify-between">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                      <div className="flex items-center text-sm font-medium text-teal-600">
                        <UserIcon className="flex-shrink-0 mr-1.5 h-5 w-5 text-gray-400" />
                        {appointment.patient_name || "Unknown Patient"}
                      </div>
                      <div className="flex items-center text-sm text-gray-500">
                        <CalendarIcon className="flex-shrink-0 mr-1.5 h-5 w-5 text-gray-400" />
                        <span className="font-medium text-gray-900 mr-2">
                          {new Date(
                            appointment.appointment_date,
                          ).toLocaleDateString()}
                        </span>
                        <ClockIcon className="flex-shrink-0 mx-1.5 h-5 w-5 text-gray-400" />
                        {appointment.appointment_time} (
                        {appointment.duration_minutes} min)
                      </div>
                    </div>
                    <div className="ml-2 flex-shrink-0 flex gap-2 items-center">
                      {getStatusBadge(appointment.status)}
                    </div>
                  </div>

                  <div className="mt-2 sm:flex sm:justify-between">
                    <div className="sm:flex flex-col gap-1 text-sm text-gray-500">
                      <p className="flex items-center">
                        <strong className="mr-1 text-gray-700">Doctor:</strong>{" "}
                        {appointment.doctor_name} ({appointment.specialization})
                      </p>
                      <p className="flex items-center">
                        <strong className="mr-1 text-gray-700">Reason:</strong>{" "}
                        {appointment.reason}
                      </p>
                      {appointment.location && (
                        <p className="flex items-center mt-1">
                          <MapPinIcon className="flex-shrink-0 mr-1 h-4 w-4 text-gray-400" />
                          {appointment.location}
                        </p>
                      )}
                    </div>

                    <div className="mt-2 flex items-center space-x-3 sm:mt-0">
                      {(appointment.status === "scheduled" ||
                        appointment.status === "confirmed") && (
                        <button
                          onClick={() =>
                            handleStatusChange(appointment.id, "cancelled")
                          }
                          className="text-red-600 hover:text-red-900 bg-red-50 p-1.5 rounded-full"
                          title="Cancel Appointment"
                        >
                          <XCircleIcon className="h-5 w-5" />
                        </button>
                      )}
                      {appointment.status === "scheduled" && (
                        <button
                          onClick={() =>
                            handleStatusChange(appointment.id, "confirmed")
                          }
                          className="text-green-600 hover:text-green-900 bg-green-50 p-1.5 rounded-full"
                          title="Confirm Appointment"
                        >
                          <CheckCircleIcon className="h-5 w-5" />
                        </button>
                      )}

                      <Link
                        href={`/appointments/${appointment.id}`}
                        className="text-teal-600 hover:text-teal-900 bg-teal-50 p-1.5 rounded-full"
                        title="View Details"
                      >
                        <EyeIcon className="h-5 w-5" />
                      </Link>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Layout>
  );
}

export default withProtectedRoute(AppointmentsPage, [
  "admin",
  "doctor",
  "staff",
]);
