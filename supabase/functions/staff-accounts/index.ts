import { createClient } from "npm:@supabase/supabase-js@2.89.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const respond = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

function secretKey(): string {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (raw) {
    const keys = JSON.parse(raw) as Record<string, string>;
    const key = keys.default ?? Object.values(keys)[0];
    if (key) return key;
  }
  throw new Error("Server secret is not configured.");
}
const validUsername = (value: unknown): value is string =>
  typeof value === "string" && /^[a-zA-Z0-9][a-zA-Z0-9._-]{2,29}$/.test(value.trim());
const validPassword = (value: unknown): value is string =>
  typeof value === "string" && value.length >= 8 && value.length <= 128 && /[A-Z]/.test(value) && /[a-z]/.test(value) && /[0-9]/.test(value);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return respond({ error: "Method not allowed." }, 405);
  const token = req.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return respond({ error: "Active management sign-in is required." }, 401);

  let admin: ReturnType<typeof createClient>;
  try {
    const url = Deno.env.get("SUPABASE_URL");
    if (!url) throw new Error("Missing project URL.");
    admin = createClient(url, secretKey(), { auth: { autoRefreshToken: false, persistSession: false } });
  } catch (error) {
    console.error("Staff account configuration:", error);
    return respond({ error: "Staff account service is not configured." }, 500);
  }

  try {
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    const actor = authData.user;
    if (authError || !actor) return respond({ error: "Session expired. Sign in again." }, 401);

    const [{ data: actorProfile, error: profileError }, { data: actorRoles, error: rolesError }] = await Promise.all([
      admin.from("staff_profiles").select("display_name,is_active").eq("user_id", actor.id).maybeSingle(),
      admin.from("staff_roles").select("role").eq("user_id", actor.id),
    ]);
    if (profileError || rolesError) return respond({ error: "Could not verify management permissions." }, 500);
    const actorRole = actorRoles?.some((r) => r.role === "owner") ? "owner"
      : actorRoles?.some((r) => r.role === "manager") ? "manager" : "";
    if (!actorProfile?.is_active || !actorRole) return respond({ error: "Active manager or owner access is required." }, 403);

    const payload = await req.json().catch(() => null) as Record<string, unknown> | null;
    if (!payload) return respond({ error: "A valid JSON request is required." }, 400);
    const action = typeof payload.action === "string" ? payload.action : "create";

    if (action === "create") {
      const displayName = typeof payload.display_name === "string" ? payload.display_name.trim() : "";
      const username = validUsername(payload.username) ? payload.username.trim().toLowerCase() : "";
      const password = payload.password;
      const role = typeof payload.role === "string" ? payload.role.trim().toLowerCase() : "";
      if (displayName.length < 1 || displayName.length > 100) return respond({ error: "Enter a staff name (1–100 characters)." }, 400);
      if (!username) return respond({ error: "Username must be 3–30 characters: letters, numbers, dots, underscores or hyphens." }, 400);
      if (!validPassword(password)) return respond({ error: "Password must be 8–128 characters and include uppercase, lowercase and a number." }, 400);
      if (!["cashier", "manager"].includes(role)) return respond({ error: "Choose Cashier or Manager." }, 400);
      // Active managers and owners may create both cashier and manager accounts.
      if (!["owner", "manager"].includes(actorRole)) return respond({ error: "Active management access is required." }, 403);

      const { data: existing } = await admin.from("staff_profiles").select("user_id").eq("username", username).maybeSingle();
      if (existing) return respond({ error: "That username is already in use." }, 409);

      // Supabase Auth requires an email identifier internally. This reserved .invalid address is
      // never displayed or sent; users authenticate through staff-login with their username.
      const internalEmail = username + "@staff.topcuz.invalid";
      const { data: created, error: createError } = await admin.auth.admin.createUser({
        email: internalEmail, password, email_confirm: true,
        user_metadata: { display_name: displayName, username },
      });
      if (createError || !created.user) {
        console.error("Staff Auth account creation failed:", createError);
        return respond({ error: "Could not create this account. Check whether the username is already assigned." }, 400);
      }
      const userId = created.user.id;
      const { error: profileInsertError } = await admin.from("staff_profiles").insert({
        user_id: userId, display_name: displayName, username, is_active: true,
      });
      if (profileInsertError) {
        await admin.auth.admin.deleteUser(userId);
        console.error("Staff profile creation failed:", profileInsertError);
        return respond({ error: "Account setup failed; the incomplete login was rolled back." }, 500);
      }
      const { error: roleInsertError } = await admin.from("staff_roles").insert({
        user_id: userId, role, assigned_by: actor.id,
      });
      if (roleInsertError) {
        await admin.from("staff_profiles").delete().eq("user_id", userId);
        await admin.auth.admin.deleteUser(userId);
        console.error("Staff role assignment failed:", roleInsertError);
        return respond({ error: "Role setup failed; the incomplete login was rolled back." }, 500);
      }
      const { error: auditError } = await admin.from("pos_audit").insert({
        action: "staff_account_created",
        detail: { user_id: userId, display_name: displayName, username, role },
        actor_id: actor.id, actor_name: actorProfile.display_name,
      });
      if (auditError) {
        await admin.from("staff_roles").delete().eq("user_id", userId);
        await admin.from("staff_profiles").delete().eq("user_id", userId);
        await admin.auth.admin.deleteUser(userId);
        console.error("Staff creation audit failed:", auditError);
        return respond({ error: "Audit recording failed; the incomplete account was rolled back." }, 500);
      }
      return respond({ message: "Staff account created. Give the user their username and temporary password securely.", user_id: userId }, 201);
    }

    const targetId = typeof payload.user_id === "string" ? payload.user_id : "";
    if (!targetId) return respond({ error: "A target staff account is required." }, 400);
    const [{ data: targetProfile, error: targetProfileError }, { data: targetRoles, error: targetRolesError }] = await Promise.all([
      admin.from("staff_profiles").select("display_name,username,is_active").eq("user_id", targetId).maybeSingle(),
      admin.from("staff_roles").select("role").eq("user_id", targetId),
    ]);
    if (targetProfileError || targetRolesError || !targetProfile || !targetRoles?.length) return respond({ error: "Staff account not found." }, 404);
    const targetRole = targetRoles.some((r) => r.role === "owner") ? "owner" : targetRoles.some((r) => r.role === "manager") ? "manager" : "cashier";
    if (actorRole !== "owner" && targetRole !== "cashier") return respond({ error: "Managers may manage cashier accounts only." }, 403);
    if (targetRole === "owner") return respond({ error: "Owner credentials must be managed by the owner directly." }, 403);

    if (action === "set_username") {
      if (!validUsername(payload.username)) return respond({ error: "Username must be 3–30 characters: letters, numbers, dots, underscores or hyphens." }, 400);
      const username = payload.username.trim().toLowerCase();
      const { data: conflict } = await admin.from("staff_profiles").select("user_id").eq("username", username).neq("user_id", targetId).maybeSingle();
      if (conflict) return respond({ error: "That username is already in use." }, 409);
      const { error } = await admin.from("staff_profiles").update({ username, updated_at: new Date().toISOString() }).eq("user_id", targetId);
      if (error) return respond({ error: "Could not save this username." }, 400);
      const { error: auditError } = await admin.from("pos_audit").insert({
        action: "staff_username_assigned",
        detail: { user_id: targetId, previous_username: targetProfile.username, username },
        actor_id: actor.id, actor_name: actorProfile.display_name,
      });
      if (auditError) {
        const { error: rollbackError } = await admin.from("staff_profiles")
          .update({ username: targetProfile.username, updated_at: new Date().toISOString() }).eq("user_id", targetId);
        console.error("Username audit failed; attempting to restore the previous username:", auditError, rollbackError);
        return respond({ error: "Username audit failed. The change was rolled back where possible; verify the staff record before retrying." }, 500);
      }
      return respond({ message: "Username saved and audited." });
    }

    if (action === "reset_password") {
      if (!validPassword(payload.password)) return respond({ error: "Password must be at least 8 characters and include uppercase, lowercase and a number." }, 400);
      const { error } = await admin.auth.admin.updateUserById(targetId, { password: payload.password });
      if (error) return respond({ error: "Could not reset this staff password." }, 400);
      const { error: auditError } = await admin.from("pos_audit").insert({
        action: "staff_password_reset", detail: { user_id: targetId, username: targetProfile.username }, actor_id: actor.id, actor_name: actorProfile.display_name,
      });
      if (auditError) return respond({ error: "Password changed, but audit recording failed. Notify the owner." }, 500);
      return respond({ message: "Password reset. Share the new password with the staff member securely." });
    }
    return respond({ error: "Unsupported staff account action." }, 400);
  } catch (error) {
    console.error("Staff account operation failed:", error);
    return respond({ error: "Staff account operation could not be completed." }, 500);
  }
});
