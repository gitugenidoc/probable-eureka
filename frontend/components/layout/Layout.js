import React from "react";
import Head from "next/head";
import Link from "next/link";

export default function Layout({ children, title = "GenidoChaYat" }) {
  return (
    <>
      <Head>
        <title>{title}</title>
      </Head>
      <div className="min-h-screen bg-gray-50 text-gray-900">
        <header className="border-b border-gray-200 bg-white/90 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
            <Link href="/" className="text-lg font-semibold text-teal-700">
              GenidoChaYat
            </Link>
            <nav className="flex items-center gap-4 text-sm text-gray-600">
              <Link href="/dashboard-patient.html">Dashboard</Link>
              <Link href="/appointments">Appointments</Link>
              <Link href="/consultations">Consultations</Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </>
  );
}
