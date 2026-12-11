const authClient=window.rebSupabase;
const authEl=id=>document.getElementById(id);
const authOverlay=authEl("authOverlay"),authStatus=authEl("authStatus"),authOpen=authEl("authOpenButton");
let authRedirectBusy=false,adminShortcutToken=0,adminUploadHandled=false,ownerAdminAccess=false;
function showAuth(open=true){
 authOverlay.classList.toggle("open",open);
 if(open&&!authEl("authForm").hidden)authEl("authEmail").focus();
}
window.addEventListener("reb:auth-open",()=>showAuth(true));
let avatarRequestToken=0;
async function setAuthUser(user){
 const token=++avatarRequestToken;
 const metadataPhoto=user?(user.user_metadata?.avatar_url||user.user_metadata?.picture||user.identities?.[0]?.identity_data?.avatar_url||""):"";
 let photo="";
 if(user){try{const {data,error}=await authClient.from("profiles").select("avatar_url").eq("id",user.id).maybeSingle();if(!error)photo=data?.avatar_url||"";}catch(error){console.warn("Could not load profile avatar:",error.message);}photo=photo||metadataPhoto;}
 if(token!==avatarRequestToken)return;
 const profileLink=document.getElementById("rebProfileShortcut");
 if(profileLink){profileLink.replaceChildren();if(photo){const img=document.createElement("img");img.src=photo;img.alt="Profile";img.referrerPolicy="no-referrer";img.onerror=()=>{profileLink.replaceChildren();const f=document.createElement("span");f.className="profile-fallback";f.textContent="👤";profileLink.append(f);};profileLink.append(img);}else{const f=document.createElement("span");f.className="profile-fallback";f.textContent="👤";profileLink.append(f);}}
 if(user&&photo){authOpen.replaceChildren();const img=document.createElement("img");img.src=photo;img.alt="Profile";img.referrerPolicy="no-referrer";authOpen.append(img);authOpen.classList.add("has-avatar");}
 else if(user){authOpen.textContent="👤";authOpen.classList.add("has-avatar");}
 else{authOpen.textContent="Sign in";authOpen.classList.remove("has-avatar");}
 authOpen.setAttribute("aria-label",user?"Open account options":"Sign in");
 void syncOwnerDashboardShortcut(user);
 authEl("authForm").hidden=!!user;authEl("authGoogleButton").hidden=!!user;
 if(!authStatus.textContent||authStatus.textContent.startsWith("Signed in as "))authStatus.textContent=user?"Signed in as "+(user.email||"your account"):"";
 }
 async function syncOwnerDashboardShortcut(user){
  const link=document.getElementById("adminDashboardShortcut");
  const profileLink=document.getElementById("rebProfileShortcut");
  const token=++adminShortcutToken;
  ownerAdminAccess=false;
  if(!user){
   if(link)link.style.display="none";
   if(profileLink){profileLink.href="profile.html";profileLink.title="Open profile";}
   return;
  }
  try{
   const {data:role,error}=await authClient.rpc("get_my_admin_role");
   if(token!==adminShortcutToken)return;
   ownerAdminAccess=!error&&role==="owner";
   if(link)link.style.display=ownerAdminAccess?"inline-flex":"none";
   if(profileLink){
    profileLink.href=ownerAdminAccess?"admin.html":"profile.html";
    profileLink.title=ownerAdminAccess?"Open Admin Dashboard":"Open profile";
    profileLink.setAttribute("aria-label",profileLink.title);
   }
  }catch{
   if(token!==adminShortcutToken)return;
   ownerAdminAccess=false;
   if(link)link.style.display="none";
   if(profileLink){profileLink.href="profile.html";profileLink.title="Open profile";}
  }
 }
 async function openOwnerUploadFromDeepLink(user){
  if(new URLSearchParams(location.search).get("adminUpload")!=="1"||adminUploadHandled)return;
  if(!user){showAuth(true);return;}adminUploadHandled=true;
  try{
   const {data:role,error}=await authClient.rpc("get_my_admin_role");
   if(error||role!=="owner"){authStatus.textContent="Only the verified Owner account can publish from the Admin Dashboard.";adminUploadHandled=false;return;}
   const nextUrl=new URL(location.href);nextUrl.searchParams.delete("adminUpload");history.replaceState(history.state,"",nextUrl.pathname+nextUrl.search+nextUrl.hash);
   showAuth(false);
   if(typeof window.rebOpenUpload==="function")window.rebOpenUpload();
   else{authStatus.textContent="Upload tools are still loading. Please refresh and try again.";adminUploadHandled=false;}
  }catch(error){authStatus.textContent="Could not verify Owner access: "+error.message;adminUploadHandled=false;}
 }
 async function routeAfterAuthentication(user){
  if(!user)return;
  let pendingUpload=false;try{pendingUpload=sessionStorage.getItem("reb.pendingUpload")==="1";if(pendingUpload)sessionStorage.removeItem("reb.pendingUpload");}catch{}
  if(pendingUpload){
   const {data:creatorPage,error}=await authClient.from("creator_pages").select("id").eq("user_id",user.id).maybeSingle();
   if(error)throw error;if(!creatorPage){location.assign("creator.html?return=upload");return;}
   showAuth(false);window.dispatchEvent(new CustomEvent("reb:open-upload"));return;
  }
  if(new URLSearchParams(location.search).get("adminUpload")==="1"){await openOwnerUploadFromDeepLink(user);return;}
  const {data:role,error}=await authClient.rpc("get_my_admin_role");if(!error&&role==="owner")location.assign("admin.html");
 }
 // The top account button uses the exact same sign-in/profile page as the Profile tab.
