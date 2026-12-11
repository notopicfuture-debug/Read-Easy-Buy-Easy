import { supabase } from "./shared/supabase.js";
const $=id=>document.getElementById(id);

// Theme switch: light is the default; the selection is remembered on this device.
const themeToggle=$("themeToggle");
function applyAdminTheme(theme){const next=theme==="dark"?"dark":"light";document.body.dataset.theme=next;themeToggle.textContent=next==="light"?"☾ Dark":"☀ Light";themeToggle.setAttribute("aria-label",next==="light"?"Switch to dark theme":"Switch to light theme");try{localStorage.setItem("reb-theme",next)}catch{}}
let savedAdminTheme="dark";try{savedAdminTheme=localStorage.getItem("reb-theme")||"dark"}catch{}
applyAdminTheme(savedAdminTheme);
themeToggle.addEventListener("click",()=>applyAdminTheme(document.body.dataset.theme==="light"?"dark":"light"));
let currentUser=null;
let currentAdminRole=null;
const ADMIN_ROLE_LABELS={owner:"Owner / Super Admin",user_management_admin:"User Management Admin",content_admin:"Content Admin",finance_admin:"Finance Admin",support_admin:"Support Admin",analytics_admin:"Analytics Admin"};

function showAdminAvatar(){
 const host=document.querySelector(".top .row");
 if(!host||document.getElementById("adminProfileAvatar"))return;
 const url=currentUser?.user_metadata?.avatar_url||currentUser?.user_metadata?.picture||"";
 const avatar=url?document.createElement("img"):document.createElement("div");
 avatar.id="adminProfileAvatar";avatar.className=url?"admin-profile-avatar":"admin-profile-fallback";
 if(url){avatar.src=url;avatar.alt="";avatar.referrerPolicy="no-referrer"}else avatar.textContent="A";
 avatar.title="Admin profile";host.insertBefore(avatar,host.querySelector("#signOut")||null);
}

function status(id,msg){$(id).textContent=msg||""}
function safe(tag,text,className){const n=document.createElement(tag);n.textContent=text??"—";if(className)n.className=className;return n}
$("login").addEventListener("click",async()=>{status("authStatus","Opening Google sign-in…");const {error}=await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:location.href.split("#")[0],queryParams:{prompt:"select_account"}}});if(error)status("authStatus","Login error: "+error.message)});
$("signOut").addEventListener("click",async()=>{await supabase.auth.signOut();location.reload()});
$("copyUid").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(currentUser.id);status("deniedStatus","User ID copied.")}catch{status("deniedStatus","Copy failed. Select and copy the ID manually.")}});
async function start(){
 const {data:{session},error}=await supabase.auth.getSession();
 if(error){status("authStatus",error.message);return}
 if(!session?.user){$("authPanel").classList.remove("hidden");return}
 currentUser=session.user;showAdminAvatar();$("signOut").classList.remove("hidden");$("authPanel").classList.add("hidden");
 const {data:role,error:checkError}=await supabase.rpc("get_my_admin_role");
 if(checkError){$("denied").classList.remove("hidden");$("myUid").textContent=currentUser.id;status("deniedStatus","Admin verification failed: "+checkError.message);return}
 if(!role){$("denied").classList.remove("hidden");$("myUid").textContent=currentUser.id;return}
 currentAdminRole=role;
 $("dashboard").classList.remove("hidden");$("adminEmail").textContent=currentUser.email||"Owner account";
 $("adminRoleLabel").textContent=ADMIN_ROLE_LABELS[role]||role;
 applyRoleUI();
 if(role==="owner"){await loadApplications();await loadAnnouncementPosts();}
 $("securityEmail").textContent="Verified";
 activateTab(role==="owner"?"overview":({user_management_admin:"users",content_admin:"content",finance_admin:"finance",support_admin:"reports",analytics_admin:"overview"}[role]||"overview"));
}
async function loadApplications(){
 status("appStatus","Loading applications…");$("applications").replaceChildren();
 const {data,error}=await supabase.from("monetization_applications").select("id,user_id,connector_count_at_apply,copyright_clear,two_factor_verified,status,created_at,admin_note").order("created_at",{ascending:false}).limit(100);
 if(error){status("appStatus","Could not load applications: "+error.message);return}
 if(!data?.length){status("appStatus","No applications yet.");return}
 status("appStatus",data.length+" applications");
 for(const item of data){const card=document.createElement("article");card.className="app-row";
  const head=document.createElement("div");head.className="row";head.append(safe("strong",item.status));const pill=safe("span",item.status,"pill");head.append(pill);
  const details=document.createElement("div");details.className="muted";details.textContent="User ID: "+item.user_id+" · Connectors at apply: "+item.connector_count_at_apply+" · Copyright clear: "+item.copyright_clear+" · Two-step: "+item.two_factor_verified;
  card.append(head,details);if(item.admin_note)card.append(safe("p","Admin note: "+item.admin_note,"muted"));$("applications").append(card);
 }
}
$("refreshApps").addEventListener("click",loadApplications);
$("searchUser").addEventListener("click",async()=>{
 const id=$("userIdInput").value.trim();$("userResult").replaceChildren();
 if(!id){status("userStatus","Enter a User ID.");return}
 status("userStatus","Searching…");$("searchUser").disabled=true;
 try{
  const {data:profile,error:pErr}=await supabase.from("public_profiles").select("id,display_name,avatar_url,bio,created_at").eq("id",id).maybeSingle();
  if(pErr)throw pErr;if(!profile){status("userStatus","No public profile found for this User ID.");return}
  const card=document.createElement("div");card.className="result";card.append(safe("h3",profile.display_name||"Unnamed user"));
  for(const [k,v] of [["User ID",profile.id],["Display name",profile.display_name],["Bio",profile.bio],["Created",profile.created_at]]){const line=document.createElement("div");line.className="kv";line.append(safe("span",k),safe("strong",v));card.append(line)}
  if(profile.avatar_url){const img=document.createElement("img");img.src=profile.avatar_url;img.alt="Profile avatar";img.width=64;img.height=64;img.style.cssText="border-radius:50%;object-fit:cover;margin-top:8px";card.append(img)}
  const {data:page,error:cErr}=await supabase.from("creator_pages").select("user_id,page_name,handle,bio,status").eq("user_id",id).maybeSingle();
  const creator=document.createElement("div");creator.className="result";creator.append(safe("h3","Creator Page"));
  if(cErr)creator.append(safe("p",cErr.message,"muted"));else if(page){for(const [k,v] of [["Page name",page.page_name],["Handle",page.handle],["Status",page.status],["Bio",page.bio]]){const line=document.createElement("div");line.className="kv";line.append(safe("span",k),safe("strong",v));creator.append(line)}}else creator.append(safe("p","No Creator Page found for this user.","muted"));
  $("userResult").append(card,creator);status("userStatus","User found.");
 }catch(e){status("userStatus","Could not load data: "+e.message)}
 finally{$("searchUser").disabled=false}
});

