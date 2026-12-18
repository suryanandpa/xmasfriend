/**
 * Strictly server-only Supabase client.
 *
 * - The `server-only` import makes a client-component import a build error.
 * - Uses SUPABASE_URL + SUPABASE_SECRET_KEY (never NEXT_PUBLIC_*).
 * - Disables GoTrue session persistence/refresh; this app has no Supabase Auth.
 * - No browser Supabase client exists anywhere in this project.
 */

import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseSecretKey, getSupabaseUrl } from "./config";

const globalSupabase = globalThis as unknown as {
  __christmasFriendSupabase?: SupabaseClient;
};

/**
 * Lazily creates (and caches) the server-only Supabase client. Lazy so that
 * importing this module never reads env at build time or throws in tooling.
 */
export function getSupabaseAdmin(): SupabaseClient {
  const existing = globalSupabase.__christmasFriendSupabase;
  if (existing) return existing;

  const client = createClient(getSupabaseUrl(), getSupabaseSecretKey(), {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: { "X-Client-Info": "christmas-friend-2026-server" },
    },
  });

  globalSupabase.__christmasFriendSupabase = client;
  return client;
}

/** Test seam: clears the cached client (used only by server tooling/tests). */
export function resetSupabaseAdminForTests(): void {
  globalSupabase.__christmasFriendSupabase = undefined;
}
