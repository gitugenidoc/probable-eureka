import React, { useState, useEffect } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import {
  CalendarIcon,
  MapPinIcon,
  UserIcon,
  ClockIcon,
  CheckCircleIcon,
} from "@heroicons/react/24/outline";

import Layout from "../../components/layout/Layout";
import withProtectedRoute from "../../lib/protected-route";
import useAuthStore from "../../lib/auth-store";
import apiClient from "../../lib/api-client";

function BookAppointmentPage() {
  const router = useRouter();
  const { user } = useAuthStore();

  // Wizard state
  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  // Data for selections
  const [patients, setPatients] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");

  const [specializations, setSpecializations] = useState([]);
  const [selectedSpec, setSelectedSpec] = useState("");
  const [doctors, setDoctors] = useState([]);

  const [calendar, setCalendar] = useState([]);
  const [availableSlots, setAvailableSlots] = useState([]);

  // Form state
  const [formData, setFormData] = useState({
    patientId: user?.role === "patient" ? user.userId : "",
    doctorId: "",
    appointmentDate: "",
    appointmentTime: "",
    reason: "",
    durationMinutes: 30, // Default
    notes: "",
  });

  // Step 1: Search Patients (if not patient role)
  useEffect(() => {
    if (user?.role !== "patient" && step === 1 && searchQuery.length > 2) {
      const delayDebounceFn = setTimeout(async () => {
        try {
          const response = await apiClient.get(
            `/api/patients/search?q=${searchQuery}`,
          );
          setPatients(response.data.patients || []);
        } catch (err) {
          console.error("Patient search failed:", err);
        }
      }, 500);

      return () => clearTimeout(delayDebounceFn);
    }
  }, [searchQuery, step, user]);

  // Step 2: Load Doctors
  useEffect(() => {
    if (step === 2) {
      const fetchDoctors = async () => {
        setIsLoading(true);
        try {
          const response = await apiClient.get("/api/appointments/doctors/all");
          const docs = response.data.doctors || [];
          setDoctors(docs);
          setSpecializations([
            ...new Set(docs.map((d) => d.specialization).filter(Boolean)),
          ]);
        } catch (err) {
          setError("Failed to load doctors.");
        } finally {
          setIsLoading(false);
        }
      };
      fetchDoctors();
    }
  }, [step]);

  // Step 3: Load Calendar for Selected Doctor
  useEffect(() => {
    if (step === 3 && formData.doctorId) {
      const fetchCalendar = async () => {
        setIsLoading(true);
        try {
          const response = await apiClient.get(
            `/api/appointments/doctor/${formData.doctorId}/calendar?daysAhead=30`,
          );
          setCalendar(response.data.calendar || []);
        } catch (err) {
          setError("Failed to load doctor calendar.");
        } finally {
          setIsLoading(false);
        }
      };
      fetchCalendar();
    }
  }, [step, formData.doctorId]);

  // Load Time Slots for Selected Date
  useEffect(() => {
    if (step === 3 && formData.doctorId && formData.appointmentDate) {
      const fetchSlots = async () => {
        setIsLoading(true);
        try {
          const response = await apiClient.get(
            `/api/appointments/doctor/${formData.doctorId}/availability/${formData.appointmentDate}`,
          );
          setAvailableSlots(response.data.slots || []);
        } catch (err) {
          setError("Failed to load available time slots.");
        } finally {
          setIsLoading(false);
        }
      };
      fetchSlots();
    }
  }, [step, formData.doctorId, formData.appointmentDate]);

  const handleNext = () => {
    setError("");
    // Validations before moving to next step
    if (step === 1 && !formData.patientId)
      return setError("Please select a patient.");
    if (step === 2 && !formData.doctorId)
      return setError("Please select a doctor.");
    if (step === 3 && (!formData.appointmentDate || !formData.appointmentTime))
      return setError("Please select a date and time.");

    setStep((s) => s + 1);
  };

  const handleBack = () => {
    setError("");
    setStep((s) => s - 1);
  };

  const handleBook = async () => {
    if (!formData.reason) return setError("Reason for visit is required.");

    setIsLoading(true);
    setError("");
    try {
      await apiClient.post("/api/appointments", formData);
      setStep(5); // Success step
    } catch (err) {
      setError(
        err.response?.data?.error ||
          "Failed to book appointment. Time slot may have been taken.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const filteredDoctors = selectedSpec
    ? doctors.filter((d) => d.specialization === selectedSpec)
    : doctors;

  return (
    <Layout>
      <Head>
        <title>Book Appointment | GenidoChaYat</title>
      </Head>

      <div className="max-w-3xl mx-auto">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-gray-900">Book Appointment</h1>
          <p className="mt-2 text-sm text-gray-700">
            Follow the steps to schedule a visit.
          </p>
        </div>

        {/* Progress Bar */}
        <nav aria-label="Progress" className="mb-8 text-center">
          <ol
            role="list"
            className="flex items-center justify-center space-x-4"
          >
            {[1, 2, 3, 4].map((s) => (
              <li key={s} className="flex items-center">
                <div
                  className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-medium ${
                    step > s
                      ? "bg-teal-600 text-white"
                      : step === s
                        ? "bg-teal-100 border-2 border-teal-600 text-teal-600"
                        : "bg-gray-100 text-gray-500"
                  }`}
                >
                  {step > s ? <CheckCircleIcon className="w-5 h-5" /> : s}
                </div>
                {s < 4 && <div className="ml-4 w-12 h-1 bg-gray-200"></div>}
              </li>
            ))}
          </ol>
        </nav>

        {error && (
          <div className="bg-red-50 border-l-4 border-red-400 p-4 mb-6">
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        <div className="bg-white shadow sm:rounded-lg mb-6 border border-gray-200 p-6 min-h-[400px]">
          {/* STEP 1: Select Patient */}
          {step === 1 && (
            <div>
              <h2 className="text-xl font-medium text-gray-900 mb-6">
                Select Patient
              </h2>
              {user?.role === "patient" ? (
                <div className="bg-blue-50 p-4 rounded-md">
                  <p className="text-blue-800">
                    Booking appointment for yourself.
                  </p>
                </div>
              ) : (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Search Patient (Name, CIN, Phone)
                  </label>
                  <input
                    type="text"
                    className="block w-full rounded-md border-gray-300 shadow-sm focus:border-teal-500 focus:ring-teal-500 mb-4"
                    placeholder="Type at least 3 characters..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />

                  {patients.length > 0 ? (
                    <ul className="divide-y divide-gray-200 border rounded-md">
                      {patients.map((p) => (
                        <li
                          key={p.id}
                          className={`p-4 cursor-pointer hover:bg-gray-50 ${formData.patientId === p.id ? "bg-teal-50 border-l-4 border-teal-500" : ""}`}
                          onClick={() =>
                            setFormData({ ...formData, patientId: p.id })
                          }
                        >
                          <div className="font-medium text-gray-900">
                            {p.first_name} {p.last_name}
                          </div>
                          <div className="text-sm text-gray-500">
                            CIN: {p.cin || "N/A"} | Phone:{" "}
                            {p.phone_number || "N/A"}
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : searchQuery.length > 2 ? (
                    <p className="text-gray-500 text-sm mt-2">
                      No patients found.
                    </p>
                  ) : null}
                </div>
              )}
            </div>
          )}

          {/* STEP 2: Select Doctor */}
          {step === 2 && (
            <div>
              <h2 className="text-xl font-medium text-gray-900 mb-6">
                Select Doctor
              </h2>

              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Filter by Specialization
                </label>
                <select
                  className="block w-full md:w-1/2 rounded-md border-gray-300 shadow-sm focus:border-teal-500 focus:ring-teal-500"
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

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-80 overflow-y-auto p-1">
                {filteredDoctors.map((doctor) => (
                  <div
                    key={doctor.id}
                    onClick={() =>
                      setFormData({ ...formData, doctorId: doctor.id })
                    }
                    className={`p-4 rounded-lg border cursor-pointer ${
                      formData.doctorId === doctor.id
                        ? "bg-teal-50 border-teal-500 shadow-sm"
                        : "bg-white border-gray-200 hover:border-teal-300"
                    }`}
                  >
                    <div className="font-medium text-gray-900 flex items-center">
                      <UserIcon className="w-5 h-5 mr-2 text-gray-400" />{" "}
                      {doctor.display_name}
                    </div>
                    <div className="text-sm text-gray-500 ml-7">
                      {doctor.specialization}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STEP 3: Select Date and Time */}
          {step === 3 && (
            <div>
              <h2 className="text-xl font-medium text-gray-900 mb-6">
                Select Date and Time
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-sm font-medium text-gray-700 mb-2">
                    Available Dates (Next 30 Days)
                  </h3>
                  <div className="grid grid-cols-4 gap-2 max-h-80 overflow-y-auto p-1">
                    {calendar
                      .filter((d) => {
                        const isPast =
                          new Date(d.date) <
                          new Date(new Date().setHours(0, 0, 0, 0));
                        return !isPast;
                      })
                      .map((day) => (
                        <button
                          key={day.date}
                          disabled={!day.available}
                          onClick={() => {
                            setFormData({
                              ...formData,
                              appointmentDate: day.date,
                              appointmentTime: "",
                            });
                          }}
                          className={`p-2 border rounded text-center text-sm ${
                            formData.appointmentDate === day.date
                              ? "bg-teal-600 text-white border-teal-600"
                              : day.available
                                ? "bg-white hover:bg-gray-50 text-gray-900"
                                : "bg-gray-100 text-gray-400 cursor-not-allowed opacity-50"
                          }`}
                        >
                          <div className="font-bold">
                            {new Date(day.date).getDate()}
                          </div>
                          <div className="text-xs">
                            {new Date(day.date).toLocaleString("default", {
                              month: "short",
                            })}
                          </div>
                        </button>
                      ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-medium text-gray-700 mb-2">
                    Time Slot
                  </h3>
                  {!formData.appointmentDate ? (
                    <div className="text-sm text-gray-500 p-4 border rounded bg-gray-50 text-center">
                      Select a date first
                    </div>
                  ) : availableSlots.length === 0 ? (
                    <div className="text-sm text-red-500 p-4 border rounded bg-red-50 text-center">
                      No slots available for this date.
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      {availableSlots.map((slot) => (
                        <button
                          key={slot.time}
                          disabled={!slot.available}
                          onClick={() =>
                            setFormData({
                              ...formData,
                              appointmentTime: slot.time,
                            })
                          }
                          className={`p-2 border rounded text-center text-sm flex items-center justify-center ${
                            formData.appointmentTime === slot.time
                              ? "bg-teal-600 text-white border-teal-600"
                              : slot.available
                                ? "bg-white hover:bg-gray-50 text-gray-900"
                                : "bg-gray-100 text-gray-400 cursor-not-allowed opacity-60"
                          }`}
                        >
                          <ClockIcon className="w-4 h-4 mr-1 opacity-70" />
                          {slot.time}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: Details & Confirm */}
          {step === 4 && (
            <div>
              <h2 className="text-xl font-medium text-gray-900 mb-6">
                Confirm Details
              </h2>

              <div className="bg-gray-50 p-4 rounded-md mb-6 space-y-3 border border-gray-200">
                <div className="flex">
                  <span className="w-32 text-gray-500 font-medium">Date:</span>{" "}
                  <span>{formData.appointmentDate}</span>
                </div>
                <div className="flex">
                  <span className="w-32 text-gray-500 font-medium">Time:</span>{" "}
                  <span>{formData.appointmentTime}</span>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="reason"
                    className="block text-sm font-medium text-gray-700"
                  >
                    Reason for visit *
                  </label>
                  <textarea
                    id="reason"
                    rows={3}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-teal-500 focus:ring-teal-500 sm:text-sm"
                    placeholder="Briefly describe the medical issue or reason for visit"
                    value={formData.reason}
                    onChange={(e) =>
                      setFormData({ ...formData, reason: e.target.value })
                    }
                  />
                </div>

                <div>
                  <label
                    htmlFor="notes"
                    className="block text-sm font-medium text-gray-700"
                  >
                    Additional Notes (Optional)
                  </label>
                  <textarea
                    id="notes"
                    rows={2}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-teal-500 focus:ring-teal-500 sm:text-sm"
                    value={formData.notes}
                    onChange={(e) =>
                      setFormData({ ...formData, notes: e.target.value })
                    }
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: Success */}
          {step === 5 && (
            <div className="text-center py-10">
              <CheckCircleIcon className="w-16 h-16 text-green-500 mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-gray-900 mb-2">
                Appointment Confirmed!
              </h2>
              <p className="text-gray-600 mb-8">
                Your appointment has been successfully scheduled.
              </p>
              <div className="flex justify-center gap-4">
                <button
                  type="button"
                  onClick={() => router.push("/appointments")}
                  className="inline-flex items-center px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
                >
                  View Appointments
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStep(1);
                    setFormData({
                      ...formData,
                      appointmentDate: "",
                      appointmentTime: "",
                      reason: "",
                      notes: "",
                    });
                  }}
                  className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-teal-600 hover:bg-teal-700"
                >
                  Book Another
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Navigation Buttons */}
        {step < 5 && (
          <div className="flex justify-between">
            <button
              onClick={handleBack}
              disabled={step === 1 || isLoading}
              className={`px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md ${
                step === 1
                  ? "text-gray-400 bg-gray-100 cursor-not-allowed"
                  : "text-gray-700 bg-white hover:bg-gray-50"
              }`}
            >
              Back
            </button>

            {step < 4 ? (
              <button
                onClick={handleNext}
                disabled={isLoading}
                className="px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-teal-600 hover:bg-teal-700 focus:outline-none"
              >
                Next Step
              </button>
            ) : (
              <button
                onClick={handleBook}
                disabled={isLoading || !formData.reason}
                className="px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-teal-600 hover:bg-teal-700 focus:outline-none disabled:opacity-50"
              >
                {isLoading ? "Booking..." : "Confirm Booking"}
              </button>
            )}
          </div>
        )}
      </div>
    </Layout>
  );
}

export default withProtectedRoute(BookAppointmentPage, [
  "admin",
  "staff",
  "patient",
  "doctor",
]);
