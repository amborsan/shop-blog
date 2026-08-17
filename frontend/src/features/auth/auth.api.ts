import { http } from "../../lib/api/http";
import {
  loginInputSchema,
  registerInputSchema,
  sessionResponseSchema,
} from "./auth.schemas";
import type { LoginInput, RegisterInput, Session } from "./auth.schemas";

function parseSessionResponse(data: unknown): Session {
  return sessionResponseSchema.parse(data).data;
}

export async function getSession({ signal }: { signal?: AbortSignal } = {}): Promise<Session> {
  const response = await http.get("/auth/session", { signal });
  return parseSessionResponse(response.data);
}

export async function login(input: LoginInput): Promise<Session> {
  const response = await http.post("/auth/login", loginInputSchema.parse(input));
  return parseSessionResponse(response.data);
}

export async function register(input: RegisterInput): Promise<Session> {
  const response = await http.post("/auth/register", registerInputSchema.parse(input));
  return parseSessionResponse(response.data);
}

export async function logout(): Promise<void> {
  await http.post("/auth/logout");
}
