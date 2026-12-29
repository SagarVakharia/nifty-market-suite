import { createClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { readJsonBody, RequestBodyError } from "@/lib/requestBody";

export interface AuthCredentials {
  email: string;
  password: string;
}

export class AuthRequestError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 413
  ) {
    super(message);
    this.name = "AuthRequestError";
  }
}

export function createSupabaseAuthClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) throw new Error("Supabase authentication is not configured.");

  return createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

import { requireJsonContentType, verifySameOrigin } from "@/lib/security";

export async function readAuthCredentials(req: NextRequest): Promise<AuthCredentials> {
  if (!verifySameOrigin(req)) {
    throw new AuthRequestError("Cross-origin authentication request rejected.", 403);
  }
  if (!requireJsonContentType(req)) {
    throw new AuthRequestError("Authentication request must use application/json.", 400);
  }

  let body: unknown;
  try {
    body = await readJsonBody(req, 4096);
  } catch (error) {
    if (error instanceof RequestBodyError) {
      throw new AuthRequestError(error.message, error.status);
    }
    throw error;
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AuthRequestError("Invalid authentication request.", 400);
  }

  const payload = body as Record<string, unknown>;
  if (Object.keys(payload).some((key) => key !== "email" && key !== "password")) {
    throw new AuthRequestError("Unexpected field in authentication request.", 400);
  }

  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const password = typeof payload.password === "string" ? payload.password : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new AuthRequestError("Enter a valid email address.", 400);
  }
  if (password.length < 8 || password.length > 1024) {
    throw new AuthRequestError("Password must be between 8 and 1024 characters.", 400);
  }
  return { email, password };
}
