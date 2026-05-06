/**
 * Auth Service - Gestion de l'authentification et du stockage local
 * JWT tokens, user data, permissions caching
 */

class AuthService {
  constructor() {
    this.token = localStorage.getItem("token");
    this.user = this.parseUser();
    this.tokenExpiry = this.getTokenExpiry();
  }

  /**
   * Parse JWT token pour extraire les informations
   */
  parseUser() {
    const token = localStorage.getItem("token");
    if (!token) return null;

    try {
      const parts = token.split(".");
      const payload = JSON.parse(atob(parts[1]));
      return {
        userId: payload.userId,
        email: payload.email,
        roles: payload.roles || [],
        userType: payload.userType,
      };
    } catch (error) {
      return null;
    }
  }

  /**
   * Récupérer l'expiration du token
   */
  getTokenExpiry() {
    const token = localStorage.getItem("token");
    if (!token) return null;

    try {
      const parts = token.split(".");
      const payload = JSON.parse(atob(parts[1]));
      return payload.exp * 1000; // Convertir en millisecondes
    } catch {
      return null;
    }
  }

  /**
   * Vérifier si le token est expiré
   */
  isTokenExpired() {
    if (!this.tokenExpiry) return true;
    return Date.now() > this.tokenExpiry;
  }

  /**
   * Vérifier si l'utilisateur est authentifié
   */
  isAuthenticated() {
    return !!this.token && !this.isTokenExpired();
  }

  /**
   * Enregistrer le token et les données utilisateur
   */
  setToken(token, user) {
    this.token = token;
    this.user = user;
    localStorage.setItem("token", token);
    localStorage.setItem("userId", user.userId);
    localStorage.setItem("userType", user.userType);
  }

  /**
   * Vérifier si l'utilisateur a une permission
   */
  hasPermission(permission) {
    if (!this.user) return false;
    return (
      this.user.roles?.includes(permission) || this.user.roles?.includes("*")
    );
  }

  /**
   * Vérifier si l'utilisateur est d'un type spécifique
   */
  isUserType(type) {
    return this.user?.userType === type;
  }

  /**
   * Récupérer le token
   */
  getToken() {
    if (this.isTokenExpired()) {
      this.logout();
      return null;
    }
    return this.token;
  }

  /**
   * Récupérer les infos utilisateur
   */
  getUser() {
    return this.user;
  }

  /**
   * Déconnexion
   */
  logout() {
    this.token = null;
    this.user = null;
    localStorage.clear();
    sessionStorage.clear();
  }

  /**
   * Redirection en fonction du type d'utilisateur
   */
  redirectToDashboard() {
    const type = this.user?.userType;
    switch (type) {
      case "patient":
        window.location.href = "/dashboard-patient.html";
        break;
      case "doctor":
        window.location.href = "/dashboard-doctor.html";
        break;
      case "admin":
        window.location.href = "/dashboard-admin.html";
        break;
      default:
        window.location.href = "/";
    }
  }

  /**
   * Protéger une route (redirect si pas authentifié)
   */
  protectRoute(requiredUserType = null) {
    if (!this.isAuthenticated()) {
      window.location.href = "/auth.html?redirect=" + window.location.pathname;
      return false;
    }

    if (requiredUserType && !this.isUserType(requiredUserType)) {
      window.location.href = "/";
      return false;
    }

    return true;
  }

  /**
   * Afficher alertes si l'authentification est valide
   */
  onAuthStateChanged(callback) {
    const checkAuth = () => {
      if (this.isAuthenticated()) {
        callback(this.user);
      } else {
        callback(null);
      }
    };

    checkAuth();

    // Vérifier à intervalle régulier
    const interval = setInterval(checkAuth, 60000); // Chaque minute
    return () => clearInterval(interval);
  }
}

// Export singleton instance
const authService = new AuthService();

// Fonction utilitaire pour redirection d'authentification
function requireAuth(userType = null) {
  return authService.protectRoute(userType);
}

function getCurrentUser() {
  return authService.getUser();
}

function hasPermission(permission) {
  return authService.hasPermission(permission);
}
