import { createClient } from "npm:@supabase/supabase-js@2.89.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const respond = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return respond({ error: "Method not allowed." }, 405);
  try {
    const payload = await req.json() as Record<string, unknown>;
    const username = typeof payload.username === "string" ? payload.username.trim().toLowerCase() : "";
    const password = typeof payload.password === "string" ? payload.password : "";
    if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(username) || password.length < 8 || password.length > 128) {
      return respond({ error: "Invalid username or password." }, 401);
    }
    const url = Deno.env.get("SUPABASE_URL");
    const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? (() => {
      const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
      if (!raw) return "";
      const keys = JSON.parse(raw) as Record<string, string>;
      return keys.default ?? Object.values(keys)[0] ?? "";
    })();
    const publicKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
    if (!url || !secret || !publicKey) {
      console.error("Staff login requires Supabase URL, server secret and anon/publishable key.");
      return respond({ error: "Sign-in service is temporarily unavailable." }, 500);
    }
    const admin = createClient(url, secret, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: profile, error: profileError } = await admin.from("staff_profiles")
      .select("user_id,is_active").eq("username", username).maybeSingle();
    if (profileError || !profile?.is_active) return respond({ error: "Invalid username or password." }, 401);
    const { data: roles, error: rolesError } = await admin.from("staff_roles").select("role").eq("user_id", profile.user_id);
    if (rolesError || !roles?.some((r) => ["cashier", "manager", "owner"].includes(r.role))) {
      return respond({ error: "Invalid username or password." }, 401);
    }
    const { data: authUser, error: authUserError } = await admin.auth.admin.getUserById(profile.user_id);
    if (authUserError || !authUser.user?.email) return respond({ error: "Invalid username or password." }, 401);

    // Supabase Auth performs the password verification and issues the normal signed session.
    // Do not return the internal Auth email to the browser.
    const publicClient = createClient(url, publicKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data, error } = await publicClient.auth.signInWithPassword({ email: authUser.user.email, password });
    if (error || !data.session) return respond({ error: "Invalid username or password." }, 401);
    return respond({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      token_type: data.session.token_type,
      expires_in: data.session.expires_in,
      expires_at: data.session.expires_at,
    });
  } catch (error) {
    console.error("Username sign-in failed:", error);
    return respond({ error: "Sign-in service is temporarily unavailable." }, 500);
  }
});