const adminTables={
 users:["id","display_name","bio","created_at","last_active"],
 content:["id","title","content_type","owner_id","status","view_count","created_at"],
 reports:["id","reason","details","reporter_id","reported_user_id","content_id","status","created_at"],
 purchases:["id","buyer_id","seller_id","amount_gross","currency","status","created_at"],
 payouts:["id","user_id","amount","currency","status","requested_at"],
 wallets:["user_id","currency","available_balance","pending_balance","updated_at"],
 categories:["id","name","slug","content_group","is_active","sort_order"],
 audit:["action_type","target_user_id","content_id","reason","admin_id","created_at"]
};
function makeTable(target,rows,columns,actions){const host=$(target);host.replaceChildren();if(!rows?.length){host.append(safe("p","No records found.","muted"));return}
 const wrap=document.createElement("div");wrap.className="table-wrap";const table=document.createElement("table");table.className="admin-table";const thead=document.createElement("thead"),hr=document.createElement("tr");
 for(const c of columns)hr.append(safe("th",c));if(actions)hr.append(safe("th","Action"));thead.append(hr);table.append(thead);
 const body=document.createElement("tbody");for(const item of rows){const tr=document.createElement("tr");for(const c of columns){let v=item[c];if(v&&typeof v==="object")v=JSON.stringify(v);tr.append(safe("td",v==null?"—":String(v)))}
 if(actions){const td=document.createElement("td"),box=document.createElement("div");box.className="admin-actions";actions(item,box);td.append(box);tr.append(td)}body.append(tr)}table.append(body);wrap.append(table);host.append(wrap)}
async function countRows(table,query){const {count,error}=await supabase.from(table).select("*",{count:"exact",head:true});if(error)throw new Error(table+": "+error.message);return count||0}
async function loadOverview(){status("overviewStatus","Loading…");try{const now=new Date(),today=new Date();today.setHours(0,0,0,0);const activeCount=async since=>{const {count,error}=await supabase.from("user_activity").select("user_id",{count:"exact",head:true}).gte("last_seen_at",since.toISOString());if(error)throw error;return count||0};let values=[];if(currentAdminRole==="analytics_admin"){const [activeNow,activeToday,activeWeek,views,content]=await Promise.all([activeCount(new Date(now.getTime()-5*60*1000)),activeCount(today),activeCount(new Date(now.getTime()-7*24*60*60*1000)),countRows("views"),countRows("contents")]);values=[["Active Now",activeNow],["Active Today",activeToday],["Active This Week",activeWeek],["Content Views",views],["Published Content",content]];}else{const [users,content,reports,monetized,activeNow,activeToday,activeWeek]=await Promise.all([countRows("public_profiles"),countRows("contents"),countRows("reports"),supabase.from("monetization_applications").select("user_id").eq("status","approved"),activeCount(new Date(now.getTime()-5*60*1000)),activeCount(today),activeCount(new Date(now.getTime()-7*24*60*60*1000))]);if(monetized.error)throw monetized.error;const paid=await supabase.from("purchases").select("id",{count:"exact",head:true}).eq("status","paid");if(paid.error)throw paid.error;const monetizedCreators=new Set((monetized.data||[]).map(x=>x.user_id)).size;values=[["Total Users",users],["Active Now",activeNow],["Active Today",activeToday],["Active This Week",activeWeek],["Monetized Creators",monetizedCreators],["Content",content],["Open Reports",reports],["Paid Purchases",paid.count||0]];}const host=$("overviewMetrics");host.replaceChildren();for(const [label,value] of values){const card=document.createElement("div");card.className="stat";card.append(safe("small",label),safe("strong",String(value)));host.append(card)}status("overviewStatus",currentAdminRole==="analytics_admin"?"Analytics overview updated.":"Overview updated. Active Now = last 5 minutes; Active Today = since local midnight; Active This Week = rolling 7 days.")}catch(e){status("overviewStatus","Overview error: "+e.message)}}
async function loadUsers(){status("usersStatus","Loading users…");try{const q=$("directorySearch").value.trim();let req=supabase.from("public_profiles").select("id,display_name,bio,created_at").order("created_at",{ascending:false}).limit(100);if(q)req=req.or("display_name.ilike.%"+q+"%,id.eq."+q);const {data,error}=await req;if(error)throw error;const rows=data||[],ids=rows.map(x=>x.id);let activityByUser={};if(ids.length){const {data:activity,error:activityError}=await supabase.from("user_activity").select("user_id,last_seen_at").in("user_id",ids);if(activityError)throw activityError;(activity||[]).forEach(x=>activityByUser[x.user_id]=x.last_seen_at)}const enriched=rows.map(x=>({...x,last_active:activityByUser[x.id]?new Date(activityByUser[x.id]).toLocaleString():"Never recorded"}));makeTable("usersTable",enriched,adminTables.users);status("usersStatus",rows.length+" users shown (max 100). Last Active is based on the latest recorded page activity.")}catch(e){status("usersStatus","Could not load users: "+e.message)}}
async function loadContent(){status("contentStatus","Loading content…");try{const q=$("contentSearch").value.trim();let req=supabase.from("contents").select("id,title,content_type,owner_id,status,view_count,created_at").order("created_at",{ascending:false}).limit(100);if(q)req=req.or("title.ilike.%"+q+"%,owner_id.eq."+q);const {data,error}=await req;if(error)throw error;makeTable("contentTable",data,adminTables.content,(item,box)=>{for(const [label,next] of [["Block","blocked"],["Publish","published"],["Remove","removed"]]){const b=safe("button",label);b.className="secondary";b.addEventListener("click",()=>changeContent(item,next));box.append(b)}});status("contentStatus",(data?.length||0)+" content items shown.")}catch(e){status("contentStatus","Could not load content: "+e.message)}}
async function changeContent(item,next){if(!confirm("Set content status to "+next+" ?"))return;const {error}=await supabase.from("contents").update({status:next}).eq("id",item.id);if(error){status("contentStatus","Update failed: "+error.message);return}status("contentStatus","Content status set to "+next+" .");await loadContent()}
async function loadReports(){status("reportsStatus","Loading reports…");try{const {data,error}=await supabase.from("reports").select("id,reason,details,reporter_id,reported_user_id,content_id,status,created_at").order("created_at",{ascending:false}).limit(100);if(error)throw error;makeTable("reportsTable",data,adminTables.reports,(item,box)=>{for(const [label,next] of [["Review","reviewing"],["Resolve","resolved"],["Dismiss","dismissed"]]){const b=safe("button",label);b.className="secondary";b.addEventListener("click",()=>changeReport(item,next));box.append(b)}});status("reportsStatus",(data?.length||0)+" reports shown.")}catch(e){status("reportsStatus","Could not load reports: "+e.message)}}
async function changeReport(item,next){const {error}=await supabase.from("reports").update({status:next,reviewed_by:currentUser.id,reviewed_at:new Date().toISOString()}).eq("id",item.id);if(error){status("reportsStatus","Could not update report: "+error.message);return}status("reportsStatus","Report updated: "+next);await loadReports()}

