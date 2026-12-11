import { supabase } from "./shared/supabase.js";
const status=document.getElementById("status"),signedOut=document.getElementById("signedOut"),signedIn=document.getElementById("signedIn");
const googleLogin=document.getElementById("googleLogin");
async function routeCreatorAfterLogin(user){
 if(!user)return;
 try{
  const {data:page,error}=await supabase.from("creator_pages").select("id").eq("user_id",user.id).maybeSingle();
  if(error)throw error;
  if(page)location.href="creator.html";
 }catch(error){status.textContent="Signed in, but could not check your Creator Page: "+error.message;}
}
googleLogin.addEventListener("click",async()=>{
  googleLogin.disabled=true;status.textContent="Opening Google sign-in…";
  try{
   const {error}=await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:location.href,queryParams:{prompt:"select_account"}}});
   if(error)throw error;
  }catch(error){status.textContent="Sign-in failed: "+error.message;googleLogin.disabled=false;}
});
document.getElementById("profileEmailSignIn").addEventListener("click",async()=>{
 const email=document.getElementById("profileLoginEmail").value.trim(),password=document.getElementById("profileLoginPassword").value;
 if(!email||!password){status.textContent="Enter your email and password.";return;}
 const button=document.getElementById("profileEmailSignIn");button.disabled=true;status.textContent="Signing in…";
 try{
  const {data,error}=await supabase.auth.signInWithPassword({email,password});if(error)throw error;
  await showUser(data.user);status.textContent="Signed in successfully.";
 }catch(error){status.textContent=error.message||"Sign-in failed.";}
 finally{button.disabled=false;}
});
document.getElementById("profileEmailSignUp").addEventListener("click",async()=>{
 const email=document.getElementById("profileLoginEmail").value.trim(),password=document.getElementById("profileLoginPassword").value;
 if(!email||password.length<8){status.textContent="Enter a valid email and a password with at least 8 characters.";return;}
 const button=document.getElementById("profileEmailSignUp");button.disabled=true;status.textContent="Creating account…";
 try{
  const {data,error}=await supabase.auth.signUp({email,password,options:{emailRedirectTo:new URL("profile.html",location.href).href}});if(error)throw error;
  if(data.session&&data.user){await showUser(data.user);status.textContent="Account created and signed in.";}
  else status.textContent="Account created. Check your email to confirm it, then return and sign in.";
 }catch(error){status.textContent=error.message||"Account creation failed.";}
 finally{button.disabled=false;}
});
function makeCard(data){
 const card=document.createElement("article");card.style.cssText="padding:13px;margin:10px 0;border:1px solid #405873;border-radius:12px;background:#0d1a2a";
 const title=document.createElement("strong");title.textContent=data.title||"Untitled content";title.style.display="block";
 const desc=document.createElement("p");desc.className="muted";desc.textContent=data.description||"";
 const meta=document.createElement("small");meta.style.color="#9fb1c8";meta.textContent=[data.type,data.creator,data.price].filter(Boolean).join(" · ");
 card.append(title,desc,meta);return card;
}
async function loadConnectionCounts(user){
 const connectedEl=document.getElementById("connectedCount"),connectorsEl=document.getElementById("connectorsCount");
 connectedEl.textContent="…";connectorsEl.textContent="…";
 const [connected,connectors]=await Promise.all([
  supabase.from("connections").select("creator_id",{count:"exact",head:true}).eq("connector_id",user.id),
  supabase.from("connections").select("connector_id",{count:"exact",head:true}).eq("creator_id",user.id)
 ]);
 if(connected.error||connectors.error){
  connectedEl.textContent="—";connectorsEl.textContent="—";
  status.textContent="Could not load connection counts: "+(connected.error||connectors.error).message;
  return;
 }
 connectedEl.textContent=String(connected.count||0);
 connectorsEl.textContent=String(connectors.count||0);
}
async function loadPersonalLists(user){
 for(const spec of [{table:"watch_history",list:"historyList",empty:"historyEmpty",date:"last_viewed_at"},{table:"saved_items",list:"savedList",empty:"savedEmpty",date:"saved_at"}]){
  const root=document.getElementById(spec.list),empty=document.getElementById(spec.empty);root.replaceChildren();
  const {data,error}=await supabase.from(spec.table).select("*").eq("user_id",user.id).order(spec.date,{ascending:false}).limit(50);
  if(error){empty.classList.remove("hidden");empty.textContent="Could not load data: "+error.message;continue;}
  empty.classList.toggle("hidden",data.length!==0);data.forEach(entry=>root.append(makeCard(entry)));
 }
}
async function showUser(user){
 signedOut.classList.toggle("hidden",!!user);signedIn.classList.toggle("hidden",!user);
 if(!user)return;
 // Keep the personal Profile separate from the Creator Dashboard.
 const meta=user.user_metadata||{},name=meta.full_name||meta.name||"My Profile",avatar=meta.avatar_url||meta.picture||"";
 document.getElementById("avatar").src=avatar;document.getElementById("userEmail").textContent=user.email||"";
 const {data:existing,error:readError}=await supabase.from("profiles").select("id,display_name,avatar_url,bio,created_at,updated_at").eq("id",user.id).maybeSingle();
 if(readError){status.textContent="Could not read profile: "+readError.message;return;}
 const row={id:user.id,display_name:existing?.display_name||name,email:user.email||"",avatar_url:existing?.avatar_url||avatar,bio:existing?.bio||"",updated_at:new Date().toISOString()};
 const {error:saveError}=await supabase.from("profiles").upsert(row,{onConflict:"id"});
 if(saveError){status.textContent="Could not create profile: "+saveError.message;return;}
 document.getElementById("profileName").textContent=row.display_name;document.getElementById("displayName").value=row.display_name;document.getElementById("avatarUrl").value=row.avatar_url||"";document.getElementById("bio").value=row.bio;document.getElementById("bioCount").textContent=String(row.bio.length);document.getElementById("accountEmail").value=user.email||"";document.getElementById("avatar").src=row.avatar_url||"";

 await loadConnectionCounts(user);
 await loadPersonalLists(user);
 const {data:notices}=await supabase.from("notifications").select("id,title,message,post_id,notification_type,is_read,created_at").eq("recipient_id",user.id).order("created_at",{ascending:false}).limit(30);
 const noticeRoot=document.getElementById("notificationList");noticeRoot.replaceChildren();
 if(!notices?.length)noticeRoot.textContent="No notifications yet.";
 else for(const notice of notices){
  const row=document.createElement("article");row.style.cssText="padding:10px 0;border-bottom:1px solid #405873";
  const heading=document.createElement("strong");heading.textContent=notice.title||notice.message||"Notification";heading.style.display="block";
  const message=document.createElement("p");message.textContent=notice.title?notice.message||"":"";message.style.cssText="margin:4px 0;color:#aebed5";
  const time=document.createElement("small");time.textContent=new Date(notice.created_at).toLocaleString();time.style.color="#9fb1c8";
  row.append(heading);if(message.textContent)row.append(message);row.append(time);
  if(notice.post_id){const link=document.createElement("a");link.href="index.html?post="+encodeURIComponent(notice.post_id);link.textContent="Open announced content";link.style.cssText="display:inline-block;margin-top:7px;color:#65e2d0;font-weight:700";row.append(link);}
  noticeRoot.append(row);
 }
 status.textContent="You are signed in. This is your personal profile.";
}
document.getElementById("avatarFile").addEventListener("change",event=>{
 const file=event.target.files?.[0];if(!file)return;
 if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>5*1024*1024){status.textContent="Choose a JPG, PNG, or WEBP image up to 5 MB.";event.target.value="";return;}
 document.getElementById("avatar").src=URL.createObjectURL(file);
});
document.getElementById("profileForm").addEventListener("submit",async e=>{
 e.preventDefault();const {data:{user},error:userError}=await supabase.auth.getUser();if(userError||!user){status.textContent="Please sign in again.";return;}
 const button=document.getElementById("saveProfile");button.disabled=true;status.textContent="Saving…";
 try{
  const displayName=document.getElementById("displayName").value.trim();
  let avatarUrl=document.getElementById("avatarUrl").value.trim();
  const avatarFile=document.getElementById("avatarFile").files?.[0];
  if(!displayName)throw new Error("Enter your profile name.");
  if(avatarUrl&&!/^https:\/\//i.test(avatarUrl))throw new Error("The profile picture URL must start with https://.");
  if(avatarFile){
   if(!["image/jpeg","image/png","image/webp"].includes(avatarFile.type)||avatarFile.size>5*1024*1024)throw new Error("Choose a JPG, PNG, or WEBP image up to 5 MB.");
   const ext=avatarFile.type==="image/png"?"png":avatarFile.type==="image/webp"?"webp":"jpg";
   const path=user.id+"/profile/avatar-"+crypto.randomUUID()+"."+ext;
   const {error:uploadError}=await supabase.storage.from("creator-media").upload(path,avatarFile,{upsert:false,contentType:avatarFile.type});
   if(uploadError)throw uploadError;
   avatarUrl=supabase.storage.from("creator-media").getPublicUrl(path).data.publicUrl;
  }
  const {error}=await supabase.from("profiles").upsert({id:user.id,display_name:displayName,email:user.email||"",avatar_url:avatarUrl,bio:document.getElementById("bio").value.trim(),updated_at:new Date().toISOString()},{onConflict:"id"});
  if(error)throw error;
  document.getElementById("profileName").textContent=displayName;document.getElementById("avatar").src=avatarUrl||"";
  document.getElementById("avatarUrl").value=avatarUrl||"";document.getElementById("avatarFile").value="";
  status.textContent="Your profile has been saved successfully.";
 }catch(error){status.textContent="Could not save: "+(error.message||"Please try again.");}
 finally{button.disabled=false;}
});
document.getElementById("logout").addEventListener("click",async()=>{const {error}=await supabase.auth.signOut();status.textContent=error?"Sign-out failed: "+error.message:"You have signed out.";});
const authCallback=new URLSearchParams(location.search).has("code")||location.hash.includes("access_token");
const {data:{session},error}=await supabase.auth.getSession();
if(error)status.textContent="Could not verify session: "+error.message;
await showUser(session?.user||null);
let creatorRouteBusy=false;
async function routeSignedInUser(user,{afterSignIn=false}={}){
 if(!user||creatorRouteBusy)return;
 try{
  const {data:role,error:roleError}=await supabase.rpc("get_my_admin_role");
  const adminLink=document.getElementById("adminDashboardShortcut");
  if(adminLink){adminLink.href="admin.html";adminLink.hidden=!!roleError||!role;}
  if(roleError)throw roleError;
  // Any verified admin role opens the role-limited Admin Dashboard, not the Creator Page.
  if(role){creatorRouteBusy=true;location.replace("admin.html");return;}
  let pending=false;
  try{pending=sessionStorage.getItem("reb.pendingUpload")==="1";if(pending)sessionStorage.removeItem("reb.pendingUpload");}catch{}
  if(pending){creatorRouteBusy=true;location.assign("creator.html?return=upload");return;}
  const {data:page,error}=await supabase.from("creator_pages").select("id").eq("user_id",user.id).maybeSingle();
  if(error)throw error;
  if(page){creatorRouteBusy=true;location.replace("creator.html");}
 }catch(error){status.textContent="Signed in. Could not check your account access: "+error.message;}
}
if(session?.user)void routeSignedInUser(session.user,{afterSignIn:authCallback});
supabase.auth.onAuthStateChange((event,nextSession)=>{
 void showUser(nextSession?.user||null);
 if(event==="SIGNED_IN"&&nextSession?.user)void routeSignedInUser(nextSession.user,{afterSignIn:true});
});
