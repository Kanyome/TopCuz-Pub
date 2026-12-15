// TopCuz Pub shared Supabase client and staff-session guard.
// The tenant-specific URL and publishable key are supplied by tenant-config.js.
// Publishable keys are browser-safe; never place a service-role or secret key here.
const topcuzConfig = window.TOPCUZ_CONFIG;
if (!topcuzConfig || typeof topcuzConfig.supabaseUrl !== "string" || typeof topcuzConfig.supabasePublishableKey !== "string") {
  throw new Error("This shop is not configured. Ask the shop owner to complete the TopCuz setup.");
}
const parsedSupabaseUrl = new URL(topcuzConfig.supabaseUrl);
if (parsedSupabaseUrl.protocol !== "https:" || !parsedSupabaseUrl.hostname.endsWith(".supabase.co") || !topcuzConfig.supabasePublishableKey.startsWith("sb_publishable_")) {
  throw new Error("The shop's Supabase connection settings are invalid.");
}
const topcuzClient = supabase.createClient(parsedSupabaseUrl.origin, topcuzConfig.supabasePublishableKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});

async function topcuzGetStaff() {
  const { data: userData, error: userError } = await topcuzClient.auth.getUser();
  if (userError || !userData?.user) throw new Error("Please sign in again.");
  const user = userData.user;
  const [{ data: profile, error: profileError }, { data: roleRows, error: roleError }] = await Promise.all([
    topcuzClient.from("staff_profiles").select("user_id,display_name,is_active").eq("user_id", user.id).maybeSingle(),
    topcuzClient.from("staff_roles").select("role").eq("user_id", user.id)
  ]);
  if (profileError) throw profileError;
  if (roleError) throw roleError;
  if (!profile || !profile.is_active || !roleRows?.length) throw new Error("This account is not an active TopCuz staff account. Contact the manager.");
  const roles = roleRows.map(x => x.role);
  if (!roles.some(x => ["cashier","manager","owner"].includes(x))) throw new Error("No valid staff role is assigned.");
  return { user, profile, roles, role: roles.includes("owner") ? "owner" : roles.includes("manager") ? "manager" : "cashier" };
}

async function topcuzRequireStaff(allowedRoles) {
  try {
    const staff = await topcuzGetStaff();
    if (allowedRoles && !allowedRoles.some(role => staff.roles.includes(role))) {
      location.replace("./pos.html");
      return null;
    }
    return staff;
  } catch (error) {
    await topcuzClient.auth.signOut();
    location.replace("./login.html");
    throw error;
  }
}

async function topcuzSignOut() {
  await topcuzClient.auth.signOut();
  location.replace("./login.html");
}

function topcuzMoney(value) {
  return new Intl.NumberFormat("en-NA", { style:"currency", currency:"NAD", minimumFractionDigits:2 }).format(Number(value || 0));
}
