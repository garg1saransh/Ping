const TOKEN_KEY = "ping_token";
const BASE = import.meta.env.VITE_BACKEND_URL || "";

export const getToken = () => localStorage.getItem(TOKEN_KEY) || "";

export const setToken = (token: string) => {
  localStorage.setItem(TOKEN_KEY, token);
  document.cookie = `token=${token}; path=/; SameSite=Lax`;
};

export const clearToken = () => {
  localStorage.removeItem(TOKEN_KEY);
  document.cookie = "token=; path=/; Max-Age=0";
};

export const apiFetch = async (path: string, options: RequestInit = {}) => {
  const token = getToken();
  const headers = new Headers(options.headers || {});
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  if (!headers.has("Content-Type") && options.body && !isFormData) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  return fetch(`${BASE}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });
};
