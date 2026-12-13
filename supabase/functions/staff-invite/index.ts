// Staff-only invitation endpoint for TopCuz Pub.
// Deploy with JWT verification enabled. Never expose the service-role key to the browser.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const APP_ORIGIN = "https://topcuz-pub.westernj.workers.dev";
const corsHeaders = {
  "Access-Control-Allow-Origin": APP_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

function response(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (origin !== APP_ORIGIN) return new Response("Forbidden origin", { status: 403 });
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return response(405, { error: "Method not allowed" });

  if (Number(req.headers.get("content-length") || 0) > 8192) return response(413, { error: "Request is too large." });\n\n  const authorization = req.headers.get("Authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return response(401, { error: "Sign in with an authorised staff account." });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return response(500, { error: "Staff invitation service is not configured." });
  }

  const callerClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: authData, error: authError } = await callerClient.auth.getUser();
  if (authError || !authData.user) return response(401, { error: "Your session is invalid. Sign in again." });
  const actorId = authData.user.id;

  const [{ data: actorProfile, error: profileError }, { data: actorRoles, error: rolesError }] = await Promise.all([
    admin.from("staff_profiles").select("display_name,is_active").eq("user_id", actorId).maybeSingle(),
    admin.from("staff_roles").select("role").eq("user_id", actorId),
  ]);
  if (profileError || rolesError) return response(500, { error: "Could not verify staff permissions." });
  if (!actorProfile?.is_active || !actorRoles?.length) {
    return response(403, { error: "An active staff role is required." });
  }

  const roles = actorRoles.map((row: { role: string }) => row.role);
  const isOwner = roles.includes("owner");
  const isManager = roles.includes("manager") || isOwner;
  if (!isManager) return response(403, { error: "Manager or owner access is required." });

  let body: { email?: unknown; display_name?: unknown; role?: unknown };
  try {
    body = await req.json();
  } catch {
    return response(400, { error: "A valid JSON request is required." });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const displayName = typeof body.display_name === "string" ? body.display_name.trim() : "";
  const role = typeof body.role === "string" ? body.role : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return response(400, { error: "Enter a valid staff email address." });
  }
  if (displayName.length < 1 || displayName.length > 100) {
    return response(400, { error: "Display name must be between 1 and 100 characters." });
  }
  if (!["cashier", "manager"].includes(role)) {
    return response(400, { error: "Invitations can be created for cashier or manager roles only." });
  }
  if (!isOwner && role !== "cashier") {
    return response(403, { error: "Managers may invite cashier accounts only." });
  }

  const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { display_name: displayName, app: "topcuz-pub" },
    redirectTo: `${APP_ORIGIN}/set-password.html`,
  });
  if (inviteError || !invited.user) {
    return response(400, { error: inviteError?.message || "The invitation could not be created." });
  }

  const userId = invited.user.id;
  const { error: newProfileError } = await admin.from("staff_profiles").insert({
    user_id: userId,
    display_name: displayName,
    is_active: true,
  });
  if (newProfileError) {
    await admin.auth.admin.deleteUser(userId);
    return response(500, { error: "Invitation setup failed while creating the staff profile." });
  }

  const { error: newRoleError } = await admin.from("staff_roles").insert({
    user_id: userId,
    role,
    assigned_by: actorId,
  });
  if (newRoleError) {
    await admin.from("staff_profiles").delete().eq("user_id", userId);
    await admin.auth.admin.deleteUser(userId);
    return response(500, { error: "Invitation setup failed while assigning the staff role." });
  }

  const { error: auditError } = await admin.from("pos_audit").insert({
    action: "staff_invited",
    detail: { invited_user_id: userId, display_name: displayName, email, role },
    actor_id: actorId,
    actor_name: actorProfile.display_name,
  });
  if (auditError) {
    await admin.from("staff_roles").delete().eq("user_id", userId);
    await admin.from("staff_profiles").delete().eq("user_id", userId);
    await admin.auth.admin.deleteUser(userId);
    return response(500, { error: "Invitation setup failed while recording the audit event." });
  }

  return response(200, {
    success: true,
    message: `Invitation sent to ${email}. The account is provisioned but cannot sign in until the invitation is accepted and a password is set.`,
    staff: { user_id: userId, display_name: displayName, role },
  });
});
