import React, { useState, useEffect } from "react";
import Head from "next/head";
import {
  CalendarIcon,
  MapPinIcon,
  UserIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline";

import Layout from "../../components/layout/Layout";
import withProtectedRoute from "../../lib/protected-route";
import useAuthStore from "../../lib/auth-store";
import apiClient from "../../lib/api-client";

function DoctorAvailabilityPage() {
  const [doctors, setDoctors] = useState([]);
  const [specializations, setSpecializations] = useState([]);
  const [selectedSpec, setSelectedSpec] = useState("");
  const [selectedDoctor, setSelectedDoctor] = useState("");
  const [calendar, setCalendar] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchDoctors = async () => {
    setIsLoading(true);
    try {
      const response = await apiClient.get("/api/appointments/doctors/all");
      const docs = response.data.doctors || [];
      setDoctors(docs);

      // Derive specializations from the distinct list
      const specs = [
        ...new Set(docs.map((d) => d.specialization).filter(Boolean)),
      ];
      setSpecializations(specs);
    } catch (err) {
      console.error("Failed to load doctors:", err);
      setError("Failed to load doctors list.");
    } finally {
      setIsLoading(false);
    }
  };

  const fetchCalendar = async (doctorId) => {
    if (!doctorId) return;
    setIsLoading(true);
    try {
      const response = await apiClient.get(
        `/api/appointments/doctor/${doctorId}/calendar?daysAhead=30`,
      );
      setCalendar(response.data.calendar || []);
    } catch (err) {
      console.error("Failed to fetch calendar:", err);
      setError("Failed to load calendar for selected doctor.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDoctors();
  }, []);

  useEffect(() => {
    if (selectedDoctor) {
      fetchCalendar(selectedDoctor);
    } else {
      setCalendar([]);
    }
  }, [selectedDoctor]);

  const filteredDoctors = selectedSpec
    ? doctors.filter((d) => d.specialization === selectedSpec)
    : doctors;

  const getDayName = (dayIndex) => {
    const days = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ];
    return days[dayIndex] || "";
  };

  return (
    <Layout>
      <Head>
        <title>Doctor Availability | GenidoChaYat</title>
      </Head>

      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">
          Doctor Availability
        </h1>
        <p className="mt-2 text-sm text-gray-700">
          Check doctor schedules and availability across the hospital.
        </p>
      </div>

      {error && (
        <div className="bg-red-50 border-l-4 border-red-400 p-4 mb-6">
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Doctor Selection Panel */}
        <div className="lg:col-span-1 bg-white shadow rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4 flex items-center">
            <UserGroupIcon className="h-5 w-5 mr-2 text-teal-500" />
            Select Doctor
          </h2>

          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Filter by Specialization
            </label>
            <select
              className="block w-full rounded-md border-gray-300 shadow-sm focus:border-teal-500 focus:ring-teal-500 sm:text-sm"
              value={selectedSpec}
              onChange={(e) => setSelectedSpec(e.target.value)}
            >
              <option value="">All Specializations</option>
              {specializations.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3 max-h-96 overflow-y-auto pr-2">
            {filteredDoctors.map((doctor) => (
              <button
                key={doctor.id}
                onClick={() => setSelectedDoctor(doctor.id)}
                className={`w-full text-left p-3 rounded-lg border ${
                  selectedDoctor === doctor.id
                    ? "bg-teal-50 border-teal-500 ring-1 ring-teal-500"
                    : "bg-white border-gray-200 hover:bg-gray-50"
                }`}
              >
                <div className="font-medium text-gray-900">
                  {doctor.display_name}
                </div>
                <div className="text-sm text-gray-500">
                  {doctor.specialization}
                </div>
              </button>
            ))}
            {filteredDoctors.length === 0 && !isLoading && (
              <div className="text-sm text-gray-500 text-center py-4">
                No doctors found.
              </div>
            )}
          </div>
        </div>

        {/* Calendar View Panel */}
        <div className="lg:col-span-2 bg-white shadow rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4 flex items-center">
            <CalendarIcon className="h-5 w-5 mr-2 text-teal-500" />
            30-Day Calendar View
          </h2>

          {!selectedDoctor ? (
            <div className="text-center py-12 text-gray-500">
              Please select a doctor to view their availability calendar.
            </div>
          ) : isLoading ? (
            <div className="py-12 text-center">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-gray-200 border-t-teal-600"></div>
              <p className="mt-2 text-gray-500">Loading schedule...</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {calendar.map((day) => {
                const dateObj = new Date(day.date);
                const isPast =
                  dateObj < new Date(new Date().setHours(0, 0, 0, 0));

                return (
                  <div
                    key={day.date}
                    className={`p-3 rounded-lg border flex flex-col items-center justify-center text-center ${
                      !day.available || isPast
                        ? "bg-gray-50 border-gray-200 opacity-60"
                        : "bg-white border-green-200 shadow-sm hover:border-green-300"
                    }`}
                  >
                    <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                      {getDayName(day.dayOfWeek).substring(0, 3)}
                    </div>
                    <div className="text-lg font-bold text-gray-900 my-1">
                      {dateObj.getDate()}
                    </div>
                    <div className="text-xs text-gray-500 mb-2">
                      {dateObj.toLocaleString("default", { month: "short" })}
                    </div>

                    {isPast ? (
                      <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-gray-200 text-gray-700">
                        Past
                      </span>
                    ) : !day.available ? (
                      <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-red-100 text-red-700">
                        Unavailable
                      </span>
                    ) : (
                      <>
                        <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-green-100 text-green-700 mb-1">
                          Available
                        </span>
                        <div className="text-xs text-gray-500">
                          {day.appointmentCount} appts booked
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}

export default withProtectedRoute(DoctorAvailabilityPage, [
  "admin",
  "staff",
  "doctor",
  "patient",
]);
