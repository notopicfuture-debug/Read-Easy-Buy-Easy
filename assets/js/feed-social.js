import { supabase } from "./shared/supabase.js";
import { socialUser, setSocialUser } from "./shared/feed-state.js";
import { publishItems } from "./feed/publishing.js";
import { loadRemotePosts } from "./feed/remote-feed.js";
import "./feed/shorts.js";

window.rebPublishItems=publishItems;
window.rebLoadRemotePosts=loadRemotePosts;
window.addEventListener("reb:feed-rendered",()=>{void loadRemotePosts();});
const {data:{session},error:initialSessionError}=await supabase.auth.getSession();
if(initialSessionError)console.warn("Could not read the initial social-feed session:",initialSessionError.message);
setSocialUser(session?.user||null);
let openingUpload=false;
window.addEventListener("reb:open-upload",async()=>{
 if(openingUpload)return;
 openingUpload=true;
 try{
  const {data:{session:latestSession},error:sessionError}=await supabase.auth.getSession();
  if(sessionError)throw sessionError;
  setSocialUser(latestSession?.user||null);
  if(!socialUser){try{sessionStorage.setItem("reb.pendingUpload","1");}catch{}window.dispatchEvent(new Event("reb:auth-open"));return;}
  const {data:creatorPage,error:creatorPageError}=await supabase.from("creator_pages").select("id").eq("user_id",socialUser.id).maybeSingle();
  if(creatorPageError)throw creatorPageError;
  if(!creatorPage){location.href="creator.html?return=upload";return;}
  if(typeof window.rebOpenUpload==="function")window.rebOpenUpload();
  else throw new Error("Upload interface is not ready. Please refresh and try again.");
 }catch(error){
  console.error("Could not open creator upload:",error);
  const status=document.getElementById("authStatus");
  if(status)status.textContent="Upload could not open: "+(error.message||"Please try again.");
  window.dispatchEvent(new Event("reb:auth-open"));
 }finally{openingUpload=false;}
});
supabase.auth.onAuthStateChange((_event,session)=>{setSocialUser(session?.user||null);void loadRemotePosts();});
await loadRemotePosts();
