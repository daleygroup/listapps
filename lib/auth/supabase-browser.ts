"use client";

import { createBrowserClient } from "@supabase/ssr";
import { authConfigFromProcess } from "./config";

/** Supabase client in the browser, acting as the signed-in person (RLS applies). */
export function createSupabaseBrowserClient() {
  const config = authConfigFromProcess();
  if (!config.configured) throw new Error("Sign-in is not configured.");
  return createBrowserClient(config.url, config.anonKey);
}
