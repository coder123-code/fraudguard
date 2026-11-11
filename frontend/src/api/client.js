import axios from "axios";

export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const TOKEN_KEY = "novabank_token";

export const getToken = () => {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
};
export const setToken = (t) => {
  try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ }
};

const api = axios.create({ baseURL: `${API_URL}/api`, timeout: 60000 });

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401 && !err.config.url.includes("/login")) {
      setToken(null);
      localStorage.removeItem("novabank_session");
      if (!["/", "/login"].includes(window.location.pathname)) window.location.assign("/login");
    }
    return Promise.reject(err);
  }
);

export const errMsg = (e, fallback = "Something went wrong") =>
  e?.response?.data?.error || (e?.code === "ERR_NETWORK" ? "Can't reach the NovaBank server. Is the backend running on port 5000?" : fallback);

export default api;
