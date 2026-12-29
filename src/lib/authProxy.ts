import { createClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { readJsonBody, RequestBodyError } from "@/lib/requestBody";
import { requireJsonContentType, verifySameOrigin } from "@/lib/security";

export interface AuthCredentials {
  email: string;
  password: string;
}

export class AuthRequestError extends Error {
  readonly status: 400 | 403 | 413;

  constructor(message: string, status: 400 | 403 | 413) {
    super(message);
    this.name = "AuthRequestError";
    this.status = status;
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

async function readStrictAuthJson(
  req: NextRequest,
  allowedKeys: ReadonlySet<string>
): Promise<Record<string, unknown>> {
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
  for (const key of Object.keys(payload)) {
    if (
      !allowedKeys.has(key) ||
      key === "__proto__" ||
      key === "constructor" ||
      key === "prototype"
    ) {
      throw new AuthRequestError("Unexpected field in authentication request.", 400);
    }
  }
  return payload;
}

function parseEmail(raw: unknown): string {
  const email = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new AuthRequestError("Enter a valid email address.", 400);
  }
  return email;
}

export async function readAuthCredentials(req: NextRequest): Promise<AuthCredentials> {
  const payload = await readStrictAuthJson(req, new Set(["email", "password"]));
  const email = parseEmail(payload.email);
  const password = typeof payload.password === "string" ? payload.password : "";
  if (password.length < 8 || password.length > 1024) {
    throw new AuthRequestError("Password must be between 8 and 1024 characters.", 400);
  }
  return { email, password };
}

export async function readAuthEmailOnly(req: NextRequest): Promise<string> {
  const payload = await readStrictAuthJson(req, new Set(["email"]));
  return parseEmail(payload.email);
}
