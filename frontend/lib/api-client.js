/**
 * API Client Library - Gestion centralisée des appels API
 * Injection automatique du token JWT, gestion des erreurs, retry logic
 */

class APIClient {
  constructor(baseURL = process.env.NEXT_PUBLIC_API_BASE_URL || "/api") {
    this.baseURL = baseURL.replace(/\/$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
    };
  }

  /**
   * Récupérer le token JWT
   */
  getToken() {
    return (
      localStorage.getItem("accessToken") || localStorage.getItem("token")
    );
  }

  /**
   * Ajouter le token aux headers
   */
  getAuthHeaders() {
    const token = this.getToken();
    return token
      ? { ...this.defaultHeaders, Authorization: `Bearer ${token}` }
      : this.defaultHeaders;
  }

  /**
   * Effectuer une requête avec retry automatique
   */
  async request(endpoint, options = {}, retries = 3) {
    const url = `${this.baseURL}${endpoint}`;
    const config = {
      ...options,
      headers: {
        ...this.getAuthHeaders(),
        ...options.headers,
      },
    };

    try {
      const response = await fetch(url, config);

      // Si non authentifié, rediriger vers login
      if (response.status === 401) {
        localStorage.clear();
        window.location.href = "/auth/login";
        throw new Error("Session expired");
      }

      // Si erreur serveur et retries restants
      if (response.status >= 500 && retries > 0) {
        console.warn(`Retry ${4 - retries} for ${endpoint}`);
        await new Promise((resolve) => setTimeout(resolve, 1000));
        return this.request(endpoint, options, retries - 1);
      }

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || `HTTP ${response.status}`);
      }

      // Vérifier si la réponse est JSON
      const contentType = response.headers.get("content-type");
      if (contentType?.includes("application/json")) {
        return await response.json();
      }

      return response;
    } catch (error) {
      console.error(`API Error [${endpoint}]:`, error);
      throw error;
    }
  }

  // ===== AUTH =====
  async login(email, password) {
    return this.request("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username: email, password, hospital: "HCK" }),
    });
  }

  async signup(userData) {
    return this.request("/auth/signup", {
      method: "POST",
      body: JSON.stringify(userData),
    });
  }

  async getMe() {
    return this.request("/auth/me");
  }

  async logout() {
    localStorage.clear();
    sessionStorage.clear();
  }

  // ===== FHIR RESOURCES =====
  async createPatient(patientData) {
    return this.request("/fhir/Patient", {
      method: "POST",
      body: JSON.stringify(patientData),
    });
  }

  async getPatient(patientId) {
    return this.request(`/fhir/Patient/${patientId}`);
  }

  async searchPatients(params) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/fhir/Patient?${query}`);
  }

  // ===== DMP =====
  async getDMP(patientId) {
    return this.request(`/dmp/${patientId}`);
  }

  async addAllergy(patientId, allergy) {
    return this.request(`/dmp/${patientId}/allergies`, {
      method: "POST",
      body: JSON.stringify(allergy),
    });
  }

  async addMedication(patientId, medication) {
    return this.request(`/dmp/${patientId}/medications`, {
      method: "POST",
      body: JSON.stringify(medication),
    });
  }

  async addConsultation(patientId, consultation) {
    return this.request(`/dmp/${patientId}/consultations`, {
      method: "POST",
      body: JSON.stringify(consultation),
    });
  }

  async grantDMPAccess(patientId, practitionerId, specialties) {
    return this.request(`/dmp/${patientId}/grant-access`, {
      method: "POST",
      body: JSON.stringify({ practitionerId, specialties }),
    });
  }

  // ===== APPOINTMENTS =====
  async getAppointments(filters) {
    const query = new URLSearchParams(filters).toString();
    return this.request(`/appointments?${query}`);
  }

  async createAppointment(appointmentData) {
    return this.request("/appointments", {
      method: "POST",
      body: JSON.stringify(appointmentData),
    });
  }

  async cancelAppointment(appointmentId) {
    return this.request(`/appointments/${appointmentId}`, {
      method: "DELETE",
    });
  }

  // ===== CONSULTATIONS =====
  async getConsultations(filters) {
    const query = new URLSearchParams(filters).toString();
    return this.request(`/consultations?${query}`);
  }

  async recordConsultation(consultationData) {
    return this.request("/consultations", {
      method: "POST",
      body: JSON.stringify(consultationData),
    });
  }

  // ===== PRESCRIPTIONS =====
  async getPrescriptions(filters) {
    const query = new URLSearchParams(filters).toString();
    return this.request(`/prescriptions?${query}`);
  }

  async createPrescription(prescriptionData) {
    return this.request("/prescriptions", {
      method: "POST",
      body: JSON.stringify(prescriptionData),
    });
  }

  async dispensePrescription(prescriptionId) {
    return this.request(`/prescriptions/${prescriptionId}/dispense`, {
      method: "POST",
    });
  }

  // ===== CARD =====
  async scanCard(cardData) {
    return this.request("/card/scan", {
      method: "POST",
      body: JSON.stringify(cardData),
    });
  }

  async activateCard(patientId, cardNumber) {
    return this.request("/card/activate", {
      method: "POST",
      body: JSON.stringify({ patientId, cardNumber }),
    });
  }

  // ===== ORGANIZATION =====
  async getOrganization(orgId) {
    return this.request(`/organization/${orgId}`);
  }

  async createOrganization(orgData) {
    return this.request("/organization", {
      method: "POST",
      body: JSON.stringify(orgData),
    });
  }

  // ===== CACHE =====
  setCache(key, value, ttl = 3600) {
    const cache = {
      value,
      timestamp: Date.now(),
      ttl: ttl * 1000,
    };
    localStorage.setItem(`cache_${key}`, JSON.stringify(cache));
  }

  getCache(key) {
    const cached = localStorage.getItem(`cache_${key}`);
    if (!cached) return null;

    const { value, timestamp, ttl } = JSON.parse(cached);
    if (Date.now() - timestamp > ttl) {
      localStorage.removeItem(`cache_${key}`);
      return null;
    }

    return value;
  }

  clearCache() {
    Object.keys(localStorage).forEach((key) => {
      if (key.startsWith("cache_")) {
        localStorage.removeItem(key);
      }
    });
  }
}

// Export singleton instance
const api = new APIClient();

// Fonction utilitaire pour les appels simples
async function apiCall(endpoint, options = {}) {
  return api.request(endpoint, options);
}

if (typeof window !== "undefined") {
  window.apiClient = api;
  window.apiCall = apiCall;
}

export default api;
export { APIClient, apiCall };
