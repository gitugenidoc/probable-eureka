import React, { useState, useEffect } from "react";
import Head from "next/head";
import Link from "next/link";
import { format } from "date-fns";
import { 
  ClipboardDocumentListIcon, 
  PlusIcon,
  CheckCircleIcon,
  ClockIcon,
  MagnifyingGlassIcon
} from "@heroicons/react/24/outline";

import Layout from "../../components/layout/Layout";
import withProtectedRoute from "../../lib/protected-route";
import useAuthStore from "../../lib/auth-store";
import apiClient from "../../lib/api-client";

function ConsultationsDashboard() {
  const { user } = useAuthStore();
  const [encounters, setEncounters] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  const isDoctor = user?.role === "doctor";

  useEffect(() => {
    const fetchEncounters = async () => {
      try {
        // If doctor, fetch doctor's encounters. Otherwise, wait (maybe add patient view later, but here we assume staff/doctor view)
        if (isDoctor) {
          const res = await apiClient.get('/api/consultations/doctor');
          setEncounters(res.data.encounters || []);
        }
      } catch (err) {
        console.error("Failed to load encounters:", err);
      } finally {
        setIsLoading(false);
      }
    };
    
    if (user) fetchEncounters();
  }, [user]);

  const filtered = encounters.filter(e => {
    if (!searchTerm) return true;
    const name = `${e.patient?.first_name} ${e.patient?.last_name}`.toLowerCase();
    return name.includes(searchTerm.toLowerCase());
  });

  return (
    <Layout>
      <Head>
        <title>Consultations | GenidoChaYat</title>
      </Head>

      <div className="sm:flex sm:items-center sm:justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Consultations</h1>
          <p className="mt-2 text-sm text-gray-700">
            Manage patient encounters, clinical notes, and prescriptions.
          </p>
        </div>
        {isDoctor && (
          <div className="mt-4 sm:mt-0">
            <Link
              href="/consultations/start"
              className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 focus:outline-none"
            >
              <PlusIcon className="-ml-1 mr-2 h-5 w-5" />
              New Consultation
            </Link>
          </div>
        )}
      </div>

      <div className="mb-6 mb-4 flex">
         <div className="relative flex-grow max-w-md shadow-sm">
           <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
             <MagnifyingGlassIcon className="h-5 w-5 text-gray-400" />
           </div>
           <input
             type="text"
             className="focus:ring-teal-500 focus:border-teal-500 block w-full pl-10 sm:text-sm border-gray-300 rounded-md"
             placeholder="Search by patient name..."
             value={searchTerm}
             onChange={(e) => setSearchTerm(e.target.value)}
           />
         </div>
      </div>

      <div className="bg-white shadow overflow-hidden sm:rounded-md border border-gray-200">
        {isLoading ? (
          <div className="p-8 text-center text-gray-500">Loading consultations...</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-gray-500 flex flex-col items-center">
            <ClipboardDocumentListIcon className="h-12 w-12 text-gray-300 mb-3" />
            <p>No consultations found.</p>
          </div>
        ) : (
          <ul className="divide-y divide-gray-200">
            {filtered.map((encounter) => (
              <li key={encounter.id}>
                <Link href={`/consultations/${encounter.id}`} className="block hover:bg-gray-50">
                  <div className="px-4 py-4 sm:px-6">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-teal-600 truncate">
                        {encounter.patient?.first_name} {encounter.patient?.last_name}
                      </p>
                      <div className="ml-2 flex-shrink-0 flex">
                        <p className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                          encounter.status === 'completed' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
                        }`}>
                          {encounter.status === 'completed' ? (
                            <><CheckCircleIcon className="mr-1 h-4 w-4" /> Completed</>
                          ) : (
                            <><ClockIcon className="mr-1 h-4 w-4" /> In Progress</>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2 sm:flex sm:justify-between">
                      <div className="sm:flex">
                        <p className="flex items-center text-sm text-gray-500 capitalize">
                          {encounter.encounter_type || 'Outpatient'}
                        </p>
                        {encounter.reason_for_visit && (
                          <p className="mt-2 flex items-center text-sm text-gray-500 sm:mt-0 sm:ml-6">
                            Reason: {encounter.reason_for_visit}
                          </p>
                        )}
                      </div>
                      <div className="mt-2 flex items-center text-sm text-gray-500 sm:mt-0">
                        <p>
                          {format(new Date(encounter.start_time), "MMM d, yyyy h:mm a")}
                        </p>
                      </div>
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Layout>
  );
}

export default withProtectedRoute(ConsultationsDashboard, ["admin", "doctor", "staff", "nurse"]);