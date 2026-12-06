/**
 * The public Supabase key the website uses for login.
 *
 * This is the publishable key (sb_publishable_...), which replaced the legacy
 * "anon" key in December 2026. It carries the same low privileges, and every
 * table read is refused to it anyway (row level security, no grants).
 *
 * There is deliberately no fallback to the legacy key: if the variable is
 * missing, the build fails loudly instead of quietly using a retired key.
 *
 * NEXT_PUBLIC_ values are built into the page at build time, so a changed
 * value needs a redeploy.
 */
export function supabasePublicKey(): string {
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!key) {
    throw new Error("Set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (the sb_publishable_... key)");
  }
  return key;
}
