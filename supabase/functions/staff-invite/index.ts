import { createClient } from "npm:@supabase/supabase-js@2.89.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

function respond(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });
}

function getSecretKey(): string {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (raw) {
    try {
      const keys = JSON.parse(raw) as Record<string, string>;
      const key = keys.default ?? Object.values(keys)[0];
      if (key) return key;
    } catch {
      throw new Error("SUPABASE_SECRET_KEYS is not valid JSON.");
    }
  }
  throw new Error("A Supabase secret/service-role key is not configured.");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return respond({ error: "Method not allowed." }, 405);

  const authorization = req.headers.get("Authorization");
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return respond({ error: "Sign in with an authorised staff account first." }, 401);

  const projectUrl = Deno.env.get("SUPABASE_URL");
  if (!projectUrl) return respond({ error: "Staff invitations are not configured." }, 500);

  let admin: ReturnType<typeof createClient>;
  try {
    admin = createClient(projectUrl, getSecretKey(), {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  } catch (error) {
    console.error("Staff invite configuration error:", error);
    return respond({ error: "Staff invitations are not configured." }, 500);
  }

  try {
    // Verify the caller's JWT with Supabase Auth; never trust role data from the browser.
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    const caller = authData.user;
    if (authError || !caller) return respond({ error: "Your session is invalid. Sign in again." }, 401);

    const { data: callerProfile, error: profileError } = await admin
      .from("staff_profiles")
      .select("display_name,is_active")
      .eq("user_id", caller.id)
      .maybeSingle();
    const { data: callerRoles, error: rolesError } = await admin
      .from("staff_roles")
      .select("role")
      .eq("user_id", caller.id);

    if (profileError || rolesError) {
      console.error("Could not verify staff inviter:", profileError ?? rolesError);
      return respond({ error: "Could not verify your staff permissions." }, 500);
    }
    if (!callerProfile?.is_active || !callerRoles?.length) {
      return respond({ error: "Active management access is required." }, 403);
    }

    const callerRole = callerRoles.some((row) => row.role === "owner")
      ? "owner"
      : callerRoles.some((row) => row.role === "manager")
        ? "manager"
        : "cashier";
    if (callerRole === "cashier") return respond({ error: "Manager access is required." }, 403);

    let payload: { display_name?: unknown; email?: unknown; role?: unknown };
    try {
      payload = await req.json();
    } catch {
      return respond({ error: "A valid JSON request is required." }, 400);
    }

    const displayName = typeof payload.display_name === "string" ? payload.display_name.trim() : "";
    const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
    const role = typeof payload.role === "string" ? payload.role.trim().toLowerCase() : "";

    if (displayName.length < 1 || displayName.length > 100) {
      return respond({ error: "Enter a staff name between 1 and 100 characters." }, 400);
    }
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return respond({ error: "Enter a valid staff email address." }, 400);
    }
    if (!["cashier", "manager", "owner"].includes(role)) {
      return respond({ error: "Choose a valid staff role." }, 400);
    }
    if (callerRole !== "owner" && role !== "cashier") {
      return respond({ error: "Managers may invite cashier accounts only." }, 403);
    }

    const origin = Deno.env.get("TOPCUZ_APP_ORIGIN")?.trim().replace(/\/$/, "");
    if (!origin || !/^https:\/\//i.test(origin)) {
      return respond({ error: "Set TOPCUZ_APP_ORIGIN to the HTTPS address of the live staff website." }, 500);
    }

    const { data: invitation, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
      data: { display_name: displayName },
      redirectTo: `${origin}/set-password.html`,
    });
    if (inviteError || !invitation.user) {
      console.error("Supabase staff invitation failed:", inviteError);
      return respond({
        error: inviteError?.message?.toLowerCase().includes("already") 
          ? "This email already has a Supabase account. Ask an owner to review and provision it."
          : "Supabase could not send the invitation. Check the email provider and Auth settings.",
      }, 400);
    }

    const invitedUserId = invitation.user.id;
    const { error: insertProfileError } = await admin.from("staff_profiles").insert({
      user_id: invitedUserId,
      display_name: displayName,
      is_active: true,
    });
    if (insertProfileError) {
      console.error("Could not create invited staff profile:", insertProfileError);
      await admin.auth.admin.deleteUser(invitedUserId);
      return respond({ error: "The invitation could not be completed. No staff account was retained." }, 500);
    }

    const { error: insertRoleError } = await admin.from("staff_roles").insert({
      user_id: invitedUserId,
      role,
      assigned_by: caller.id,
    });
    if (insertRoleError) {
      console.error("Could not assign invited staff role:", insertRoleError);
      await admin.from("staff_profiles").delete().eq("user_id", invitedUserId);
      await admin.auth.admin.deleteUser(invitedUserId);
      return respond({ error: "The invitation could not be completed. No staff account was retained." }, 500);
    }

    const { error: auditError } = await admin.from("pos_audit").insert({
      action: "staff_invited",
      detail: {
        invited_user_id: invitedUserId,
        display_name: displayName,
        email,
        role,
      },
      actor_id: caller.id,
      actor_name: callerProfile.display_name,
    });
    if (auditError) {
      console.error("Could not audit staff invitation:", auditError);
      await admin.from("staff_roles").delete().eq("user_id", invitedUserId);
      await admin.from("staff_profiles").delete().eq("user_id", invitedUserId);
      await admin.auth.admin.deleteUser(invitedUserId);
      return respond({ error: "The invitation could not be completed because its audit record failed." }, 500);
    }

    return respond({
      message: "Staff invitation sent. The invitee must use the email link to set a password before signing in.",
      user_id: invitedUserId,
      role,
    }, 200);
  } catch (error) {
    console.error("Unexpected staff invitation error:", error);
    return respond({ error: "The staff invitation could not be completed. Please try again." }, 500);
  }
});