authOpen.addEventListener("click",()=>{
 location.assign(new URL(ownerAdminAccess?"admin.html":"profile.html",location.href).href);
});
authEl("authCloseButton").addEventListener("click",()=>showAuth(false));
authOverlay.addEventListener("click",e=>{if(e.target===authOverlay)showAuth(false);});
authEl("authGoogleButton").addEventListener("click",async()=>{
 authEl("authGoogleButton").disabled=true;authStatus.textContent="Opening Google sign-in…";
 try{
  const {error}=await authClient.auth.signInWithOAuth({provider:"google",options:{redirectTo:location.href}});
  if(error)throw error;
 }catch(error){authStatus.textContent="Google sign-in failed: "+error.message;authEl("authGoogleButton").disabled=false;}
});
authEl("authForm").addEventListener("submit",async e=>{
 e.preventDefault();const email=authEl("authEmail").value.trim(),password=authEl("authPassword").value;
 authEl("authSignInButton").disabled=true;authEl("authSignUpButton").disabled=true;authStatus.textContent="Signing in…";
 try{
  const {data,error}=await authClient.auth.signInWithPassword({email,password});
  if(error)throw error;
  setAuthUser(data.user);authStatus.textContent="Signed in successfully.";showAuth(false);

 }catch(error){authStatus.textContent=error.message||"Sign-in failed.";}
 finally{authEl("authSignInButton").disabled=false;authEl("authSignUpButton").disabled=false;}
});
authEl("authSignUpButton").addEventListener("click",async()=>{
 const email=authEl("authEmail").value.trim(),password=authEl("authPassword").value;
 if(!email||password.length<8){authStatus.textContent="Enter a valid email and a password with at least 8 characters.";return;}
 authEl("authSignUpButton").disabled=true;authEl("authSignInButton").disabled=true;authStatus.textContent="Creating account…";
 try{
  const {data,error}=await authClient.auth.signUp({email,password,options:{emailRedirectTo:new URL("index.html",location.href).href}});
  if(error)throw error;
  if(data.session&&data.user){
   setAuthUser(data.user);authStatus.textContent="Account created and signed in.";showAuth(false);
 
  }else{
   authStatus.textContent="Account created. Supabase requires email confirmation before sign-in. Open the confirmation email, then return here and sign in.";
  }
 }catch(error){authStatus.textContent=error.message||"Account creation failed.";}
 finally{authEl("authSignUpButton").disabled=false;authEl("authSignInButton").disabled=false;}
});
const authCallback=new URLSearchParams(location.search).has("code")||location.hash.includes("access_token");
const {data:{session},error}=await authClient.auth.getSession();
if(error)authStatus.textContent="Could not verify login: "+error.message;
setAuthUser(session?.user||null);
void openOwnerUploadFromDeepLink(session?.user||null);
if(authCallback&&new URLSearchParams(location.search).get("adminUpload")!=="1")void routeAfterAuthentication(session?.user||null);
// Existing sessions stay on the page the user opened; a fresh Owner sign-in opens the Admin Dashboard.
authClient.auth.onAuthStateChange((event,session)=>{
 setAuthUser(session?.user||null);
 if(event==="SIGNED_IN"&&session?.user)void routeAfterAuthentication(session.user);
 if(event==="SIGNED_OUT"){try{sessionStorage.removeItem("reb.pendingUpload");}catch{}}
});
