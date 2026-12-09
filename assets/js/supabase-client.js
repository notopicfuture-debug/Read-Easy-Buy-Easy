import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { Upload as TusUpload } from "https://cdn.jsdelivr.net/npm/tus-js-client@4/+esm";
const supabase=window.rebSupabase||(window.rebSupabase=createClient("https://hnqwdyrhhqgxcqjmgfoh.supabase.co","sb_publishable_WaqdbyKHBe7B9PP-Nkef4w_sniIovAM",{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storage:window.localStorage}}));
const saveButton=document.getElementById("saveContentButton"),saveStatus=document.getElementById("contentSaveStatus");
let currentUser=null,currentItem=null,isSaved=false;
function itemKey(item){return (String(item.type||"content")+"_"+String(item.title||"untitled")).normalize("NFKC").toLowerCase().replace(/[^a-z0-9_-]+/g,"_").replace(/^_+|_+$/g,"").slice(0,140)||"content_item";}
function itemData(item){return {user_id:currentUser.id,item_key:itemKey(item),type:item.type||"Content",title:item.title||"Untitled",description:item.desc||"",creator:item.creator||"",price:String(item.price||""),category:item.category||""};}
async function refreshSavedState(){
 if(!currentUser||!currentItem){isSaved=false;return;}
 const {data,error}=await supabase.from("saved_items").select("id").eq("user_id",currentUser.id).eq("item_key",itemKey(currentItem)).maybeSingle();
 isSaved=!error&&!!data;saveButton.textContent=isSaved?"♥ Saved · Remove":"♡ Save";
}
async function setCurrentUser(user){currentUser=user;saveButton.disabled=false;if(!user){saveButton.textContent="♡ Save";saveStatus.textContent="Sign in with Google to save";return;}saveStatus.textContent="";await refreshSavedState();}
window.addEventListener("reb:item-opened",async event=>{
 const openedItem=event.detail||{};
 if(openedItem.isDemo){currentItem=openedItem;isSaved=false;saveButton.disabled=true;saveButton.textContent="♡ Save";saveStatus.textContent="Demo preview — saving and watch history are disabled.";return;}
 if(currentUser){try{await supabase.from("user_content_activity").insert({user_id:currentUser.id,item_key:itemKey(openedItem),content_type:openedItem.type||"Content",content_title:openedItem.title||"Untitled",creator:openedItem.creator||null,country_code:null,event_type:"view"});}catch(trackError){console.warn("Content activity tracking unavailable:",trackError);}}
 currentItem=event.detail;isSaved=false;saveButton.textContent="♡ Save";saveButton.disabled=!currentUser;
 if(!currentUser){saveStatus.textContent="Sign in to save";return;}
 try{
  const payload=itemData(currentItem);
  const {error}=await supabase.from("watch_history").upsert({...payload,last_viewed_at:new Date().toISOString()},{onConflict:"user_id,item_key"});
  if(error)throw error;
  await refreshSavedState();saveStatus.textContent="Watch history saved.";
 }catch(e){saveStatus.textContent="Failed to save data: "+e.message;}
});
saveButton.addEventListener("click",async()=>{
 if(!currentUser){document.getElementById("authOpenButton")?.click();return;}if(!currentItem)return;
 saveButton.disabled=true;saveStatus.textContent="Saving…";
 try{
  const match=supabase.from("saved_items").delete().eq("user_id",currentUser.id).eq("item_key",itemKey(currentItem));
  if(isSaved){const {error}=await match;if(error)throw error;isSaved=false;saveStatus.textContent="Removed from Saved.";}
  else{const {error}=await supabase.from("saved_items").upsert({...itemData(currentItem),saved_at:new Date().toISOString()},{onConflict:"user_id,item_key"});if(error)throw error;isSaved=true;saveStatus.textContent="Saved to your profile.";}
  saveButton.textContent=isSaved?"♥ Saved · Remove":"♡ Save";
 }catch(e){saveStatus.textContent="Could not save: "+e.message;}
 finally{saveButton.disabled=false;}
});
const {data:{session},error}=await supabase.auth.getSession();
if(error)saveStatus.textContent="Session verification failed: "+error.message;
await setCurrentUser(session?.user||null);
supabase.auth.onAuthStateChange((_event,session)=>{setCurrentUser(session?.user||null);});
