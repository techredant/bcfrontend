import axios, { type AxiosRequestConfig } from "axios";
import { API_PUBLIC_URL, ADMIN_API_KEY } from "@/constants/api";
import { buildApiHeaders } from "@/lib/api-headers";

export const api = axios.create({
  baseURL: API_PUBLIC_URL,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const extra = buildApiHeaders();
  for (const [key, value] of Object.entries(extra)) {
    config.headers.set(key, value);
  }
  return config;
});

export async function apiGet<T>(
  path: string,
  token?: string | null,
  config?: AxiosRequestConfig,
): Promise<T> {
  const res = await api.get<T>(path, {
    ...config,
    headers: {
      ...config?.headers,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  return res.data;
}

export async function apiPost<T>(
  path: string,
  body?: unknown,
  token?: string | null,
): Promise<T> {
  const res = await api.post<T>(path, body, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  return res.data;
}

export async function apiPut<T>(
  path: string,
  body?: unknown,
  token?: string | null,
): Promise<T> {
  const res = await api.put<T>(path, body, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  return res.data;
}

export async function apiPatch<T>(
  path: string,
  body?: unknown,
  token?: string | null,
): Promise<T> {
  const res = await api.patch<T>(path, body, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  return res.data;
}

export async function apiDelete<T>(
  path: string,
  token?: string | null,
): Promise<T> {
  const res = await api.delete<T>(path, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  return res.data;
}

export const adminHeaders = { "x-admin-key": ADMIN_API_KEY };
