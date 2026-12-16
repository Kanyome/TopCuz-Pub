(()=>{
 "use strict";
 const $=id=>document.getElementById(id),section=document.createElement("section");
 section.id="system";
 section.innerHTML='<h2>System Control Centre</h2><p class="notice">Management-only settings. Changes are saved to Supabase and recorded in the audit trail. Currency, timezone and staff permissions remain locked.</p><div class="grid"><article class="card metric"><small>Database connection</small><strong id="sysDb">Checking…</strong></article><article class="card metric"><small>Menu records</small><strong id="sysMenu">—</strong></article><article class="card metric"><small>Sales records · 7 days</small><strong id="sysSales">—</strong></article><article class="card metric"><small>Staff session</small><strong id="sysSession">—</strong></article></div><div class="system-columns"><div class="card"><h3>Business profile</h3><label>Business name<br><input id="sysBusinessName" maxlength="100" placeholder="TopCuz Pub"></label><label>Contact number<br><input id="sysPhone" maxlength="40"></label><label>Business address<br><input id="sysAddress" maxlength="180"></label><button id="sysSaveBusiness" type="button">Save business profile</button></div><div class="card"><h3>POS preferences</h3><label>Receipt footer<br><input id="sysReceiptFooter" maxlength="160" placeholder="Thank you for supporting TopCuz Pub"></label><label>Dashboard refresh interval<br><select id="sysRefresh"><option value="0">Manual refresh</option><option value="60">Every minute</option><option value="180">Every 3 minutes</option><option value="300">Every 5 minutes</option></select></label><p><b>Currency:</b> NAD (N$) · locked</p><p><b>Timezone:</b> Africa/Windhoek · locked</p><button id="sysSavePos" type="button">Save POS preferences</button></div><div class="card"><h3>Inventory alerts</h3><label>Default low-stock threshold<br><input id="sysLowStock" type="number" min="0" max="1000000" step="1" value="5"></label><p class="muted">Applies as a default for future items only. Existing item thresholds are not overwritten.</p><button id="sysSaveInventory" type="button">Save inventory defaults</button></div><div class="card"><h3>System maintenance</h3><p>Run read-only health checks or refresh the management dashboard. Automatic refresh runs only while this dashboard is open and visible.</p><button id="sysRunHealth" type="button">Run health check</button> <button id="sysRefreshAll" type="button">Refresh dashboard</button><ul id="sysHealthDetails"><li>Health check not yet run.</li></ul><p class="muted">Backups/restores remain managed in Supabase Dashboard. This panel does not claim to create backups, rotate secrets or change project-level Auth/Storage settings.</p></div></div><p id="sysMessage" class="notice" hidden role="status"></p>';
 const sidebar=document.getElementById("sidebar"),content=document.querySelector(".panel-content");
 if(!sidebar||!content)return;
 const nav=document.createElement("button");
 nav.type="button";nav.dataset.tab="system";nav.textContent="⚙ System settings & maintenance";sidebar.appendChild(nav);content.appendChild(section);
 const style=document.createElement("style");
 style.textContent='.system-columns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:16px}#system .card label{display:block;font-weight:650;margin:12px 0;color:#655748}#system .card input,#system .card select{display:block;width:100%;margin-top:6px}#system .card button{margin:8px 8px 0 0;background:#21170f;color:#f6d991;border-color:#70552f}#system .muted{color:#766b60;font-size:12px;line-height:1.5}@media(max-width:650px){.system-columns{grid-template-columns:1fr}}';
 document.head.appendChild(style);
 nav.onclick=()=>{document.querySelectorAll("[data-tab]").forEach(x=>x.classList.toggle("active",x===nav));document.querySelectorAll(".panel-content section").forEach(x=>x.classList.toggle("active",x===section));if(typeof closeSidebar==="function")closeSidebar();if(typeof window.showTopcuzToast==="function")window.showTopcuzToast("Management-only settings. Changes are saved to Supabase and recorded in the audit trail. Currency, timezone and staff permissions remain locked.","warning");};
 const db=topcuzClient;
 let staff=null,refreshTimer=null,healthRunning=false,refreshRunning=false;
 function say(message){if(typeof window.showTopcuzToast==="function"){const type=/could not|failed|error|invalid|needs review/i.test(message)?"error":/saved|recorded|connected/i.test(message)?"success":"info";window.showTopcuzToast(message,type);return;}const e=$("sysMessage");e.hidden=false;e.textContent=message;}
 function configureAutoRefresh(seconds){
  if(refreshTimer!==null){window.clearInterval(refreshTimer);refreshTimer=null;}
  const interval=Number(seconds);
  if(!Number.isFinite(interval)||![0,60,180,300].includes(interval)||interval===0)return;
  refreshTimer=window.setInterval(async()=>{
   if(document.visibilityState!=="visible"||refreshRunning)return;
   refreshRunning=true;
   try{
    if(typeof refreshAll==="function")await refreshAll();
    await health();
   }catch(error){say("Automatic refresh encountered an error: "+(error.message||"Unknown error"));}
   finally{refreshRunning=false;}
  },interval*1000);
 }
 async function load(){
  staff=await topcuzRequireStaff(["manager","owner"]);
  if(!staff)return;
  $("sysSession").textContent=staff.role==="owner"?"Owner":"Manager";
  const result=await db.from("system_settings").select("setting_key,setting_value");
  if(result.error){say("Could not load saved system settings: "+result.error.message);return;}
  const values=Object.fromEntries((result.data||[]).map(item=>[item.setting_key,item.setting_value||{}]));
  const business=values.business_profile||{},preferences=values.pos_preferences||{},inventory=values.inventory_alerts||{};
  $("sysBusinessName").value=business.name||"TopCuz Pub";
  $("sysPhone").value=business.phone||"";
  $("sysAddress").value=business.address||"";
  $("sysReceiptFooter").value=preferences.receipt_footer||"";
  $("sysRefresh").value=String(preferences.refresh_seconds??0);
  $("sysLowStock").value=String(inventory.default_threshold??5);
  configureAutoRefresh(preferences.refresh_seconds??0);
 }
 async function save(key,value){
  if(!staff){try{await load();}catch(error){say("Management session could not be verified: "+error.message);return;}}
  if(!staff)return;
  const result=await db.from("system_settings").upsert({setting_key:key,setting_value:value,updated_by:staff.user.id},{onConflict:"setting_key"});
  if(result.error){say("Could not save settings: "+result.error.message);return;}
  if(key==="pos_preferences")configureAutoRefresh(value.refresh_seconds);
  say("Settings saved and recorded in the audit trail.");
 }
 $("sysSaveBusiness").onclick=()=>save("business_profile",{name:$("sysBusinessName").value.trim(),phone:$("sysPhone").value.trim(),address:$("sysAddress").value.trim()});
 $("sysSavePos").onclick=()=>save("pos_preferences",{receipt_footer:$("sysReceiptFooter").value.trim(),refresh_seconds:Number($("sysRefresh").value),currency:"NAD",timezone:"Africa/Windhoek"});
 $("sysSaveInventory").onclick=()=>{const value=Number($("sysLowStock").value);if(!Number.isFinite(value)||value<0||value>1000000){say("Enter a valid threshold between 0 and 1,000,000.");return;}save("inventory_alerts",{default_threshold:value});};
 async function health(){
  if(healthRunning)return;
  healthRunning=true;
  const list=$("sysHealthDetails");list.textContent="";
  try{
   const since=new Date(Date.now()-7*86400000).toISOString();
   const [session,menu,sales,audit]=await Promise.all([
    db.auth.getUser(),
    db.from("menu_items").select("id",{count:"exact",head:true}),
    db.from("pos_sales").select("id",{count:"exact",head:true}).gte("created_at",since),
    db.from("pos_audit").select("id",{count:"exact",head:true})
   ]);
   const checks=[
    ["Authentication session",!session.error&&!!session.data?.user,session.error?.message||"Session verified"],
    ["Menu database access",!menu.error,menu.error?.message||(String(menu.count??0)+" menu records")],
    ["Sales reporting access",!sales.error,sales.error?.message||(String(sales.count??0)+" recent sales records")],
    ["Audit trail access",!audit.error,audit.error?.message||(String(audit.count??0)+" audit records")]
   ];
   $("sysDb").textContent=checks.every(check=>check[1])?"Connected":"Needs review";
   $("sysMenu").textContent=menu.error?"Unavailable":String(menu.count??0);
   $("sysSales").textContent=sales.error?"Unavailable":String(sales.count??0);
   checks.forEach(check=>{const item=document.createElement("li");item.textContent=(check[1]?"✓ ":"⚠ ")+check[0]+" — "+check[2];list.appendChild(item);});
  }catch(error){const item=document.createElement("li");item.textContent="⚠ Health check failed — "+(error.message||"Unknown error");list.appendChild(item);$("sysDb").textContent="Needs review";}
  finally{healthRunning=false;}
 }
 $("sysRunHealth").onclick=health;
 $("sysRefreshAll").onclick=async()=>{try{if(typeof refreshAll==="function")await refreshAll();await health();}catch(error){say("Dashboard refresh failed: "+(error.message||"Unknown error"));}};
 load().then(health).catch(error=>say("System settings could not load: "+(error.message||"Unknown error")));
})();