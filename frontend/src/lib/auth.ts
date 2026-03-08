import { api } from "./api";

export interface LoginResponse {
  access_token: string;
  user_id: string;
  role: string;
  name: string;
}

export async function login(phone: string, password: string): Promise<LoginResponse> {
  const data = await api("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ phone, password }),
  });
  localStorage.setItem("token", data.access_token);
  return data;
}

export function logout() {
  localStorage.removeItem("token");
  window.location.href = "/login";
}
