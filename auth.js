// TopCuz Pub shared Supabase client and staff-session guard.
// Publishable key is intended for browser use; never place a service-role key here.
const TOPCUZ_SUPABASE_URL = "https://patemxbffkquryeehpfx.supabase.co";
const TOPCUZ_SUPABASE_KEY = "sb_publishable_CYhNMTQMfm89ZEzUc2vpdA_Jq40sVn1";
const topcuzClient = supabase.createClient(TOPCUZ_SUPABASE_URL, TOPCUZ_SUPABASE_KEY, {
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
      throw new Error("You do not have permission to open this page.");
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