let countryPolicyRows=[];
const policyCurrencyDefaults={BD:"BDT",IN:"INR",PK:"PKR",LK:"LKR",NP:"NPR",US:"USD",GB:"GBP",CA:"CAD",AU:"AUD",EU:"EUR",DE:"EUR",FR:"EUR",ES:"EUR",IT:"EUR",NL:"EUR",AE:"AED",SA:"SAR",SG:"SGD",MY:"MYR",ID:"IDR",NG:"NGN",ZA:"ZAR",BR:"BRL",JP:"JPY",TR:"TRY"};
function fillCountryPolicyForm(row){
 const country=$("countryPolicyCountry").value;
 const p=row||countryPolicyRows.find(x=>x.country_code===country)||{};
 $("countryPolicyCurrency").value=p.currency||policyCurrencyDefaults[country]||"";
 $("countryPolicyMinimum").value=p.minimum_withdrawal==null?"":String(p.minimum_withdrawal);
 $("countryCheckoutEnabled").checked=!!p.checkout_enabled;
 $("countryCheckoutCard").checked=!!p.checkout_card_enabled;
 $("countryCheckoutBank").checked=!!p.checkout_bank_enabled;
 $("countryCheckoutLocal").checked=!!p.checkout_local_enabled;
 $("countryPayoutEnabled").checked=!!p.payout_enabled;
 $("countryPayoutBank").checked=!!p.payout_bank_enabled;
 $("countryPayoutLocal").checked=!!p.payout_local_enabled;
}
async function loadCountryPolicies(){
 status("countryPolicyStatus","Loading country rules…");
 try{
  const {data,error}=await supabase.from("country_finance_policies").select("*").order("country_code");
  if(error)throw error;
  countryPolicyRows=data||[];
  makeTable("countryPolicyTable",countryPolicyRows,["country_code","currency","minimum_withdrawal","checkout_card_enabled","checkout_bank_enabled","checkout_local_enabled","payout_bank_enabled","payout_local_enabled"],(item,box)=>{
   const b=safe("button","Edit");b.className="secondary";b.addEventListener("click",()=>{$("countryPolicyCountry").value=item.country_code;fillCountryPolicyForm(item)});box.append(b);
  });
  fillCountryPolicyForm();
  status("countryPolicyStatus",countryPolicyRows.length+" country rules loaded. Foreign minimums left blank are intentionally blocked until configured.");
 }catch(e){status("countryPolicyStatus","Could not load country rules: "+e.message)}
}
async function saveCountryPolicy(){
 status("countryPolicyStatus","Saving country rules…");
 const country=$("countryPolicyCountry").value.trim().toUpperCase();
 const currency=$("countryPolicyCurrency").value.trim().toUpperCase();
 const minRaw=$("countryPolicyMinimum").value.trim();
 const minimum=minRaw===""?null:Number(minRaw);
 if(!/^[A-Z]{2}$/.test(country)){status("countryPolicyStatus","Enter a valid two-letter ISO country code.");return}
 if(!/^[A-Z]{3}$/.test(currency)){status("countryPolicyStatus","Enter a valid three-letter currency code.");return}
 if(minimum!==null&&(!Number.isFinite(minimum)||minimum<0)){status("countryPolicyStatus","Minimum withdrawal must be zero or greater.");return}
 const row={
  country_code:country,currency,minimum_withdrawal:minimum,
  checkout_enabled:$("countryCheckoutEnabled").checked,
  checkout_card_enabled:$("countryCheckoutCard").checked,
  checkout_bank_enabled:$("countryCheckoutBank").checked,
  checkout_local_enabled:$("countryCheckoutLocal").checked,
  payout_enabled:$("countryPayoutEnabled").checked,
  payout_bank_enabled:$("countryPayoutBank").checked,
  payout_local_enabled:$("countryPayoutLocal").checked,
  updated_by:currentUser.id,updated_at:new Date().toISOString()
 };
 if(row.payout_enabled&&minimum===null){status("countryPolicyStatus","Set a minimum withdrawal amount before enabling withdrawals.");return}
 if(country!=="BD"&&(row.checkout_bank_enabled||row.checkout_local_enabled||row.payout_local_enabled)){
  status("countryPolicyStatus","Outside Bangladesh, only card checkout and bank-account withdrawals are allowed.");return;
 }
 if(country==="BD"&&currency!=="BDT"){status("countryPolicyStatus","Bangladesh must use BDT.");return}
 try{
  const {error}=await supabase.from("country_finance_policies").upsert(row,{onConflict:"country_code"});
  if(error)throw error;
  status("countryPolicyStatus","Country rules saved securely.");
  await loadCountryPolicies();
 }catch(e){status("countryPolicyStatus","Save failed: "+e.message)}
}
$("countryPolicyCountry")?.addEventListener("change",()=>fillCountryPolicyForm());
$("saveCountryPolicy")?.addEventListener("click",saveCountryPolicy);
$("refreshCountryPolicies")?.addEventListener("click",loadCountryPolicies);

