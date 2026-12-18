export type Staff = { user: any; profile: any; roles: string[]; role: string }
export type DashboardData = {
  sales: any[]; menu: any[]; credit: any[]; drops: any[]; ups: any[];
  eft: any[]; profiles: any[]; roles: any[]; audit: any[];
}
declare global {
  interface Window {
    __TOPCUZ_CLIENT__?: any;
    __TOPCUZ_REQUIRE_STAFF__?: (roles: string[]) => Promise<Staff | null>;
    __TOPCUZ_SIGN_OUT__?: () => Promise<void>;
  }
}
export const db = () => {
  if (!window.__TOPCUZ_CLIENT__) throw new Error('The secure shop connection did not initialise. Please reload or contact the administrator.')
  return window.__TOPCUZ_CLIENT__
}
export async function requireManager() {
  if (!window.__TOPCUZ_REQUIRE_STAFF__) throw new Error('The secure staff session is unavailable.')
  const staff = await window.__TOPCUZ_REQUIRE_STAFF__(['manager', 'owner'])
  if (!staff) throw new Error('A manager account is required.')
  return staff
}
export async function loadDashboard(): Promise<DashboardData> {
  const client = db()
  const [sales, menu, credit, drops, ups, eft, profiles, roles, audit] = await Promise.all([
    client.from('pos_sales').select('*').order('created_at', { ascending: false }).limit(1000),
    client.from('menu_items').select('id,name,category,price,icon,image_path,is_active,track_stock,stock_qty,low_stock_threshold').order('name'),
    client.from('pos_credit').select('*').order('created_at', { ascending: false }).limit(500),
    client.from('pos_cash_drops').select('*').order('created_at', { ascending: false }).limit(500),
    client.from('pos_cash_ups').select('*').order('created_at', { ascending: false }).limit(500),
    client.from('pos_eft').select('*').order('created_at', { ascending: false }).limit(500),
    client.from('staff_profiles').select('user_id,display_name,username,is_active').order('display_name'),
    client.from('staff_roles').select('user_id,role'),
    client.from('pos_audit').select('*').order('created_at', { ascending: false }).limit(500),
  ])
  for (const result of [sales, menu, credit, drops, ups, eft, profiles, roles, audit]) {
    if (result.error) throw result.error
  }
  return { sales: sales.data || [], menu: menu.data || [], credit: credit.data || [], drops: drops.data || [], ups: ups.data || [], eft: eft.data || [], profiles: profiles.data || [], roles: roles.data || [], audit: audit.data || [] }
}
export const money = (value: unknown) => new Intl.NumberFormat('en-NA', { style: 'currency', currency: 'NAD' }).format(Number(value || 0))
export const localDay = (value: string | Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Windhoek', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value))
export async function refreshInventory(itemId: number, tracked: boolean, quantity: number, threshold: number) {
  const { error } = await db().rpc('manage_menu_inventory', { p_item_id: itemId, p_track_stock: tracked, p_stock_qty: quantity, p_low_stock_threshold: threshold, p_reason: 'Manager inventory update' })
  if (error) throw error
}
export async function receiveInventory(itemId: number, quantity: number, reference: string, notes: string) {
  const { data, error } = await db().rpc('record_inventory_purchase', { p_item_id: itemId, p_quantity: quantity, p_reference: reference, p_notes: notes })
  if (error) throw error
  return data
}
export async function recordCashDrop(userId: string, amount: number) {
  const { error } = await db().rpc('record_cash_drop', { p_cashier_user_id: userId, p_amount: amount })
  if (error) throw error
}
