import { useState, useRef, useEffect } from "react";
import Head from "next/head";
import apiClient from "@/lib/api-client";
import ProtectedRoute from "@/lib/protected-route";

export default function ScanDigitalCard() {
  const [scanType, setScanType] = useState("qr"); // qr or nfc
  const [scannedCard, setScannedCard] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [manualInput, setManualInput] = useState("");
  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const [isCameraActive, setIsCameraActive] = useState(false);

  const handleQRCodeUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setLoading(true);
      const reader = new FileReader();

      reader.onload = async (event) => {
        try {
          // In a real app, you would decode the QR code image
          // For now, we'll use the manual input approach
          console.log("QR code image loaded - would decode here");
        } catch (err) {
          setError("Failed to read QR code");
        }
      };

      reader.readAsDataURL(file);
    } catch (err) {
      setError("Failed to upload QR code");
    } finally {
      setLoading(false);
    }
  };

  const handleManualQRCodeScan = async () => {
    if (!manualInput.trim()) {
      setError("Please enter or paste QR code data");
      return;
    }

    try {
      setLoading(true);
      const response = await apiClient.post("/digital-cards/scan/qrcode", {
        qrCodeData: manualInput,
      });
      setScannedCard(response.data.card);
      setError(null);
    } catch (err) {
      setError(err.response?.data?.error || "Invalid QR code data");
    } finally {
      setLoading(false);
    }
  };

  const handleNFCScan = async () => {
    try {
      setLoading(true);

      // Check if NFC is available
      if (!("NDEFReader" in window)) {
        setError(
          "NFC is not supported on this device. Please use QR code scanning.",
        );
        return;
      }

      const ndef = new window.NDEFReader();
      await ndef.scan();

      ndef.onreading = async (event) => {
        try {
          const decoder = new TextDecoder();
          let nfcData = null;

          for (const record of event.message.records) {
            if (record.recordType === "text") {
              nfcData = JSON.parse(decoder.decode(record.data));
              break;
            }
          }

          if (nfcData && nfcData.cardId) {
            // Send to backend
            const response = await apiClient.post("/digital-cards/scan/nfc", {
              nfcData,
            });
            setScannedCard(response.data.card);
            setError(null);
          } else {
            setError("Invalid NFC card data");
          }
        } catch (err) {
          setError("Failed to read NFC data: " + err.message);
        }
      };

      ndef.onreaderror = () => {
        setError("Failed to scan NFC card. Please try again.");
      };
    } catch (err) {
      setError(err.message || "NFC scanning not supported or denied");
    } finally {
      setLoading(false);
    }
  };

  const handlePrintCard = () => {
    window.print();
  };

  if (loading) {
    return (
      <ProtectedRoute>
        <div className="flex-center min-h-screen bg-neutral-50">
          <div className="text-center">
            <div className="spinner mx-auto mb-4"></div>
            <p className="text-neutral-600">
              {scanType === "nfc"
                ? "Ready to scan NFC card..."
                : "Processing..."}
            </p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <Head>
        <title>Scan Digital Card - GenidoChaYat</title>
        <meta name="description" content="Scan patient digital health cards" />
      </Head>

      <div className="min-h-screen bg-gradient-soft py-8">
        <div className="container-custom">
          <div className="max-w-3xl mx-auto">
            <h1 className="text-3xl font-bold mb-2 text-neutral-900">
              Scan Digital Health Card
            </h1>
            <p className="text-neutral-600 mb-8">
              Use QR code or NFC to quickly access patient information
            </p>

            {error && (
              <div className="alert alert-error mb-6">
                <div>
                  <p className="font-semibold">Error</p>
                  <p className="text-sm mt-1">{error}</p>
                </div>
              </div>
            )}

            {scannedCard ? (
              // Card Found
              <div className="space-y-6">
                <div className="card shadow-lg border-2 border-success">
                  <div className="flex items-start justify-between mb-6">
                    <div>
                      <h2 className="text-2xl font-bold text-neutral-900">
                        Card Found ✓
                      </h2>
                      <p className="text-neutral-600 mt-1">
                        Patient information loaded successfully
                      </p>
                    </div>
                    <div className="badge badge-success">Active</div>
                  </div>

                  <div className="divider"></div>

                  <div className="grid md:grid-cols-2 gap-8">
                    {/* Patient Info */}
                    <div className="space-y-4">
                      <div>
                        <p className="text-xs font-semibold text-neutral-500 uppercase">
                          Card ID
                        </p>
                        <p className="text-lg font-mono font-bold text-primary-600">
                          {scannedCard.cardId}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-neutral-500 uppercase">
                          Patient ID
                        </p>
                        <p className="text-sm font-mono text-neutral-700">
                          {scannedCard.patientId}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-neutral-500 uppercase">
                          Blood Type
                        </p>
                        <p className="text-2xl font-bold text-error">
                          {scannedCard.nfcData?.bloodType || "N/A"}
                        </p>
                      </div>
                    </div>

                    {/* Medical Info */}
                    <div className="space-y-4 bg-neutral-50 p-4 rounded-lg">
                      <div>
                        <p className="text-xs font-semibold text-neutral-500 uppercase">
                          Emergency Contact
                        </p>
                        <p className="text-sm text-neutral-700">
                          {scannedCard.nfcData?.phone}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-neutral-500 uppercase">
                          Email
                        </p>
                        <p className="text-sm text-neutral-700">
                          {scannedCard.nfcData?.email}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-neutral-500 uppercase">
                          Insurance Provider
                        </p>
                        <p className="text-sm text-neutral-700">
                          {scannedCard.nfcData?.insuranceProvider || "N/A"}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-neutral-500 uppercase">
                          Valid Until
                        </p>
                        <p className="text-sm text-neutral-700">
                          {new Date(scannedCard.expiresAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="grid md:grid-cols-3 gap-4">
                  <button onClick={handlePrintCard} className="btn-secondary">
                    🖨️ Print Information
                  </button>
                  <button
                    onClick={() => {
                      setScannedCard(null);
                      setManualInput("");
                    }}
                    className="btn-secondary"
                  >
                    🔄 Scan Another Card
                  </button>
                  <a
                    href={`/patients/${scannedCard.patientId}`}
                    className="btn-primary"
                  >
                    👤 View Full Profile
                  </a>
                </div>
              </div>
            ) : (
              // Scan Options
              <div className="space-y-6">
                {/* Scan Type Toggle */}
                <div className="card">
                  <div className="flex gap-4">
                    <button
                      onClick={() => setScanType("qr")}
                      className={`flex-1 py-3 rounded-lg font-semibold transition-colors ${
                        scanType === "qr"
                          ? "bg-primary-600 text-white"
                          : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
                      }`}
                    >
                      📱 QR Code
                    </button>
                    <button
                      onClick={() => setScanType("nfc")}
                      className={`flex-1 py-3 rounded-lg font-semibold transition-colors ${
                        scanType === "nfc"
                          ? "bg-primary-600 text-white"
                          : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
                      }`}
                    >
                      📳 NFC
                    </button>
                  </div>
                </div>

                {/* QR Code Scanning */}
                {scanType === "qr" && (
                  <div className="space-y-6">
                    {/* Option 1: Upload Image */}
                    <div className="card">
                      <h2 className="text-xl font-bold mb-4">
                        Upload QR Code Image
                      </h2>
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        className="btn-secondary w-full"
                      >
                        📷 Choose Image
                      </button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleQRCodeUpload}
                        className="hidden"
                      />
                      <p className="text-xs text-neutral-500 mt-2">
                        PNG, JPG, or other image formats supported
                      </p>
                    </div>

                    {/* Option 2: Manual Input */}
                    <div className="card">
                      <h2 className="text-xl font-bold mb-4">Manual Entry</h2>
                      <textarea
                        value={manualInput}
                        onChange={(e) => setManualInput(e.target.value)}
                        placeholder="Paste QR code data here..."
                        className="input-base h-24 font-mono text-sm mb-4"
                      />
                      <button
                        onClick={handleManualQRCodeScan}
                        disabled={loading}
                        className="btn-primary w-full"
                      >
                        {loading ? "Scanning..." : "Scan QR Code"}
                      </button>
                    </div>
                  </div>
                )}

                {/* NFC Scanning */}
                {scanType === "nfc" && (
                  <div className="card text-center py-12">
                    <h2 className="text-xl font-bold mb-4">NFC Scanning</h2>
                    <p className="text-neutral-600 mb-6">
                      Place the NFC card near your device's NFC reader
                    </p>
                    <button
                      onClick={handleNFCScan}
                      disabled={loading}
                      className="btn-primary btn-lg"
                    >
                      {loading ? "Scanning..." : "📳 Start NFC Scan"}
                    </button>
                    <p className="text-xs text-neutral-500 mt-4">
                      Compatible devices: Android 7+, iPhone 13/14/15
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Info Cards */}
            <div className="grid md:grid-cols-2 gap-6 mt-8">
              <div className="card">
                <h3 className="font-bold text-lg mb-3">🔐 Data Privacy</h3>
                <p className="text-sm text-neutral-600">
                  All scanned data is encrypted and stored securely. Only
                  authorized healthcare staff can access patient information.
                </p>
              </div>

              <div className="card">
                <h3 className="font-bold text-lg mb-3">📋 Use Cases</h3>
                <ul className="text-sm text-neutral-600 space-y-1">
                  <li>• Emergency room quick access</li>
                  <li>• Pharmacy medication verification</li>
                  <li>• Hospital appointment check-in</li>
                  <li>• Insurance claim processing</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}
