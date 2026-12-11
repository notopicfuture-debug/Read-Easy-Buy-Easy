import { supabase } from "./shared/supabase.js";
const el=id=>document.getElementById(id);const fmt=n=>Number(n||0).toLocaleString();
el("creatorBackLink")?.addEventListener("click",event=>{
 event.preventDefault();
 if(document.referrer&&new URL(document.referrer).origin===location.origin&&history.length>1)history.back();
 else location.assign("index.html");
});
el("creatorLogout")?.addEventListener("click",async()=>{
 const button=el("creatorLogout");button.disabled=true;button.textContent="Signing out…";
 try{
  const {error}=await supabase.auth.signOut();if(error)throw error;
  try{sessionStorage.removeItem("reb.pendingUpload");}catch{}
  location.replace("index.html");
 }catch(error){alert("Sign-out failed: "+error.message);button.disabled=false;button.textContent="↪ Log Out";}
});

const walletAmountsByCurrency={};
const walletAmountsUSD={totalEarnings:null,adsIncome:0};
const payoutCurrencyByCountry={BD:"BDT",IN:"INR",US:"USD",GB:"GBP",PK:"PKR",LK:"LKR",NP:"NPR",AE:"AED",SA:"SAR",MY:"MYR",SG:"SGD",CA:"CAD",AU:"AUD",EU:"EUR",JP:"JPY",BR:"BRL",NG:"NGN",ZA:"ZAR"};
let selectedPayoutCountry="";
let countryFinancePolicies=[];
function formatUSD(amount){
 if(amount===null||amount===undefined)return "—";
 return new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:2}).format(Number(amount)||0);
}
function formatCurrency(amount,currency){
 if(amount===null||amount===undefined)return "—";
 try{return new Intl.NumberFormat(undefined,{style:"currency",currency:currency||"USD",maximumFractionDigits:2}).format(Number(amount)||0);}
 catch{return Number(amount||0).toFixed(2)+" "+(currency||"");}
}
function selectedFinancePolicy(){
 const country=el("payoutCountry")?.value||selectedPayoutCountry||"BD";
 return countryFinancePolicies.find(p=>p.country_code===country)||null;
}
function selectedPayoutCurrency(){
 const policy=selectedFinancePolicy();
 return policy?.currency||payoutCurrencyByCountry[el("payoutCountry")?.value||selectedPayoutCountry||"BD"]||"";
}
function renderWalletCurrency(){
 const currency=selectedPayoutCurrency()||"BDT";
 const wallet=walletAmountsByCurrency[currency]||{available_balance:0,pending_balance:0,withdrawn_total:null};
 const total=el("totalEarnings");if(total)total.textContent=formatUSD(walletAmountsUSD.totalEarnings);
 const available=el("walletAvailable");if(available)available.textContent=formatCurrency(wallet.available_balance,currency);
 const pending=el("walletPending");if(pending)pending.textContent=formatCurrency(wallet.pending_balance,currency);
 const withdrawn=el("walletWithdrawn");if(withdrawn)withdrawn.textContent=wallet.withdrawn_total==null?"—":formatCurrency(wallet.withdrawn_total,currency);
 const sales=el("productSalesBalance");if(sales)sales.textContent=formatCurrency(wallet.available_balance,currency);
 const ads=el("adsIncomeBalance");if(ads)ads.textContent=formatUSD(walletAmountsUSD.adsIncome);
 const walletNote=document.querySelector(".wallet-main small:last-child");if(walletNote)walletNote.textContent="Product-sales wallet currency: "+currency+".";
 const amountLabel=document.querySelector('label[for="productPayoutAmount"]');if(amountLabel)amountLabel.textContent="Withdrawal amount ("+currency+")";
 renderLocalPayoutEstimate();
}
function renderLocalPayoutEstimate(){
 const policy=selectedFinancePolicy(),currency=selectedPayoutCurrency();
 const amount=Number(el("productPayoutAmount")?.value),statusNode=el("currencyRateStatus"),estimate=el("localPayoutEstimate");
 if(statusNode)statusNode.textContent=policy?"Withdrawal currency: "+currency+". Admin-configured minimum applies.":"Select a country with an enabled withdrawal policy.";
 if(estimate){
  if(!policy||policy.minimum_withdrawal==null)estimate.textContent="The Admin has not set the minimum withdrawal limit for this country yet.";
  else if(!Number.isFinite(amount)||amount<=0)estimate.textContent="Enter an amount in "+currency+". Minimum: "+formatCurrency(policy.minimum_withdrawal,currency)+".";
  else estimate.textContent="Requested amount: "+formatCurrency(amount,currency)+" · Minimum: "+formatCurrency(policy.minimum_withdrawal,currency)+".";
 }
}
function renderPayoutMethods(){
 const methodSelect=el("productPayoutMethod"),requestButton=el("requestProductPayout"),country=el("payoutCountry")?.value||"";
 if(!methodSelect)return;
 const policy=selectedFinancePolicy(),currency=policy?.currency||payoutCurrencyByCountry[country]||"";
 methodSelect.replaceChildren();
 const matches=verifiedPayoutProfiles.filter(m=>{
  const sameCountry=String(m.country_code||"").toUpperCase()===country;
  const sameCurrency=String(m.currency||"").toUpperCase()===String(currency).toUpperCase();
  const method=String(m.payout_method||"").toLowerCase().trim();
  const bank=["bank","bank_transfer","bank_account"].includes(method);
  const methodAllowed=country==="BD"?(bank?!!policy?.payout_bank_enabled:!!policy?.payout_local_enabled):(bank&&!!policy?.payout_bank_enabled);
  return sameCountry&&sameCurrency&&methodAllowed;
 });
 if(matches.length){
  matches.forEach(m=>{const o=document.createElement("option");o.value=m.id;o.textContent=(m.bank_or_wallet_name||m.payout_method)+" · "+(m.currency||currency);methodSelect.append(o);});
 }else{
  const o=document.createElement("option");o.value="";o.textContent=country?"No verified eligible payout account for this country":"Select your country first";methodSelect.append(o);
 }
 const min=policy?.minimum_withdrawal;
 const amountInput=el("productPayoutAmount");
 if(amountInput){amountInput.min=min==null?"0":String(min);amountInput.step="0.01";amountInput.placeholder=min==null?"Admin minimum not set":"Minimum "+formatCurrency(min,currency);}
 if(requestButton)requestButton.disabled=!policy?.payout_enabled||min==null||!matches.length;
 const status=el("productPayoutStatus");
 if(status){
  if(!policy||!policy.payout_enabled)status.textContent="Withdrawals are not enabled for this country.";
  else if(min==null)status.textContent="Admin must set the minimum withdrawal limit before requests can be submitted.";
  else if(!matches.length)status.textContent=country==="BD"?"Add and verify a Bangladesh bank or local-payment account.":"Outside Bangladesh, only a verified bank account is accepted.";
  else status.textContent=country==="BD"?"Verified bank/local payout account available. Minimum: "+formatCurrency(min,currency)+"; one request per day.":"Verified bank payout account available. Minimum: "+formatCurrency(min,currency)+"; one request per day.";
 }
 renderWalletCurrency();
}
let verifiedPayoutProfiles=[];
async function loadWalletPolicies(user){
 const status=el("monetizationStatus"),requestButton=el("requestProductPayout"),applyButton=el("applyMonetization");
 const [methodsResult,connectionsResult,applicationsResult,bdWalletResult,globalWalletResult,policyResult,adsResult]=await Promise.all([
  supabase.from("creator_payout_profiles").select("id,country_code,payout_method,bank_or_wallet_name,currency,verification_status").eq("user_id",user.id).eq("verification_status","verified"),
  supabase.from("connections").select("connector_id",{count:"exact",head:true}).eq("creator_id",user.id),
  supabase.from("monetization_applications").select("status,admin_note,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(1),
  supabase.from("product_sales_wallets").select("available_balance,pending_balance,withdrawn_total,currency").eq("user_id",user.id),
  supabase.from("global_seller_wallets").select("available_balance,pending_balance,currency").eq("user_id",user.id),
  supabase.from("country_finance_policies").select("country_code,currency,payout_enabled,payout_bank_enabled,payout_local_enabled,minimum_withdrawal"),
  supabase.from("ad_earnings").select("creator_amount,currency").eq("creator_id",user.id)
 ]);
 const {data:methods,error:methodError}=methodsResult;
 const {count:connectorCount,error:connectionError}=connectionsResult;
 const {data:applications,error:applicationError}=applicationsResult;
 verifiedPayoutProfiles=methods||[];
 countryFinancePolicies=policyResult.data||[];
 if(policyResult.error)console.warn("Could not load country withdrawal policies:",policyResult.error.message);
 const countrySelect=el("payoutCountry");
 countryFinancePolicies.forEach(policy=>{
  const code=String(policy.country_code||"").toUpperCase();
  if(code&&countrySelect&&!Array.from(countrySelect.options).some(option=>option.value===code)){
   const option=document.createElement("option");option.value=code;option.textContent=code+" · "+policy.currency;countrySelect.append(option);
  }
 });
 Object.keys(walletAmountsByCurrency).forEach(k=>delete walletAmountsByCurrency[k]);
 for(const row of [...(bdWalletResult.data||[]),...(globalWalletResult.data||[])]){
  const currency=String(row.currency||"").toUpperCase();
  if(currency)walletAmountsByCurrency[currency]={...(walletAmountsByCurrency[currency]||{}),...row};
 }
 if(bdWalletResult.error)console.warn("Could not load Bangladesh product-sales wallet:",bdWalletResult.error.message);
 if(globalWalletResult.error)console.warn("Could not load international product-sales wallets:",globalWalletResult.error.message);
 if(adsResult.data)walletAmountsUSD.adsIncome=adsResult.data.filter(x=>String(x.currency||"USD").toUpperCase()==="USD").reduce((n,x)=>n+Number(x.creator_amount||0),0);
 renderPayoutMethods();
 const verifiedConnectorCount=connectionError?null:(connectorCount??0);
 const latest=applications?.[0];
 if(status){status.textContent=applicationError?"Could not load application status.":latest?("Application status: "+latest.status+(latest.admin_note?" · "+latest.admin_note:"")):(verifiedConnectorCount===null?"Could not verify Connector count.":verifiedConnectorCount+" / 1,000 Connectors. "+(verifiedPayoutProfiles.length?"Verified payout account found.":"Verified bank account required before applying."));}
 if(applyButton)applyButton.disabled=!!applicationError||!!connectionError||!verifiedPayoutProfiles.length||!!latest&&["pending","under_review","approved"].includes(latest.status)||verifiedConnectorCount<1000;
}
el("payoutCountry")?.addEventListener("change",event=>{selectedPayoutCountry=event.target.value;renderPayoutMethods();});
el("productPayoutAmount")?.addEventListener("input",renderLocalPayoutEstimate);
el("requestProductPayout")?.addEventListener("click",async()=>{
 const amount=Number(el("productPayoutAmount").value),profileId=el("productPayoutMethod").value,status=el("productPayoutStatus"),button=el("requestProductPayout");
 const country=el("payoutCountry")?.value||"",policy=selectedFinancePolicy(),currency=String(policy?.currency||"").toUpperCase();
 const profile=verifiedPayoutProfiles.find(m=>m.id===profileId&&String(m.country_code||"").toUpperCase()===country&&String(m.currency||"").toUpperCase()===currency);
 const minimum=Number(policy?.minimum_withdrawal);
 if(!policy?.payout_enabled||policy.minimum_withdrawal==null||!profile||!Number.isFinite(minimum)){status.textContent="Select an enabled country and verified eligible payout account. Admin must set the minimum first.";return;}
 if(!Number.isFinite(amount)||amount<minimum){status.textContent="Enter at least "+formatCurrency(minimum,currency)+".";return;}
 button.disabled=true;status.textContent="Submitting "+currency+" withdrawal request…";
 const {data,error}=await supabase.rpc("submit_product_payout_request",{p_amount:amount,p_payout_profile_id:profileId});
 status.textContent=error?"Request failed: "+error.message:currency+" withdrawal request submitted. Reference: "+data+".";
 if(!error)await loadWalletPolicies(currentCreatorUser);else button.disabled=false;
});
function card(title,meta){const d=document.createElement("div");d.className="live-card";const h=document.createElement("strong");h.textContent=title;const p=document.createElement("div");p.className="live-meta";p.textContent=meta;d.append(h,p);return d;}
let verifiedPayoutProfiles=[];
async function loadWalletPolicies(user){
 const status=el("monetizationStatus"),requestButton=el("requestProductPayout"),applyButton=el("applyMonetization");
 const [methodsResult,connectionsResult,applicationsResult,walletResult,adsResult] = await Promise.all([
  supabase.from("creator_payout_profiles").select("id,country_code,payout_method,bank_or_wallet_name,currency,verification_status").eq("user_id",user.id).eq("verification_status","verified"),
  supabase.from("connections").select("connector_id",{count:"exact",head:true}).eq("creator_id",user.id),
  supabase.from("monetization_applications").select("status,admin_note,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(1),
  supabase.from("product_sales_wallets").select("available_balance,pending_balance,withdrawn_total,currency").eq("user_id",user.id).eq("currency","BDT"),
  supabase.from("ad_earnings").select("creator_amount,currency").eq("creator_id",user.id)
 ]);
 const {data:methods,error:methodError}=methodsResult;
 const {count:connectorCount,error:connectionError}=connectionsResult;
 const {data:applications,error:applicationError}=applicationsResult;
 const {data:walletRows,error:walletError}=walletResult;
 const {data:adRows}=adsResult;
 verifiedPayoutProfiles=methods||[];
 const countrySelect=el("payoutCountry");
 verifiedPayoutProfiles.forEach(profile=>{const code=String(profile.country_code||"").toUpperCase();if(code&&countrySelect&&!Array.from(countrySelect.options).some(option=>option.value===code)){const option=document.createElement("option");option.value=code;option.textContent=code+" · "+(profile.currency||"Local currency");countrySelect.append(option);}});
 renderPayoutMethods();
 if(requestButton)requestButton.disabled=(el("payoutCountry")?.value||"")!=="BD"||!verifiedPayoutProfiles.some(m=>String(m.country_code||"").toUpperCase()==="BD"&&String(m.currency||"").toUpperCase()==="BDT")||!!methodError;
 if(walletError)console.warn("Could not load BDT product-sales wallet:",walletError.message);
 if(walletRows&&walletRows.length){
  walletAmountsBDT.productSales=walletRows.reduce((n,x)=>n+Number(x.available_balance||0),0);
  walletAmountsBDT.available=walletAmountsBDT.productSales;
  walletAmountsBDT.pending=walletRows.reduce((n,x)=>n+Number(x.pending_balance||0),0);
  walletAmountsBDT.withdrawn=walletRows.reduce((n,x)=>n+Number(x.withdrawn_total||0),0);
 }
 if(adRows)walletAmountsUSD.adsIncome=adRows.filter(x=>String(x.currency||"USD").toUpperCase()==="USD").reduce((n,x)=>n+Number(x.creator_amount||0),0);
 renderWalletCurrency();
 const verifiedConnectorCount=connectionError?null:(connectorCount??0);
 const latest=applications?.[0];
 if(status){status.textContent=applicationError?"Could not load application status.":latest?("Application status: "+latest.status+(latest.admin_note?" · "+latest.admin_note:"")):(verifiedConnectorCount===null?"Could not verify Connector count.":verifiedConnectorCount+" / 1,000 Connectors. "+(verifiedPayoutProfiles.length?"Verified payout account found.":"Verified bank account required before applying."));}
 if(applyButton)applyButton.disabled=!!applicationError||!!connectionError||!verifiedPayoutProfiles.length||!!latest&&["pending","under_review","approved"].includes(latest.status)||verifiedConnectorCount<1000;
}
el("payoutCountry")?.addEventListener("change",event=>{selectedPayoutCountry=event.target.value;renderPayoutMethods();renderLocalPayoutEstimate();});
el("productPayoutAmount")?.addEventListener("input",renderLocalPayoutEstimate);
el("requestProductPayout")?.addEventListener("click",async()=>{
 const amount=Number(el("productPayoutAmount").value),profileId=el("productPayoutMethod").value,status=el("productPayoutStatus"),button=el("requestProductPayout");
 const country=el("payoutCountry")?.value||"";
 const profile=verifiedPayoutProfiles.find(m=>m.id===profileId&&String(m.country_code||"").toUpperCase()===country&&String(m.currency||"").toUpperCase()==="BDT");
 if(country!=="BD"||!profile){status.textContent="Only a verified Bangladesh BDT payout account is currently supported.";return;}
 if(!Number.isFinite(amount)||amount<5000){status.textContent="Enter at least 5,000 BDT and select your verified Bangladesh payout account.";return;}
 button.disabled=true;status.textContent="Submitting BDT withdrawal request…";
 const {data,error}=await supabase.rpc("submit_product_payout_request",{p_amount:amount,p_payout_profile_id:profileId});
 status.textContent=error?"Request failed: "+error.message:"BDT withdrawal request submitted. Reference: "+data+".";
 if(!error)await loadWalletPolicies(currentCreatorUser);else button.disabled=false;
});
el("applyMonetization")?.addEventListener("click",async()=>{
 const status=el("monetizationStatus"),button=el("applyMonetization"),profileId=verifiedPayoutProfiles[0]?.id;
 if(!profileId){status.textContent="A verified bank account is required.";return;}
 button.disabled=true;status.textContent="Submitting monetization application…";
 const {data,error}=await supabase.rpc("submit_monetization_application",{p_payout_profile_id:profileId});
 status.textContent=error?"Application failed: "+error.message:"Application submitted for Admin review. It will not activate automatically.";
 if(!error)await loadWalletPolicies(currentCreatorUser);else button.disabled=false;
});
let allCreatorPosts=[];
let activeCategory="Book";
let currentCreatorPage=null;
let currentCreatorUser=null;

// Convert the page name into a URL-safe handle, including common Bengali letters.
function makeHandle(value, fallback=""){
 const bn={"অ":"o","আ":"a","ই":"i","ঈ":"i","উ":"u","ঊ":"u","ঋ":"ri","এ":"e","ঐ":"oi","ও":"o","ঔ":"ou","ক":"k","খ":"kh","গ":"g","ঘ":"gh","ঙ":"ng","চ":"ch","ছ":"chh","জ":"j","ঝ":"jh","ঞ":"n","ট":"t","ঠ":"th","ড":"d","ঢ":"dh","ণ":"n","ত":"t","থ":"th","দ":"d","ধ":"dh","ন":"n","প":"p","ফ":"f","ব":"b","ভ":"bh","ম":"m","য":"j","র":"r","ল":"l","শ":"sh","ষ":"sh","স":"s","হ":"h","ড়":"r","ঢ়":"rh","য়":"y","ৎ":"t","ং":"ng","ঃ":"h","ঁ":"n","া":"a","ি":"i","ী":"i","ু":"u","ূ":"u","ৃ":"ri","ে":"e","ৈ":"oi","ো":"o","ৌ":"ou","্":"","়":"","্য":"y"};
 let out="";
 for(const ch of String(value||"").normalize("NFKD"))out+=bn[ch]??ch;
 out=out.toLowerCase().replace(/[^a-z0-9_.]+/g,"").replace(/^[._]+|[._]+$/g,"").slice(0,30);
 return out||("creator"+String(fallback).replace(/[^a-z0-9]/gi,"").slice(0,8).toLowerCase());
}
let handleWasEdited=false;
el("pageHandle").addEventListener("input",()=>{handleWasEdited=true;});
el("pageName").addEventListener("input",()=>{
 if(!handleWasEdited)el("pageHandle").value=makeHandle(el("pageName").value,currentCreatorUser?.id||"");
});
function refreshPhotoBox(img){
 const box=img?.closest(".cover-upload-box,.avatar-upload-box");
 if(!box)return;
 box.classList.toggle("has-image",!!(img.complete&&img.naturalWidth>0));
}
document.querySelectorAll(".preview-cover,.preview-avatar").forEach(img=>{
 img.addEventListener("load",()=>refreshPhotoBox(img));
 img.addEventListener("error",()=>refreshPhotoBox(img));
 refreshPhotoBox(img);
});
function previewFile(inputId, imageId){
 const input=el(inputId),img=el(imageId);
 input.addEventListener("change",()=>{
  const file=input.files?.[0];if(file)img.src=URL.createObjectURL(file);
 });
}
previewFile("pageAvatar","setupAvatarPreview");previewFile("pageCover","setupCoverPreview");
previewFile("editPageAvatar","editAvatarPreview");previewFile("editPageCover","editCoverPreview");
el("editPageAvatar").addEventListener("change",()=>{const file=el("editPageAvatar").files?.[0];if(file)el("creatorAvatarPreview").src=URL.createObjectURL(file);});
el("editPageCover").addEventListener("change",()=>{const file=el("editPageCover").files?.[0];if(file)el("creatorCoverPreview").src=URL.createObjectURL(file);});
el("editCreatorProfile").addEventListener("click",()=>{
 el("editPageName").value=currentCreatorPage?.page_name||"";
 el("editPageHandle").value=currentCreatorPage?.handle||"";
 el("editPageBio").value=currentCreatorPage?.bio||"";
 el("editCreatorPanel").classList.remove("hidden");
});
el("cancelCreatorEdit").addEventListener("click",()=>el("editCreatorPanel").classList.add("hidden"));
el("saveCreatorProfile").addEventListener("click",async()=>{
 const name=el("editPageName").value.trim(),handle=el("editPageHandle").value.trim().toLowerCase().replace(/^@/,"");
 if(!name||! /^[a-z0-9_.]{3,30}$/.test(handle)){el("editProfileStatus").textContent="Enter a name and a handle with 3–30 letters, numbers, periods, or underscores.";return;}
 const button=el("saveCreatorProfile");button.disabled=true;el("editProfileStatus").textContent="Saving…";
 try{
  const logo=await uploadCreatorImage(el("editPageAvatar").files[0],currentCreatorUser.id,"profile");
  const cover=await uploadCreatorImage(el("editPageCover").files[0],currentCreatorUser.id,"cover");
  const update={page_name:name,handle,bio:el("editPageBio").value.trim()};
  if(logo)update.logo_url=logo;if(cover)update.cover_url=cover;
  const {data,error}=await supabase.from("creator_pages").update(update).eq("user_id",currentCreatorUser.id).select().single();
  if(error)throw error;
  currentCreatorPage=data;
  el("creatorPageTitle").textContent=data.page_name;el("creatorHandle").textContent="@"+data.handle;
  el("creatorPageDescription").textContent=data.bio||"Manage your creator content and audience.";
  if(data.logo_url){el("creatorAvatarPreview").src=data.logo_url;el("editAvatarPreview").src=data.logo_url;}
  if(data.cover_url){el("creatorCoverPreview").src=data.cover_url;el("editCoverPreview").src=data.cover_url;}
  el("editCreatorPanel").classList.add("hidden");el("editProfileStatus").textContent="Profile updated.";
 }catch(error){el("editProfileStatus").textContent="Could not save changes: "+error.message;}
 button.disabled=false;
});
async function deleteCreatorPost(post){
 if(!currentCreatorUser||post.user_id!==currentCreatorUser.id)throw new Error("Only the owner can delete this content.");
 const {data:content,error:contentError}=await supabase.from("contents").select("id").eq("legacy_post_id",post.id).maybeSingle();
 if(contentError)throw contentError;
 if(content?.id){
  const {count:purchaseCount,error:purchaseError}=await supabase.from("purchases").select("id",{count:"exact",head:true}).eq("content_id",content.id);
  if(purchaseError)throw purchaseError;
  if(Number(purchaseCount||0)>0){
   const {error}=await supabase.from("content_posts").update({is_published:false}).eq("id",post.id).eq("user_id",currentCreatorUser.id);
   if(error)throw error;
   return {hidden:true};
  }
 }
 const {data:fileRows,error:fileError}=content?.id?await supabase.from("content_files").select("bucket_id,storage_path").eq("content_id",content.id):{data:[],error:null};
 if(fileError)throw fileError;
 if(content?.id){
  const {error}=await supabase.from("contents").delete().eq("id",content.id).eq("owner_id",currentCreatorUser.id);
  if(error)throw error;
 }
 const {data:deletedPost,error:postError}=await supabase.from("content_posts").delete().eq("id",post.id).eq("user_id",currentCreatorUser.id).select("id").maybeSingle();
 if(postError)throw postError;
 if(!deletedPost)throw new Error("Delete was not permitted. Please sign in again and retry.");
 const buckets=new Map();
 for(const file of fileRows||[]){
  if(!file.bucket_id||!file.storage_path)continue;
  if(!buckets.has(file.bucket_id))buckets.set(file.bucket_id,[]);
  buckets.get(file.bucket_id).push(file.storage_path);
 }
 if(post.video_path&&!((fileRows||[]).some(file=>file.storage_path===post.video_path))){
  const bucket=post.visibility==="private"?"private-content":String(post.price||"").toLowerCase().startsWith("paid")?"paid-content":"creator-media";
  if(!buckets.has(bucket))buckets.set(bucket,[]);
  buckets.get(bucket).push(post.video_path);
 }
 for(const [bucket,paths] of buckets){
  const {error}=await supabase.storage.from(bucket).remove([...new Set(paths)]);
  if(error)console.warn("Storage cleanup after creator deletion:",error.message);
 }
 return {hidden:false};
}
async function renderCategory(){
 const root=el("creatorUploads");root.replaceChildren();
 const match=post=>{
  if(activeCategory==="Book")return post.content_type==="Book";
  if(activeCategory==="Course")return post.content_type==="Course";
  if(activeCategory==="BookCourse")return ["Book","Course"].includes(post.content_type);
  if(activeCategory==="Digital Product")return post.content_type==="Digital Product";
  if(activeCategory==="ProductVideo")return ["Digital Product","Video"].includes(post.content_type);
  if(activeCategory==="Video")return post.content_type==="Video";
  if(activeCategory==="Short")return ["Short","Shorts"].includes(post.content_type);
  return false;
 };
 const selected=allCreatorPosts.filter(post=>(post.is_published!==false||post.visibility==="private")&&match(post));
 if(!selected.length){root.textContent="No content in this category yet.";return;}
 for(const post of selected){
  const item=card(post.title,post.content_type+" · "+(post.price||"")+" · "+new Date(post.created_at).toLocaleDateString());
  let videoUrl=post.visibility==="private"?"":post.video_url||"";
  if(post.visibility==="private"&&post.video_path&&currentCreatorUser?.id===post.user_id){
   const {data:signed,error}=await supabase.storage.from("private-content").createSignedUrl(post.video_path,900);
   if(error)console.warn("Could not prepare private video playback:",error.message);
   videoUrl=signed?.signedUrl||"";
  }else if(!videoUrl&&post.video_path){
   if(String(post.price||"").toLowerCase().startsWith("paid")){
    const {data:signed,error}=await supabase.storage.from("paid-content").createSignedUrl(post.video_path,1800);
    if(error)console.warn("Could not prepare paid video playback:",error.message);
    videoUrl=signed?.signedUrl||"";
   }else{
    videoUrl=supabase.storage.from("creator-media").getPublicUrl(post.video_path).data?.publicUrl||"";
   }
  }
  if(videoUrl&&(post.content_type==="Video"||post.content_type==="Short"||post.content_type==="Shorts"||post.video_path)){
   const player=document.createElement("video");player.src=videoUrl;player.controls=true;player.playsInline=true;player.preload="metadata";player.setAttribute("aria-label","Play "+(post.title||"your video"));
   player.style.cssText="display:block;width:100%;max-height:300px;margin-top:10px;border-radius:12px;background:#050b14";
   item.append(player);
  }
  const actions=document.createElement("div");actions.style.cssText="display:flex;justify-content:flex-end;gap:8px;margin-top:12px";
  const remove=document.createElement("button");remove.type="button";remove.textContent="Delete";remove.className="secondary";remove.setAttribute("aria-label","Delete "+(post.title||"content"));
  remove.addEventListener("click",async()=>{
   if(post.user_id!==currentCreatorUser?.id){alert("You can only delete your own content.");return;}
   if(!confirm("Delete this content? This cannot be undone."))return;
   remove.disabled=true;remove.textContent="Deleting…";
   try{
    const result=await deleteCreatorPost(post);
    allCreatorPosts=allCreatorPosts.filter(entry=>entry.id!==post.id);
    renderCategory();
    if(result.hidden){
     const notice=document.createElement("p");notice.className="muted";notice.setAttribute("role","status");
     notice.textContent="This content has existing purchases, so it was unpublished instead of permanently deleted.";
     el("creatorUploads").prepend(notice);
    }
   }catch(error){alert("Could not delete content: "+(error.message||"Please try again."));remove.disabled=false;remove.textContent="Delete";}
  });
  actions.append(remove);item.append(actions);root.append(item);
 }
}
document.querySelectorAll("[data-category]").forEach(button=>button.addEventListener("click",()=>{
 document.querySelectorAll("[data-category]").forEach(b=>b.classList.toggle("active",b===button));
 activeCategory=button.dataset.category;renderCategory();
}));
async function load(){
 const {data:{session}}=await supabase.auth.getSession();
 if(!session?.user){location.href="profile.html";return;}
 const {data:page,error:pageError}=await supabase.from("creator_pages").select("*").eq("user_id",session.user.id).maybeSingle();
 if(pageError){el("setupStatus").textContent="Could not load Creator Page: "+pageError.message;el("pageSetup").classList.remove("hidden");return;}
 if(!page){
  el("pageSetup").classList.remove("hidden");el("creatorDashboard").classList.add("hidden");
  const {data:profile}=await supabase.from("profiles").select("display_name,avatar_url").eq("id",session.user.id).maybeSingle();
  const meta=session.user.user_metadata||{};
  const accountName=profile?.display_name||meta.full_name||meta.name||meta.display_name||meta.preferred_username||session.user.email?.split("@")[0]||"Creator";
  el("pageName").value=accountName;
  handleWasEdited=false;
  el("pageHandle").value=makeHandle(accountName,session.user.id);
  if(profile?.avatar_url){el("setupAvatarPreview").src=profile.avatar_url;}
  else if(session.user.user_metadata?.avatar_url||session.user.user_metadata?.picture){el("setupAvatarPreview").src=session.user.user_metadata.avatar_url||session.user.user_metadata.picture;}
  return;
 }
 el("pageSetup").classList.add("hidden");el("creatorDashboard").classList.remove("hidden");
 currentCreatorPage=page;currentCreatorUser=session.user;
 el("creatorPageTitle").textContent=page.page_name;el("creatorHandle").textContent="@"+page.handle;
 el("creatorPageDescription").textContent=page.bio||"Manage your creator content and audience.";
 el("creatorAvatarPreview").src=page.logo_url||session.user.user_metadata?.avatar_url||session.user.user_metadata?.picture||"";
 el("creatorCoverPreview").src=page.cover_url||"";
 el("editAvatarPreview").src=el("creatorAvatarPreview").src;
 el("editCoverPreview").src=el("creatorCoverPreview").src;
 const statusRoot=el("creatorStatusDetails");statusRoot.replaceChildren();
 statusRoot.append(card("Page Name",page.page_name),card("Handle","@"+page.handle),card("Email",session.user.email||""),card("Page Status",page.status==="active"?"Active":"Draft"));
 void loadDashboardData(session.user,page);
 void loadWalletPolicies(session.user);
}
async function loadCreatorConnectionCounts(user){
 const connectedEl=el("creatorConnectedCount"),connectorsEl=el("creatorConnectorsCount");
 if(!connectedEl||!connectorsEl)return;
 connectedEl.textContent="…";connectorsEl.textContent="…";
 const [connected,connectors]=await Promise.all([
  supabase.from("connections").select("creator_id",{count:"exact",head:true}).eq("connector_id",user.id),
  supabase.from("connections").select("connector_id",{count:"exact",head:true}).eq("creator_id",user.id)
 ]);
 if(connected.error||connectors.error){
  connectedEl.textContent="—";connectorsEl.textContent="—";
  console.error("Could not load creator connection counts",connected.error||connectors.error);
  return;
 }
 connectedEl.textContent=String(connected.count||0);
 connectorsEl.textContent=String(connectors.count||0);
}
async function loadDashboardData(user,page){
 const {data:posts,error}=await supabase.from("content_posts").select("*").eq("user_id",user.id).order("created_at",{ascending:false});
 if(error){el("creatorUploads").textContent="Could not load uploads: "+error.message;return;}
 allCreatorPosts=posts||[];renderCategory();
 const analytics=el("creatorAnalytics"),commentsRoot=el("creatorComments");analytics.replaceChildren();commentsRoot.replaceChildren();
 let likesTotal=0,commentsTotal=0;
 for(const post of allCreatorPosts){
  const [likes,comments,shares,rows]=await Promise.all([
   supabase.from("content_likes").select("id",{count:"exact",head:true}).eq("post_id",post.id),
   supabase.from("content_comments").select("id",{count:"exact",head:true}).eq("post_id",post.id),
   supabase.from("content_shares").select("id",{count:"exact",head:true}).eq("post_id",post.id),
   supabase.from("content_comments").select("body,user_id,created_at").eq("post_id",post.id).order("created_at",{ascending:false}).limit(10)
  ]);
  const l=likes.count||0,n=comments.count||0,sh=shares.count||0;likesTotal+=l;commentsTotal+=n;
  analytics.append(card(post.title,"Views: Not available · Likes: "+fmt(l)+" · Comments: "+fmt(n)+" · Shares: "+fmt(sh)));
  for(const row of rows.data||[]){const {data:profile}=await supabase.from("public_profiles").select("display_name").eq("id",row.user_id).maybeSingle();commentsRoot.append(card(profile?.display_name||"User",row.body+" · "+post.title));}
 }
 el("totalLikes").textContent=fmt(likesTotal);el("totalComments").textContent=fmt(commentsTotal);el("totalViews").textContent="—";
 if(!commentsRoot.childNodes.length)commentsRoot.textContent="No comments yet.";
}
async function uploadCreatorImage(file,uid,kind){
 if(!file)return "";
 if(!["image/jpeg","image/png","image/webp"].includes(file.type))throw new Error("Please choose a JPG, PNG, or WEBP image.");
 if(file.size>5*1024*1024)throw new Error("Each image must be 5 MB or smaller.");
 const ext=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg";
 const path=uid+"/"+kind+"-"+Date.now()+"."+ext;
 const {error}=await supabase.storage.from("creator-media").upload(path,file,{upsert:true,contentType:file.type});
 if(error)throw error;
 return supabase.storage.from("creator-media").getPublicUrl(path).data.publicUrl;
}
async function refreshUser(){const {data:{user}}=await supabase.auth.getUser();return user;}
el("creatorSetupForm").addEventListener("submit",async event=>{
 event.preventDefault();
 const button=el("createCreatorPage");
 if(button.disabled)return;
 button.disabled=true;
 el("setupStatus").textContent="Creating your Creator Page…";
 try{
  const {data:{session},error:sessionError}=await supabase.auth.getSession();
  if(sessionError)throw sessionError;
  const user=session?.user;
  if(!user)throw new Error("Your session expired. Please sign in again.");
  const pageName=el("pageName").value.trim(),handle=el("pageHandle").value.trim().toLowerCase().replace(/^@/,"");
  if(!pageName||! /^[a-z0-9_.]{3,30}$/.test(handle))throw new Error("Enter a page name and a handle with 3–30 letters, numbers, periods, or underscores.");

  // If a page was already created (for example after a retry), open it instead of inserting a duplicate.
  const {data:existing,error:existingError}=await supabase.from("creator_pages").select("*").eq("user_id",user.id).maybeSingle();
  if(existingError)throw existingError;
  if(existing){
   currentCreatorPage=existing;currentCreatorUser=user;
   el("pageSetup").classList.add("hidden");el("creatorDashboard").classList.remove("hidden");
   el("creatorPageTitle").textContent=existing.page_name;el("creatorHandle").textContent="@"+existing.handle;
   el("creatorPageDescription").textContent=existing.bio||"Manage your creator content and audience.";
   el("creatorAvatarPreview").src=existing.logo_url||"";el("creatorCoverPreview").src=existing.cover_url||"";
   el("setupStatus").textContent="Your Creator Page is ready.";
   void loadCreatorConnectionCounts(user);
   void loadDashboardData(user,existing);
   return;
  }
  const [logo,cover]=await Promise.all([
   uploadCreatorImage(el("pageAvatar").files[0],user.id,"profile"),
   uploadCreatorImage(el("pageCover").files[0],user.id,"cover")
  ]);
  const {data:page,error}=await supabase.from("creator_pages").insert({
   user_id:user.id,page_name:pageName,handle,bio:el("pageDescription").value.trim(),
   logo_url:logo||(user.user_metadata?.avatar_url||user.user_metadata?.picture||null),
   cover_url:cover||null,status:"active"
  }).select("*").single();
  if(error)throw error;
  currentCreatorPage=page;currentCreatorUser=user;
  el("pageSetup").classList.add("hidden");el("creatorDashboard").classList.remove("hidden");
  el("creatorPageTitle").textContent=page.page_name;el("creatorHandle").textContent="@"+page.handle;
  el("creatorPageDescription").textContent=page.bio||"Manage your creator content and audience.";
  el("creatorAvatarPreview").src=page.logo_url||"";el("creatorCoverPreview").src=page.cover_url||"";
  el("editAvatarPreview").src=el("creatorAvatarPreview").src;el("editCoverPreview").src=el("creatorCoverPreview").src;
  el("setupStatus").textContent="Your Creator Page has been created successfully.";
  void loadCreatorConnectionCounts(user);
  // Dashboard data loads in the background; page creation does not wait for analytics or comments.
  void loadDashboardData(user,page);
 }catch(error){
  el("setupStatus").textContent="Could not create page: "+(error.message||"Please try again.");
 }finally{
  button.disabled=false;
 }
});
renderWalletCurrency();load();supabase.auth.onAuthStateChange(()=>load());
