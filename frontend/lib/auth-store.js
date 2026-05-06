import create from "zustand";

const loadUser = () => {
  if (typeof window === "undefined") return null;

  const rawUser = localStorage.getItem("user");
  if (!rawUser) return null;

  try {
    return JSON.parse(rawUser);
  } catch {
    return null;
  }
};

const loadToken = () => {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("accessToken");
};

const useAuthStore = create((set) => ({
  user: loadUser(),
  token: loadToken(),
  isAuthenticated: !!loadToken(),

  setUser: (user) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("user", JSON.stringify(user));
    }

    set({ user, isAuthenticated: !!user && !!loadToken() });
  },
  setToken: (token) => {
    if (typeof window !== "undefined") {
      if (token) {
        localStorage.setItem("accessToken", token);
      } else {
        localStorage.removeItem("accessToken");
      }
    }

    set({ token, isAuthenticated: !!token });
  },
  setAuthenticated: (isAuthenticated) => set({ isAuthenticated }),

  logout: () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("accessToken");
      localStorage.removeItem("refreshToken");
      localStorage.removeItem("sessionId");
      localStorage.removeItem("user");
    }

    set({ user: null, token: null, isAuthenticated: false });
  },
}));

export { useAuthStore };
export default useAuthStore;
