/* Premium operational command centre. Uses only existing dashboard data and existing authorised routes. */
(()=>{
 "use strict";
 const $=id=>document.getElementById(id);
 const countRows=id=>{const body=$(id);if(!body)return 0;return [...body.querySelectorAll("tr")].filter(r=>!/(No .*|No records|No sales|No outstanding)/i.test(r.textContent.trim())).length};
 const go=tab=>{const b=document.querySelector('[data-tab="'+tab+'"]');if(b)b.click();};
 const shell=document.createElement("section");shell.className="command-centre";shell.id="commandCentre";shell.setAttribute("aria-label","Daily management command centre");
 shell.innerHTML='<article class="command-hero"><div class="command-kicker">TopCuz Pub · Executive operations</div><div class="command-title">Good service. Clear numbers. Full control.</div><div class="command-copy">Your daily management desk brings sales, staff, cash control and stock exceptions into one decisive view. Choose a task to go straight to its authorised workflow.</div><div class="command-meta"><span class="command-chip" id="commandDate">Windhoek business day</span><span class="command-chip">NAD · N$</span><span class="command-chip">Live Supabase records</span></div><div class="command-actions"><button type="button" data-go="cash">Cash control <span>Cash drops & shift cash-ups</span></button><button type="button" data-go="credit">Credit follow-up <span>Outstanding customer balances</span></button><button type="button" data-go="menu">Stock & menu <span>Availability and reorder signals</span></button><button type="button" data-go="staff">Staff access <span>Invitations, roles and status</span></button></div></article><aside class="command-tasks"><div class="section-eyebrow">Management priorities</div><h3>Today\'s action queue</h3><div class="task-list" id="commandTasks"><div class="task-row"><div><strong>Loading operational checks</strong><small>Waiting for authorised dashboard data</small></div><span class="task-count">—</span></div></div><p class="subtle" style="font-size:10px;line-height:1.5;margin:12px 0 0">Counts are derived from the existing dashboard tables. Review each record before taking action; this panel does not approve or change transactions.</p></aside>';
 const metrics=document.querySelector(".wrap>.grid");if(metrics)metrics.insertAdjacentElement("afterend",shell);
 shell.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.go)));
 const date=$("commandDate");if(date)date.textContent=new Intl.DateTimeFormat("en-NA",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"Africa/Windhoek"}).format(new Date())+" · Windhoek";
 function update(){
  const low=countRows("lowStockList"),credit=countRows("creditRows"),eft=countRows("eftRows"),cashups=countRows("upRows"),sales=countRows("salesRows");
  const tasks=[
   {name:"Low-stock exceptions",hint:low?"Check quantities and thresholds":"No low-stock rows currently shown",n:low,tab:"menu"},
   {name:"Outstanding credit accounts",hint:credit?"Review balances and follow-up":"No outstanding balances shown",n:credit,tab:"credit"},
   {name:"Cash-up records to review",hint:cashups?"Inspect variances and explanations":"No cash-up records returned",n:cashups,tab:"cash"},
   {name:"EFT records & receipts",hint:eft?"Verify references and supporting receipts":"No EFT records returned",n:eft,tab:"eft"}
  ];
  const target=$("commandTasks");if(!target)return;
  target.innerHTML=tasks.map(t=>'<div class="task-row"><div><strong>'+t.name+'</strong><small>'+t.hint+'</small></div><span class="task-count">'+t.n+'</span><button type="button" data-task="'+t.tab+'">Open</button></div>').join("")+'<div class="task-row"><div><strong>Sales recorded</strong><small>Current filtered sales table</small></div><span class="task-count">'+sales+'</span></div>';
  target.querySelectorAll("[data-task]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.task)));
 }
 const watched=["lowStockList","creditRows","eftRows","upRows","salesRows"];
 const observer=new MutationObserver(update);
 watched.forEach(id=>{const el=$(id);if(el)observer.observe(el,{childList:true,subtree:true,characterData:true});});
 update();
})();

// Load the manager-only photo import controls after the dashboard markup exists.
const menuPhotoImportScript = document.createElement("script");
menuPhotoImportScript.src = "./menu-photo-import.js";
menuPhotoImportScript.defer = true;
document.head.appendChild(menuPhotoImportScript);
