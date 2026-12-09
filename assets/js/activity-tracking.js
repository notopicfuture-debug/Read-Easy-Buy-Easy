const activityClient=window.rebSupabase;
let activityUser=null,activityTimer=null,activityWritePending=false,activityCountryCode=null;
async function recordActivity(){
 if(!activityUser||document.visibilityState!=="visible"||activityWritePending)return;
 activityWritePending=true;
 try{
  const {error}=await activityClient.from("user_activity").upsert({user_id:activityUser.id,country_code:activityCountryCode,last_page:location.pathname},{onConflict:"user_id"});
  if(error)console.warn("Activity tracking unavailable:",error.message);
 }catch(error){console.warn("Activity tracking unavailable:",error)}
 finally{activityWritePending=false}
}
async function detectActivityCountry(){
 try{const response=await fetch("https://ipapi.co/json/",{cache:"no-store"});if(!response.ok)throw new Error("Country lookup unavailable");const data=await response.json();activityCountryCode=String(data.country_code||"").toUpperCase().slice(0,2)||null;}catch(error){console.warn("Country detection unavailable:",error);activityCountryCode=null;}
}
function setActivityUser(user){
 activityUser=user||null;
 if(activityTimer){clearInterval(activityTimer);activityTimer=null}
 if(!activityUser)return;
 detectActivityCountry().finally(()=>recordActivity());
 activityTimer=setInterval(recordActivity,60000);
}
// Record content opens and actual video watch time (15-second intervals).
const watchTimers=new WeakMap();
function currentContentMeta(video){
 const card=video.closest("[data-short-id],[data-post-id],.feed-card");
 const title=(document.getElementById("detailTitle")?.textContent||card?.querySelector(".card-title")?.textContent||card?.querySelector("h2")?.textContent||"Video").trim();
 const itemKey=card?.dataset.shortId||card?.dataset.postId||("title:"+title.toLowerCase().slice(0,120));
 return {item_key:String(itemKey),content_type:"Video",content_title:title||"Video"};
}
async function saveActivityEvent(meta,eventType,seconds=0){
 if(!activityUser)return;
 try{
  const {error}=await activityClient.from("user_content_activity").insert({
   user_id:activityUser.id,item_key:meta.item_key,content_type:meta.content_type,
   content_title:meta.content_title,creator:null,country_code:activityCountryCode,
   event_type:eventType,watch_seconds:seconds
  });
  if(error)console.warn("Content tracking unavailable:",error.message);
 }catch(error){console.warn("Content tracking unavailable:",error)}
}
window.addEventListener("reb:item-opened",event=>{
 const item=event.detail||{};
 if(!activityUser||item.isDemo)return;
 const meta={item_key:"title:"+String(item.title||"untitled").toLowerCase().slice(0,120),
  content_type:item.type||"Content",content_title:item.title||"Untitled",creator:item.creator||null};
 saveActivityEvent(meta,"view",0);
});
document.addEventListener("play",event=>{
 const video=event.target;
 if(!(video instanceof HTMLVideoElement)||!activityUser||video.closest(".feed-card")?.dataset.demo==="true"||watchTimers.has(video))return;
 const meta=currentContentMeta(video);
 let lastTick=Date.now();
 const timer=setInterval(()=>{
  if(video.paused||video.ended||document.visibilityState!=="visible"){lastTick=Date.now();return;}
  const now=Date.now(),seconds=Math.min(20,Math.max(0,Math.round((now-lastTick)/1000)));lastTick=now;
  if(seconds>0)saveActivityEvent(meta,"watch_time",seconds);
 },15000);
 watchTimers.set(video,timer);
 const stop=()=>{clearInterval(timer);watchTimers.delete(video);video.removeEventListener("pause",stop);video.removeEventListener("ended",stop);};
 video.addEventListener("pause",stop,{once:true});video.addEventListener("ended",stop,{once:true});
},{capture:true});
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")recordActivity()});
const {data:{session},error}=await activityClient.auth.getSession();
if(error)console.warn("Activity session check failed:",error.message);
setActivityUser(session?.user||null);
activityClient.auth.onAuthStateChange((_event,nextSession)=>setActivityUser(nextSession?.user||null));
