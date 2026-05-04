import create from "zustand";

const useAuthStore = create((set) => ({
  user: null,
  token: null,
  isAuthenticated: false,

  setUser: (user) => set({ user }),
  setToken: (token) => set({ token }),
  setAuthenticated: (isAuthenticated) => set({ isAuthenticated }),

  logout: () => set({ user: null, token: null, isAuthenticated: false }),
}));

export { useAuthStore };
export default useAuthStore;
