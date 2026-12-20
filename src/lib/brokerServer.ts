import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { encryptAccessToken } from "@/lib/upstox";
import type { BrokerId } from "@/lib/brokerTypes";

export async function getAuthenticatedUserId(): Promise<string | null> {
  const user = await getAuthenticatedUser();
  return user?.id ?? null;
}

export async function getAuthenticatedUser() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error?.name === "AuthSessionMissingError") return null;
  if (error) throw new Error("Unable to verify the signed-in user.");
  return data.user;
}

export function isDemoAccountEmail(email: string | null | undefined): boolean {
  const configuredEmail = process.env.DEMO_ACCOUNT_EMAIL?.trim().toLowerCase();
  return Boolean(configuredEmail && email?.trim().toLowerCase() === configuredEmail);
}

export async function getBrokerConnection(userId: string, broker: BrokerId) {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("broker_connections")
    .select("broker, encrypted_access_token, token_iv, token_auth_tag, token_expires_at, broker_account_id, updated_at")
    .eq("user_id", userId)
    .eq("broker", broker)
    .maybeSingle();

  if (error) throw new Error("Unable to load the broker connection.");
  return data as {
    broker: BrokerId;
    encrypted_access_token: string;
    token_iv: string;
    token_auth_tag: string;
    token_expires_at: string | null;
    broker_account_id: string | null;
    updated_at: string;
  } | null;
}

export async function listBrokerConnections(userId: string) {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("broker_connections")
    .select("broker, token_expires_at, broker_account_id, updated_at")
    .eq("user_id", userId);

  if (error) throw new Error("Unable to load broker connection status.");
  return data ?? [];
}

export async function saveBrokerConnection(
  userId: string,
  broker: BrokerId,
  accessToken: string,
  expiresAt: string | null,
  accountId: string | null
) {
  const encrypted = encryptAccessToken(accessToken);
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("broker_connections").upsert(
    {
      user_id: userId,
      broker,
      encrypted_access_token: encrypted.ciphertext,
      token_iv: encrypted.iv,
      token_auth_tag: encrypted.authTag,
      token_expires_at: expiresAt,
      broker_account_id: accountId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,broker" }
  );
  if (error) throw new Error("Unable to securely save the broker connection.");
}

export async function removeBrokerConnection(userId: string, broker: BrokerId) {
  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("broker_connections")
    .delete()
    .eq("user_id", userId)
    .eq("broker", broker);
  if (error) throw new Error("Unable to remove the broker connection.");
}