async function loadFinance(){
 status("financeStatus","Loading finance data…");
 try{
  const [purchases,legacyPayouts,productPayouts,globalPayouts,legacyWallets,productWallets,globalWallets,ads,refunds]=await Promise.all([
   supabase.from("purchases").select("id,buyer_id,seller_id,amount_gross,currency,status,created_at").order("created_at",{ascending:false}).limit(50),
   supabase.from("payouts").select("id,user_id,amount,currency,status,requested_at").order("requested_at",{ascending:false}).limit(50),
   supabase.from("product_payout_requests").select("id,user_id,amount,currency,status,requested_at,country_code,payout_profile_id").order("requested_at",{ascending:false}).limit(50),
   supabase.from("global_payout_requests").select("id,user_id,amount,currency,status,created_at,payout_profile_id").order("created_at",{ascending:false}).limit(50),
   supabase.from("wallet_accounts").select("user_id,currency,available_balance,pending_balance,updated_at").order("updated_at",{ascending:false}).limit(50),
   supabase.from("product_sales_wallets").select("user_id,currency,available_balance,pending_balance,updated_at").order("updated_at",{ascending:false}).limit(50),
   supabase.from("global_seller_wallets").select("user_id,currency,available_balance,pending_balance,updated_at").order("updated_at",{ascending:false}).limit(50),
   supabase.from("ad_earnings").select("creator_amount,currency").limit(1000),
   supabase.from("refunds").select("id,status,amount,currency").limit(100)
  ]);
  for(const r of [purchases,legacyPayouts,productPayouts,globalPayouts,legacyWallets,productWallets,globalWallets,ads,refunds])if(r.error)throw r.error;
  const payoutRows=[
   ...(legacyPayouts.data||[]),
   ...(productPayouts.data||[]).map(x=>({...x,requested_at:x.requested_at||null})),
   ...(globalPayouts.data||[]).map(x=>({...x,requested_at:x.created_at,country_code:"International"}))
  ].sort((a,b)=>new Date(b.requested_at||0)-new Date(a.requested_at||0)).slice(0,100);
  const walletRows=[...(legacyWallets.data||[]),...(productWallets.data||[]),...(globalWallets.data||[])];
  const metrics=[
   ["Purchase records",purchases.data?.length||0],
   ["Payout requests",payoutRows.length],
   ["Wallet accounts",walletRows.length],
   ["Ad earning rows",ads.data?.length||0]
  ];
  const host=$("financeMetrics");host.replaceChildren();
  for(const [label,value] of metrics){const c=document.createElement("div");c.className="stat";c.append(safe("small",label),safe("strong",String(value)));host.append(c)}
  makeTable("purchasesTable",purchases.data,adminTables.purchases);
  makeTable("payoutsTable",payoutRows,adminTables.payouts);
  makeTable("walletTable",walletRows,adminTables.wallets);
  status("financeStatus","Loaded product-sales and global payout requests, seller wallets, purchases and ad earnings. Refund records: "+(refunds.data?.length||0));
  await loadCountryPolicies();
 }catch(e){status("financeStatus","Could not load finance data: "+e.message)}
}
let loadedSettings=[];
async function loadSettings(){
 status("settingsStatus","Loading settings…");
 try{
  const {data,error}=await supabase.from("app_settings").select("key,value,description").order("key");if(error)throw error;
  loadedSettings=data||[];const host=$("settingsFields");host.replaceChildren();
  const settingLabels={
   ad_min_connectors:"Minimum Connectors for Ads",
   ad_share_creator:"Creator share — general video ads (%)",
   ad_share_platform:"Platform share — general video ads (%)",
   ad_share_shorts_creator:"Creator share — Shorts ads (%)",
   ad_share_shorts_platform:"Platform share — Shorts ads (%)",
   commission_book_course:"Platform commission — Book / Course sales (%)",
   commission_digital_product:"Platform commission — Digital Product sales (%)",
   minimum_withdrawal_amount:"Minimum Withdrawal",
   gateway_fee_deduction_source:"Payment gateway fee policy"
  };
  for(const item of loadedSettings){
   const label=document.createElement("label");
   label.textContent=(settingLabels[item.key]||item.key)+(item.description?" · "+item.description:"");
   const input=document.createElement("input");input.dataset.settingKey=item.key;
   input.value=item.value===null?"":typeof item.value==="string"?item.value:JSON.stringify(item.value);
   if(item.key.startsWith("ad_share_")||item.key.startsWith("commission_")){input.type="number";input.min="0";input.max="100";input.step="0.01";input.placeholder=item.key.includes("shorts")?"Not configured": "0–100";}
   if(item.key==="gateway_fee_deduction_source"){input.readOnly=true;input.value="Platform share only (seller share protected)";}
   label.append(input);host.append(label);
  }
  status("settingsStatus",loadedSettings.length+" settings loaded. Shorts monetization remains disabled until both Shorts shares are configured and total 100%.");
 }catch(e){status("settingsStatus","Could not load settings: "+e.message)}
}
async function saveSettings(){
 status("settingsStatus","Saving…");
 try{
  const inputs=[...$("settingsFields").querySelectorAll("input")],values={};
  for(const input of inputs){
   const key=input.dataset.settingKey;
   if(key==="gateway_fee_deduction_source")continue;
   if(input.value.trim()===""){values[key]=key.startsWith("ad_share_shorts_")?null:null;continue;}
   let value;try{value=JSON.parse(input.value)}catch{value=input.value}
   values[key]=value;
  }
  const connectors=Number(values.ad_min_connectors);
  if(!Number.isInteger(connectors)||connectors<0)throw new Error("Minimum Connectors must be a whole number of 0 or more.");
  const pct=(key)=>Number(values[key]);
  const validPct=(n)=>Number.isFinite(n)&&n>=0&&n<=100;
  const creator=pct("ad_share_creator"),platform=pct("ad_share_platform");
  if(!validPct(creator)||!validPct(platform)||Math.abs(creator+platform-100)>0.000001)throw new Error("General video ad shares must total exactly 100%.");
  const shortsCreator=values.ad_share_shorts_creator,shortsPlatform=values.ad_share_shorts_platform;
  const shortsUnset=shortsCreator===null&&shortsPlatform===null;
  if(!shortsUnset){
   if(!validPct(Number(shortsCreator))||!validPct(Number(shortsPlatform))||Math.abs(Number(shortsCreator)+Number(shortsPlatform)-100)>0.000001)
    throw new Error("Shorts shares must both be blank (not configured) or total exactly 100%.");
  }
  for(const key of ["commission_book_course","commission_digital_product"]){
   if(!validPct(Number(values[key])))throw new Error(key+" must be between 0 and 100.");
  }
  const {error:saveError}=await supabase.rpc("admin_update_monetization_settings",{p_settings:values});
  if(saveError)throw saveError;
  status("settingsStatus",shortsUnset?"Settings saved atomically. Shorts ad monetization is still disabled until a split is set.":"Settings saved atomically. New transactions will use the saved rates.");
  await loadSettings();
 }catch(e){status("settingsStatus","Could not save settings: "+e.message)}
}
async function loadCategories(){status("categoriesStatus","Loading categories…");try{const {data,error}=await supabase.from("categories").select("id,name,slug,content_group,is_active,sort_order").order("sort_order");if(error)throw error;makeTable("categoriesTable",data,adminTables.categories,(item,box)=>{const b=safe("button",item.is_active?"Deactivate":"Activate");b.className="secondary";b.addEventListener("click",async()=>{const {error}=await supabase.from("categories").update({is_active:!item.is_active}).eq("id",item.id);if(error){status("categoriesStatus",error.message);return}await loadCategories()});box.append(b)});status("categoriesStatus",(data?.length||0)+" categories.")}catch(e){status("categoriesStatus","Could not load categories: "+e.message)}}
async function loadAdminRequests(){
 status("adminRequestsStatus","Loading admin requests…");
 try{
  const {data,error}=await supabase.from("admin_access_requests").select("id,requester_email,requester_id,status,created_at").eq("status","pending").order("created_at",{ascending:false});
  if(error)throw error;
  makeTable("adminRequestsTable",data,["requester_id","created_at"],(item,box)=>{
   const roleSelect=document.createElement("select");
   roleSelect.style.cssText="max-width:190px;padding:8px;border-radius:9px;background:#0d1a2a;color:var(--text);border:1px solid var(--line)";
   for(const [value,label] of Object.entries(ADMIN_ROLE_LABELS)){if(value==="owner")continue;const opt=document.createElement("option");opt.value=value;opt.textContent=label;roleSelect.append(opt)}
   box.append(roleSelect);
   for(const [label,approve] of [["Approve",true],["Reject",false]]){
    const b=safe("button",label);b.className="secondary";
    b.addEventListener("click",async()=>{
     if(!confirm((approve?"Approve as "+roleSelect.options[roleSelect.selectedIndex].text:"Reject this admin request")+" ?"))return;
     b.disabled=true;
     const {error}=await supabase.rpc("review_admin_access_request",{p_request_id:item.id,p_approve:approve,p_role:roleSelect.value});
     if(error){status("adminRequestsStatus","Update failed: "+error.message);b.disabled=false;return;}
     status("adminRequestsStatus",approve?"Admin access approved.":"Request rejected.");
     await loadAdminRequests();
    });
    box.append(b);
   }
  });
  status("adminRequestsStatus",(data?.length||0)+" pending requests.");
 }catch(e){status("adminRequestsStatus","Could not load requests: "+e.message)}
}
async function loadAdminDirectory(){
 status("adminDirectoryStatus","Loading admin accounts…");
 try{
  const {data,error}=await supabase.rpc("get_admin_directory");if(error)throw error;
  makeTable("adminDirectoryTable",data,["user_id","role","created_at"],(item,box)=>{
   const select=document.createElement("select");select.style.cssText="max-width:180px;padding:7px;background:#0d1a2a;color:var(--text);border:1px solid var(--line);border-radius:8px";
   for(const [value,label] of Object.entries(ADMIN_ROLE_LABELS)){if(value==="owner")continue;const o=document.createElement("option");o.value=value;o.textContent=label;select.append(o)}
   select.value=item.role;box.append(select);
   const save=safe("button","Save Role");save.className="secondary";save.addEventListener("click",async()=>{save.disabled=true;const {error}=await supabase.rpc("set_admin_role",{p_user_id:item.user_id,p_role:select.value});if(error){status("adminDirectoryStatus","Role update failed: "+error.message);save.disabled=false;return}status("adminDirectoryStatus","Admin role updated.");await loadAdminDirectory()});box.append(save);
   const remove=safe("button","Remove");remove.className="secondary";remove.addEventListener("click",async()=>{if(!confirm("Remove admin access for this account?"))return;remove.disabled=true;const {error}=await supabase.rpc("remove_admin",{p_user_id:item.user_id});if(error){status("adminDirectoryStatus","Remove failed: "+error.message);remove.disabled=false;return}await loadAdminDirectory()});box.append(remove);
  });
  status("adminDirectoryStatus",(data?.length||0)+" admin account(s).");
 }catch(e){status("adminDirectoryStatus","Could not load admin accounts: "+e.message)}
}
$("refreshAdminRequests").addEventListener("click",loadAdminRequests);
$("requestAdminAccess").addEventListener("click",async()=>{
 $("requestAdminAccess").disabled=true;status("deniedStatus","Submitting request…");
 try{
  const {error}=await supabase.rpc("request_admin_access");
  if(error)throw error;
  status("deniedStatus","Request submitted. The Owner can review it under Admin Security.");
 }catch(e){status("deniedStatus","Could not submit request: "+e.message)}
 finally{$("requestAdminAccess").disabled=false}
});
async function loadAudit(){status("auditStatus","Loading moderation log…");try{const {data,error}=await supabase.from("moderation_actions").select("action_type,target_user_id,content_id,reason,admin_id,created_at").order("created_at",{ascending:false}).limit(50);if(error)throw error;makeTable("auditTable",data,adminTables.audit);status("auditStatus",(data?.length||0)+" moderation actions.")}catch(e){status("auditStatus","Could not load moderation log: "+e.message)}}

