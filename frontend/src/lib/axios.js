import axios from "axios";

const DEV_AUTH_STORAGE_KEY = "cloud-desk-dev-auth";

let authTokenGetter = null;

export const setAuthTokenGetter = (getter) => {
  authTokenGetter = typeof getter === "function" ? getter : null;
};

const resolveApiBaseUrl = () => {
  const raw = (import.meta.env.VITE_API_URL || "").trim().replace(/\/+$/, "");
  if (!raw) return "/api";
  return raw.endsWith("/api") ? raw : `${raw}/api`;
};

const axiosInstance = axios.create({
  baseURL: resolveApiBaseUrl(),
  withCredentials: true, // by adding this field browser will send the cookies to server automatically, on every single req
});

axiosInstance.interceptors.request.use(async (config) => {
  if (import.meta.env.VITE_ENABLE_DEV_AUTH === "true" && typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(DEV_AUTH_STORAGE_KEY);
      const session = raw ? JSON.parse(raw) : null;

      if (session) {
        config.headers["x-dev-auth-id"] = session.id;
        config.headers["x-dev-auth-role"] = session.role;
        config.headers["x-dev-auth-name"] = session.name;
        config.headers["x-dev-auth-email"] = session.email;
        if (session.imageUrl) {
          config.headers["x-dev-auth-image"] = session.imageUrl;
        }
      }
    } catch {
      // Ignore malformed local dev auth state and continue with the request.
    }
    return config;
  }

  try {
    const token = authTokenGetter
      ? await authTokenGetter()
      : await window?.Clerk?.session?.getToken?.();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Let the server handle unauthenticated requests if token retrieval fails.
  }

  return config;
});

export default axiosInstance;
