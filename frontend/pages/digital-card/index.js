import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import Head from "next/head";
import apiClient from "@/lib/api-client";
import ProtectedRoute from "@/lib/protected-route";

export default function DigitalCard() {
  const router = useRouter();
  const { patientId } = router.query;
  const [card, setCard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showQRCode, setShowQRCode] = useState(false);
  const [showNFCData, setShowNFCData] = useState(false);

  useEffect(() => {
    if (patientId) {
      fetchPatientCard();
    }
  }, [patientId]);

  const fetchPatientCard = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get(
        `/digital-cards/patient/${patientId}`,
      );
      setCard(response.data.card);
      setError(null);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load digital card");
      console.error("Error fetching card:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCard = async () => {
    try {
      const response = await apiClient.post("/digital-cards", {
        patientId,
        cardType: "standard",
      });
      setCard(response.data.card);
      setError(null);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to create digital card");
    }
  };

  const handleRevokeCard = async () => {
    if (
      !confirm(
        "Are you sure you want to revoke this digital card? You can request a replacement.",
      )
    ) {
      return;
    }

    try {
      await apiClient.post(`/digital-cards/${card.cardId}/revoke`, {
        reason: "Revoked by patient",
      });
      setCard(null);
      setError(null);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to revoke card");
    }
  };

  const handleExportPDF = async () => {
    try {
      const response = await apiClient.get(
        `/digital-cards/${card.cardId}/export`,
      );
      // In a real app, you would generate and download PDF here
      console.log("Export data:", response.data);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to export card");
    }
  };

  if (loading) {
    return (
      <ProtectedRoute>
        <div className="flex-center min-h-screen bg-neutral-50">
          <div className="text-center">
            <div className="spinner mx-auto mb-4"></div>
            <p className="text-neutral-600">Loading your digital card...</p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <Head>
        <title>Digital Health Card - GenidoChaYat</title>
        <meta name="description" content="Your digital health card" />
      </Head>

      <div className="min-h-screen bg-gradient-soft py-8">
        <div className="container-custom">
          <div className="max-w-2xl mx-auto">
            <h1 className="text-3xl font-bold mb-8 text-neutral-900">
              Digital Health Card
            </h1>

            {error && (
              <div className="alert alert-error mb-6">
                <div>
                  <p className="font-semibold">Error</p>
                  <p className="text-sm mt-1">{error}</p>
                </div>
              </div>
            )}

            {!card ? (
              <div className="card text-center py-12">
                <p className="text-neutral-600 mb-6">
                  You don't have an active digital health card yet. Create one
                  now to enable quick access to your medical information.
                </p>
                <button onClick={handleCreateCard} className="btn-primary">
                  Create Digital Card
                </button>
              </div>
            ) : (
              <>
                {/* Card Display */}
                <div className="card mb-8 shadow-lg">
                  <div className="grid md:grid-cols-3 gap-8">
                    {/* Left: QR Code */}
                    <div className="flex-center">
                      {showQRCode ? (
                        <div className="text-center">
                          <img
                            src={card.qrCode}
                            alt="QR Code"
                            className="w-full max-w-xs"
                          />
                          <p className="text-xs text-neutral-500 mt-2">
                            Scan with smartphone
                          </p>
                        </div>
                      ) : (
                        <button
                          onClick={() => setShowQRCode(!showQRCode)}
                          className="btn-secondary"
                        >
                          Show QR Code
                        </button>
                      )}
                    </div>

                    {/* Center: Card Info */}
                    <div className="space-y-4">
                      <div>
                        <p className="text-xs font-semibold text-neutral-500 uppercase">
                          Patient ID
                        </p>
                        <p className="text-lg font-bold text-primary-600">
                          {card.cardId}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-neutral-500 uppercase">
                          Card Type
                        </p>
                        <div className="badge badge-primary capitalize">
                          {card.cardType}
                        </div>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-neutral-500 uppercase">
                          Issued
                        </p>
                        <p className="text-sm text-neutral-700">
                          {new Date(card.issuedAt).toLocaleDateString()}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-neutral-500 uppercase">
                          Expires
                        </p>
                        <p className="text-sm text-neutral-700">
                          {new Date(card.expiresAt).toLocaleDateString()}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-neutral-500 uppercase">
                          Status
                        </p>
                        <div className="badge badge-success">Active</div>
                      </div>
                    </div>

                    {/* Right: Medical Info & Actions */}
                    <div className="space-y-4">
                      <div>
                        <p className="text-xs font-semibold text-neutral-500 uppercase">
                          Blood Type
                        </p>
                        <p className="text-2xl font-bold text-error">
                          {card.nfcData?.bloodType || "N/A"}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-neutral-500 uppercase">
                          Emergency Contact
                        </p>
                        <p className="text-sm text-neutral-700">
                          {card.nfcData?.phone}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-neutral-500 uppercase">
                          Insurance
                        </p>
                        <p className="text-sm text-neutral-700">
                          {card.nfcData?.insuranceProvider || "N/A"}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* NFC Data Section */}
                <div className="card mb-8">
                  <h2 className="text-xl font-bold mb-4">NFC Data</h2>
                  <button
                    onClick={() => setShowNFCData(!showNFCData)}
                    className="btn-secondary btn-sm mb-4"
                  >
                    {showNFCData ? "Hide" : "Show"} NFC Information
                  </button>

                  {showNFCData && (
                    <div className="bg-neutral-50 rounded-lg p-4 overflow-x-auto">
                      <pre className="text-xs text-neutral-700">
                        {JSON.stringify(card.nfcData, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="grid md:grid-cols-2 gap-4">
                  <button onClick={handleExportPDF} className="btn-secondary">
                    📥 Export as PDF
                  </button>
                  <button onClick={handleRevokeCard} className="btn-danger">
                    🗑️ Revoke Card
                  </button>
                </div>

                {/* Card History */}
                <div className="card mt-8">
                  <h2 className="text-xl font-bold mb-4">Card History</h2>
                  <p className="text-neutral-600">
                    View your previous cards and replacements in the history
                    section.
                  </p>
                </div>
              </>
            )}

            {/* Info Section */}
            <div className="grid md:grid-cols-2 gap-6 mt-8">
              <div className="card">
                <h3 className="font-bold text-lg mb-3">🔒 Security</h3>
                <ul className="text-sm space-y-2 text-neutral-600">
                  <li>✓ QR codes are encrypted</li>
                  <li>✓ NFC data requires authentication</li>
                  <li>✓ Cards expire after 5 years</li>
                  <li>✓ All scans are logged</li>
                </ul>
              </div>

              <div className="card">
                <h3 className="font-bold text-lg mb-3">📱 How to Use</h3>
                <ul className="text-sm space-y-2 text-neutral-600">
                  <li>1. Share QR code with healthcare staff</li>
                  <li>2. Use NFC enabled smartphones</li>
                  <li>3. Access from any hospital terminal</li>
                  <li>4. No WiFi or internet needed</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}