async function loadAnalytics(){
 status("analyticsStatus","Loading analytics…");
 try{
  const [users,contents,views,purchases,reports,paid]=await Promise.all([countRows("public_profiles"),countRows("contents"),countRows("views"),countRows("purchases"),countRows("reports"),supabase.from("purchases").select("id",{count:"exact",head:true}).eq("status","paid")]);
  if(paid.error)throw paid.error;
  const values=[["Total Users",users],["Content Items",contents],["Content Views",views],["Sales Records",purchases],["Paid Purchases",paid.count||0],["Reports",reports]];
  const host=$("analyticsMetrics");host.replaceChildren();
  values.forEach(([label,value],i)=>{const c=document.createElement("div");c.className="stat";c.append(safe("small",label),safe("strong",String(value)));host.append(c)});
  const bars=$("analyticsBars");bars.replaceChildren();const max=Math.max(1,...values.slice(0,5).map(x=>x[1]));
  values.slice(0,5).forEach(([label,value])=>{const b=document.createElement("div");b.className="chart-bar";b.style.height=Math.max(5,Math.round(value/max*100))+"%";const span=safe("span",label.split(" ")[0]);b.append(span);bars.append(b)});
  status("analyticsStatus","Analytics refreshed from live database counts.");
 }catch(e){status("analyticsStatus","Analytics unavailable: "+e.message)}
}
async function loadCopyright(){
 status("copyrightStatus","Loading copyright records…");
 try{
  const {data,error}=await supabase.from("copyright_checks").select("id,content_id,uploader_id,sha256,status,matched_content_id,checked_at,created_at").order("created_at",{ascending:false}).limit(100);
  if(error)throw error;
  const rows=data||[],counts={queued:0,checking:0,clear:0,duplicate:0,failed:0,manual_review:0};rows.forEach(x=>counts[x.status]=(counts[x.status]||0)+1);
  const host=$("copyrightSummary");host.replaceChildren();
  Object.entries(counts).forEach(([k,v])=>{const c=document.createElement("article");c.className="module-card";c.append(safe("h3",k.replace("_"," ").toUpperCase()),safe("strong",String(v)));host.append(c)});
  makeTable("copyrightTable",rows,["id","content_id","uploader_id","status","matched_content_id","checked_at","created_at"]);
  status("copyrightStatus",rows.length+" copyright check records loaded. Review and enforcement actions are not enabled here yet.");
 }catch(e){status("copyrightStatus","Copyright records unavailable: "+e.message)}
}
async function loadActivity(){
 status("activityStatus","Loading activity and country analytics…");
 try{
  const [activeResult,eventsResult]=await Promise.all([
   supabase.from("user_activity").select("user_id,last_seen_at,country_code,last_page").order("last_seen_at",{ascending:false}).limit(1000),
   supabase.from("user_content_activity").select("user_id,country_code,event_type,watch_seconds,created_at").order("created_at",{ascending:false}).limit(5000)
  ]);
  if(activeResult.error)throw activeResult.error;if(eventsResult.error)throw eventsResult.error;
  const rows=activeResult.data||[],events=eventsResult.data||[],now=Date.now();
  const activeNow=rows.filter(x=>x.last_seen_at&&now-new Date(x.last_seen_at).getTime()<5*60*1000).length;
  const activeToday=rows.filter(x=>x.last_seen_at&&now-new Date(x.last_seen_at).getTime()<24*60*60*1000).length;
  const totalWatch=events.reduce((n,x)=>n+(Number(x.watch_seconds)||0),0);
  const viewCount=events.filter(x=>x.event_type==="view").length;
  const purchaseCount=events.filter(x=>x.event_type==="purchase").length;
  const host=$("activityMetrics");host.replaceChildren();
  [["Active Now (5 min)",activeNow],["Active Today (24 hr)",activeToday],["Tracked Accounts",rows.length],["Content Opens",viewCount],["Watch Time (min)",Math.round(totalWatch/60)],["Purchase Events",purchaseCount]].forEach(([l,v])=>{const c=document.createElement("div");c.className="stat";c.append(safe("small",l),safe("strong",String(v)));host.append(c)});
  makeTable("activityTable",rows.map(x=>({...x,last_seen_at:x.last_seen_at?new Date(x.last_seen_at).toLocaleString():"—",country_code:x.country_code||"Unknown",last_page:x.last_page||"—"})),["user_id","country_code","last_page","last_seen_at"]);
  const countryCounts={};for(const x of rows){const code=x.country_code||"Unknown";countryCounts[code]=(countryCounts[code]||0)+1;}
  const countryRows=Object.entries(countryCounts).map(([country,users])=>({country,users})).sort((a,b)=>b.users-a.users);
  makeTable("countryAnalyticsTable",countryRows,["country","users"]);
  const eventCountry={};for(const x of events){const code=x.country_code||"Unknown";eventCountry[code]??={country:code,views:0,purchases:0,watch_seconds:0};if(x.event_type==="view")eventCountry[code].views++;if(x.event_type==="purchase")eventCountry[code].purchases++;eventCountry[code].watch_seconds+=(Number(x.watch_seconds)||0);}
  makeTable("countryEngagementTable",Object.values(eventCountry).sort((a,b)=>b.views-a.views),["country","views","purchases","watch_seconds"]);
  status("activityStatus","Loaded up to 1,000 active accounts and 5,000 recent content events. Country is network-estimated and may be affected by VPN; watch time records video playback while the page is visible.");
 }catch(e){status("activityStatus","Activity data unavailable: "+e.message)}
}
async function loadIndividualActivity(){
 const userId=$("activityUserId")?.value?.trim();
 if(!userId){status("activityStatus","Enter a User ID first.");return;}
 status("activityStatus","Loading this user's content history…");
 try{
  const {data,error}=await supabase.from("user_content_activity").select("content_title,content_type,creator,country_code,event_type,watch_seconds,created_at").eq("user_id",userId).order("created_at",{ascending:false}).limit(200);
  if(error)throw error;
  makeTable("userActivityDetail",(data||[]).map(x=>({...x,created_at:new Date(x.created_at).toLocaleString(),country_code:x.country_code||"Unknown"})),["content_title","content_type","creator","country_code","event_type","watch_seconds","created_at"]);
  status("activityStatus",(data||[]).length+" recorded content-view events found. Only events collected after tracking was enabled are available.");
 }catch(e){status("activityStatus","Could not load user history: "+e.message);}
}
$("loadUserActivity")?.addEventListener("click",loadIndividualActivity);
$("activityUserId")?.addEventListener("keydown",e=>{if(e.key==="Enter")loadIndividualActivity();});
async function loadNotifications(){
 status("notificationsStatus","Checking admin alerts…");
 try{
  const [requests,reports,copyright]=await Promise.all([
   supabase.from("admin_access_requests").select("id,requester_id,created_at").eq("status","pending").order("created_at",{ascending:false}).limit(10),
   supabase.from("reports").select("id,reason,created_at").eq("status","open").order("created_at",{ascending:false}).limit(10),
   supabase.from("copyright_checks").select("id,content_id,status,created_at").in("status",["duplicate","manual_review","failed"]).order("created_at",{ascending:false}).limit(10)
  ]);
  for(const r of [requests,reports,copyright])if(r.error)throw r.error;
  const summary=[["Pending Admin Requests",requests.data?.length||0],["Open Reports",reports.data?.length||0],["Copyright Alerts",copyright.data?.length||0]];
  const host=$("notificationSummary");host.replaceChildren();summary.forEach(([l,v])=>{const c=document.createElement("article");c.className="module-card";c.append(safe("h3",l),safe("strong",String(v)));host.append(c)});
  const feed=$("notificationFeed");feed.replaceChildren();
  const items=[...(requests.data||[]).map(x=>({label:"New admin access request",detail:"User "+x.requester_id,time:x.created_at,kind:"Admin"})),...(reports.data||[]).map(x=>({label:"New open report",detail:x.reason,time:x.created_at,kind:"Report"})),...(copyright.data||[]).map(x=>({label:"Copyright check needs attention",detail:"Status: "+x.status+" · Content "+x.content_id,time:x.created_at,kind:"Copyright"}))].sort((a,b)=>new Date(b.time)-new Date(a.time)).slice(0,20);
  if(!items.length)feed.append(safe("p","No pending admin alerts.","muted"));
  items.forEach(x=>{const el=document.createElement("div");el.className="alert-item";el.append(safe("span","●","alert-dot"));const body=document.createElement("div");body.append(safe("strong",x.label),safe("div",x.detail,"muted"),safe("small",new Date(x.time).toLocaleString(),"muted"));el.append(body);feed.append(el)});
  status("notificationsStatus",items.length+" recent alerts aggregated from database records.");
 }catch(e){status("notificationsStatus","Could not load alerts: "+e.message)}
}
async function loadAnnouncementPosts(){
 if(currentAdminRole!=="owner"||!$("announcementPostId"))return;
 const select=$("announcementPostId"),previous=select.value;status("announcementStatus","Loading your published content…");
 try{
  const {data,error}=await supabase.from("content_posts").select("id,title,content_type,created_at").eq("user_id",currentUser.id).eq("is_published",true).order("created_at",{ascending:false}).limit(100);
  if(error)throw error;
  select.replaceChildren(new Option("No linked content",""));
  for(const post of data||[])select.add(new Option((post.content_type||"Content")+" · "+(post.title||"Untitled"),post.id));
  if(previous&&[...select.options].some(option=>option.value===previous))select.value=previous;
  status("announcementStatus",(data||[]).length+" published item(s) available to attach.");
 }catch(error){status("announcementStatus","Could not load your published content: "+error.message);}
}
async function sendAnnouncement(){
 if(currentAdminRole!=="owner")return;
 const title=$("announcementTitle").value.trim(),message=$("announcementMessage").value.trim();
 if(!title||!message){status("announcementStatus","Enter both a title and a message.");return;}
 const button=$("sendAnnouncement");button.disabled=true;status("announcementStatus","Sending in-app notifications…");
 try{
  const {data,error}=await supabase.rpc("admin_broadcast_announcement",{p_title:title,p_message:message,p_post_id:$("announcementPostId").value||null});
  if(error)throw error;
  status("announcementStatus","Announcement sent to "+Number(data||0)+" user account(s).");
  $("announcementTitle").value="";$("announcementMessage").value="";
 }catch(error){status("announcementStatus","Announcement failed: "+error.message);}
 finally{button.disabled=false;}
}
$("refreshAnnouncementPosts")?.addEventListener("click",loadAnnouncementPosts);
$("sendAnnouncement")?.addEventListener("click",sendAnnouncement);
async function loadRoles(){
 status("rolesStatus","Loading admin roles…");
 try{const {data,error}=await supabase.rpc("get_admin_directory");if(error)throw error;makeTable("rolesTable",data,["user_id","role","created_at"],(item,box)=>{
  const select=document.createElement("select");select.style.cssText="max-width:180px;padding:7px;background:#f7f9ff;color:#142044;border:1px solid #d9e4fa;border-radius:8px";
  for(const [value,label] of Object.entries(ADMIN_ROLE_LABELS)){if(value==="owner")continue;const o=document.createElement("option");o.value=value;o.textContent=label;select.append(o)}
  select.value=item.role;box.append(select);
  const save=safe("button","Save Role");save.className="secondary";save.addEventListener("click",async()=>{if(!confirm("Update this admin role?"))return;save.disabled=true;const {error}=await supabase.rpc("set_admin_role",{p_user_id:item.user_id,p_role:select.value});if(error){status("rolesStatus",error.message);save.disabled=false;return}await loadRoles()});box.append(save);
  const remove=safe("button","Remove");remove.className="secondary";remove.addEventListener("click",async()=>{if(!confirm("Remove admin access?"))return;remove.disabled=true;const {error}=await supabase.rpc("remove_admin",{p_user_id:item.user_id});if(error){status("rolesStatus",error.message);remove.disabled=false;return}await loadRoles()});box.append(remove);
 });status("rolesStatus",(data||[]).length+" admin account(s).")}catch(e){status("rolesStatus","Role directory unavailable: "+e.message)}
}
function loadSystem(){status("systemStatus","System controls are shown with their current integration status. Backup scheduling, maintenance mode and storage usage require secure server-side services.");}
function exportCurrentTable(){
 const active=document.querySelector(".admin-section:not([hidden])"),table=active?.querySelector("table");if(!table){status("systemStatus","There is no visible table to export.");return}
 const csv=[...table.rows].map(row=>[...row.cells].map(cell=>'"'+cell.innerText.replace(/"/g,'""')+'"').join(",")).join("\r\n");
 const blob=new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="read-easy-admin-export.csv";a.click();URL.revokeObjectURL(url);status("systemStatus","CSV export created.");
}
async function loadHealth(){
 status("healthStatus","Running service checks…");$("healthOverall").textContent="Checking";
 const checks=[["Public Profiles","public_profiles"],["Content Database","contents"],["Reports Database","reports"],["User Activity","user_activity"],["Copyright Checks","copyright_checks"]];
 const host=$("healthChecks");host.replaceChildren();let ok=0;
 for(const [label,table] of checks){const {error}=await supabase.from(table).select("*",{head:true,count:"exact"});const card=document.createElement("article");card.className="module-card";card.append(safe("h3",label),safe("p",error?"Connection or permission check failed":"Database query successful"),safe("span",error?"Needs Attention":"Operational","module-status"+(error?" pending":"")));host.append(card);if(!error)ok++}
 $("healthOverall").textContent=ok===checks.length?"Services responding":"Some checks need attention";
 status("healthStatus",ok+" of "+checks.length+" database checks succeeded. This is not a full uptime or performance monitor.");
}
async function runTestMode(){
 const host=$("testModeChecks");
 host.replaceChildren();
 $("testModeOverall").textContent="Checking…";
 status("testModeStatus","Running read-only checks. No user actions or data writes will be performed.");
 let passed=0,failed=0,warnings=0;
 function result(label,detail,state){
  const card=document.createElement("article");card.className="module-card";
  card.append(safe("h3",label),safe("p",detail),safe("span",state==="pass"?"Operational":state==="warning"?"Needs Attention":"Failed","module-status"+(state==="pass"?"":" pending")));
  host.append(card);
  if(state==="pass")passed++;else if(state==="warning")warnings++;else failed++;
 }
 try{
  const {data:{session},error:sessionError}=await supabase.auth.getSession();
  if(sessionError||!session?.user)result("Admin session",sessionError?.message||"No signed-in session found.","fail");
  else result("Admin session","Signed in. User ID: "+session.user.id,"pass");
  const {data:role,error:roleError}=await supabase.rpc("get_my_admin_role");
  if(roleError||role!=="owner")result("Owner authorization",roleError?.message||("Current role: "+(role||"none")+". Owner role is required."),"fail");
  else result("Owner authorization","Supabase verified the Owner / Super Admin role.","pass");
  const tables=[
   ["content_posts","Main feed posts"],["contents","Legacy content index"],["creator_pages","Creator pages"],
   ["content_likes","Likes"],["content_comments","Comments"],["content_shares","Shares"],["connections","Connectors"],
   ["watch_history","Watch history"],["saved_items","Saved items"],["user_activity","User activity"],
   ["user_content_activity","Content watch events"],["content_files","Uploaded content files"],
   ["videos","Video records"],["books","Book records"],["courses","Course records"],
   ["digital_products","Digital product records"],["categories","Database categories"]
  ];
  const checks=await Promise.all(tables.map(async ([table,label])=>{
   const {count,error}=await supabase.from(table).select("*",{head:true,count:"exact"});
   return {table,label,count,error};
  }));
  for(const item of checks){
   if(item.error)result(item.label,"Database read failed: "+item.error.message,"fail");
   else result(item.label,"Read-only query succeeded. Visible records: "+(item.count??0),"pass");
  }
  const {data:posts,error:postsError}=await supabase.from("content_posts").select("content_type,video_url,video_path").limit(500);
  if(postsError)result("Feed content types","Could not inspect content types: "+postsError.message,"fail");
  else{
   const counts={};(posts||[]).forEach(p=>{const k=p.content_type||"Unknown";counts[k]=(counts[k]||0)+1;});
   const summary=Object.entries(counts).map(([k,v])=>k+": "+v).join(" · ")||"No published feed posts found.";
   result("Feed content types",summary,posts?.length?"pass":"warning");
   const media=(posts||[]).filter(p=>["Video","Short","Course"].includes(p.content_type)&&(p.video_url||p.video_path));
   const videoItems=(posts||[]).filter(p=>["Video","Short"].includes(p.content_type));
   if(!videoItems.length)result("Video media references","No Video or Short posts are currently available to test.","warning");
   else if(media.length<videoItems.length)result("Video media references",videoItems.length+" Video/Short post(s) found; only "+media.length+" have a video URL or storage path. Playback itself is not tested here.","warning");
   else result("Video media references",media.length+" Video/Short post(s) have a URL or storage path. Actual playback still needs browser testing.","pass");
  }
 }catch(error){result("Test runner",error.message||"Unexpected test error.","fail");}
 const total=passed+failed+warnings;
 $("testModeOverall").textContent=failed?"Checks completed · "+failed+" failed":warnings?"Checks completed · "+warnings+" need attention":"All checks passed";
 status("testModeStatus",passed+" passed · "+warnings+" need attention · "+failed+" failed. Completed "+new Date().toLocaleString()+". All checks were read-only.");
}
$("refreshTestMode").addEventListener("click",runTestMode);

$("refreshAnalytics").addEventListener("click",loadAnalytics);
$("refreshCopyright").addEventListener("click",loadCopyright);
$("refreshActivity").addEventListener("click",loadActivity);
$("refreshNotifications").addEventListener("click",loadNotifications);
$("refreshRoles").addEventListener("click",loadRoles);
$("refreshSystem").addEventListener("click",loadSystem);
$("exportCurrent").addEventListener("click",exportCurrentTable);
$("refreshHealth").addEventListener("click",loadHealth);

function applyRoleUI(){
 const allowed={owner:["overview","users","content","reports","finance","analytics","copyright","activity","notifications","roles","system","health","test-mode","settings","security"],user_management_admin:["users","activity"],content_admin:["content","copyright"],finance_admin:["finance"],support_admin:["reports","notifications"],analytics_admin:["overview","analytics"]};
 const tabs=allowed[currentAdminRole]||[];
 document.querySelectorAll("[data-admin-tab]").forEach(b=>{b.hidden=!tabs.includes(b.dataset.adminTab)});
 $("ownerUserSearchPanel").hidden=currentAdminRole!=="owner";
 $("ownerMonetizationPanel").hidden=currentAdminRole!=="owner";
 if($("announcementComposer"))$("announcementComposer").hidden=currentAdminRole!=="owner";
}
function activateTab(name){const allowed={owner:["overview","users","content","reports","finance","analytics","copyright","activity","notifications","roles","system","health","test-mode","settings","security"],user_management_admin:["users","activity"],content_admin:["content","copyright"],finance_admin:["finance"],support_admin:["reports","notifications"],analytics_admin:["overview","analytics"]};if(!(allowed[currentAdminRole]||[]).includes(name))return;document.querySelectorAll("[data-admin-tab]").forEach(b=>b.classList.toggle("active",b.dataset.adminTab===name));document.querySelectorAll(".admin-section").forEach(p=>p.hidden=p.id!=="tab-"+name);if(name==="overview")loadOverview();if(name==="users"&&(currentAdminRole==="owner"||currentAdminRole==="user_management_admin"))loadUsers();if(name==="content"&&(currentAdminRole==="owner"||currentAdminRole==="content_admin"))loadContent();if(name==="reports"&&(currentAdminRole==="owner"||currentAdminRole==="support_admin"))loadReports();if(name==="finance"&&(currentAdminRole==="owner"||currentAdminRole==="finance_admin")){loadFinance();loadCountryPolicies();}if(name==="settings"&&currentAdminRole==="owner"){loadSettings();loadCategories()}if(name==="security"&&currentAdminRole==="owner"){ $("securityEmail").textContent="Verified";loadAdminRequests();loadAdminDirectory();loadAudit()}if(name==="analytics")loadAnalytics();if(name==="copyright")loadCopyright();if(name==="activity")loadActivity();if(name==="notifications")loadNotifications();if(name==="roles"&&currentAdminRole==="owner")loadRoles();if(name==="system")loadSystem();if(name==="health")loadHealth();if(name==="test-mode"&&currentAdminRole==="owner")runTestMode()}
document.querySelectorAll("[data-admin-tab]").forEach(b=>b.addEventListener("click",()=>activateTab(b.dataset.adminTab)));
$("refreshOverview").addEventListener("click",loadOverview);$("refreshUsers").addEventListener("click",loadUsers);$("searchDirectory").addEventListener("click",loadUsers);$("directorySearch").addEventListener("keydown",e=>{if(e.key==="Enter")loadUsers()});
$("refreshContent").addEventListener("click",loadContent);$("searchContent").addEventListener("click",loadContent);$("contentSearch").addEventListener("keydown",e=>{if(e.key==="Enter")loadContent()});
$("refreshReports").addEventListener("click",loadReports);$("refreshFinance").addEventListener("click",()=>{loadFinance();loadCountryPolicies()});$("refreshSettings").addEventListener("click",()=>{loadSettings();loadCategories()});$("saveSettings").addEventListener("click",saveSettings);

start();
