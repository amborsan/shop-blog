import axios from "axios";

const csrfMethods = new Set(["post", "put", "patch", "delete"]);

let csrfToken: string | null = null;

export function setCsrfToken(token: string | null) {
  csrfToken = token;
}

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "http://localhost:3000/api",
  headers: {
    Accept: "application/json",
  },
  timeout: 10_000,
  withCredentials: true,
});

http.interceptors.request.use((config) => {
  if (csrfToken && csrfMethods.has(config.method?.toLowerCase() ?? "get")) {
    config.headers.set("X-CSRF-Token", csrfToken);
  }

  return config;
});
