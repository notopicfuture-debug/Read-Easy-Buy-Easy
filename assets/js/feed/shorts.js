import { supabase } from "../shared/supabase.js";
import { socialUser } from "../shared/feed-state.js";

let shortFeedRows=[],shortProfileMap={},shortFilterTerm="",shortObserver=null;
const shortsViewer=document.getElementById("shortsViewer"),shortsScroll=document.getElementById("shortsScroll");
function shortProfileUrl(uid){return "user.html?id="+encodeURIComponent(uid);}
function closeShortsViewer(){shortsViewer.classList.remove("open");document.body.classList.remove("shorts-open");if(shortObserver)shortObserver.disconnect();shortsScroll.replaceChildren();}
 window.addEventListener("reb:close-shorts",closeShortsViewer);
async function openShortsViewer(){
 shortsViewer.classList.add("open");document.body.classList.add("shorts-open");shortsScroll.replaceChildren();
 const loading=document.createElement("div");loading.className="short-empty";loading.textContent="Loading Shorts…";shortsScroll.append(loading);
 try{
  let q=supabase.from("content_posts").select("*").eq("content_type","Short").order("created_at",{ascending:false}).limit(100);
  const term=shortFilterTerm.trim();
  if(term)q=q.or("title.ilike.%"+term+"%,description.ilike.%"+term+"%,creator_name.ilike.%"+term+"%,category.ilike.%"+term+"%");
  const {data,error}=await q;if(error)throw error;
  shortFeedRows=data||[];
  const ids=[...new Set(shortFeedRows.map(x=>x.user_id).filter(Boolean))];
  shortProfileMap={};
  if(ids.length){const {data:profiles}=await supabase.from("profiles").select("id,display_name,avatar_url").in("id",ids);(profiles||[]).forEach(p=>shortProfileMap[p.id]=p);}
  shortsScroll.replaceChildren();
  if(!shortFeedRows.length){const empty=document.createElement("div");empty.className="short-empty";empty.textContent="No Shorts found.";shortsScroll.append(empty);return;}
  const connectedIds=new Set();
  if(socialUser){const {data:connections}=await supabase.from("connections").select("creator_id").eq("connector_id",socialUser.id);(connections||[]).forEach(c=>connectedIds.add(c.creator_id));}
  shortFeedRows.sort((a,b)=>{const ap=connectedIds.has(a.user_id)?1:0,bp=connectedIds.has(b.user_id)?1:0;return bp-ap||new Date(b.created_at||0)-new Date(a.created_at||0);});
  const shortCards=await Promise.all(shortFeedRows.map(post=>renderShortItem(post,connectedIds.has(post.user_id))));
  shortsScroll.append(...shortCards);
  if(requestedPostId){const target=[...shortsScroll.querySelectorAll(".short-item")].find(card=>card.dataset.shortId===requestedPostId);target?.scrollIntoView({block:"start",behavior:"instant"});}
  observeShortVideos();
 }catch(error){shortsScroll.replaceChildren();const fail=document.createElement("div");fail.className="short-empty";fail.textContent="Could not load Shorts: "+error.message;shortsScroll.append(fail);}
}
async function renderShortItem(post,initialConnected){
 const card=document.createElement("section");card.className="short-item";card.dataset.shortId=post.id;
 const video=document.createElement("video");video.className="short-video";video.src=post.video_url||"";video.playsInline=true;video.loop=true;video.muted=true;video.preload="metadata";video.controls=false;
 video.addEventListener("click",()=>{video.muted=!video.muted;});
 card.append(video);
 const gradient=document.createElement("div");gradient.className="short-gradient";card.append(gradient);
 const [likedResult]=await Promise.all([socialUser?supabase.from("content_likes").select("id").eq("post_id",post.id).eq("user_id",socialUser.id).maybeSingle():Promise.resolve({data:null})]);
 let liked=!!likedResult.data,connected=initialConnected;
 const profile=shortProfileMap[post.user_id]||{},avatar=profile.avatar_url||"";
 const actions=document.createElement("div");actions.className="short-actions";
 const addAction=(symbol,label,handler)=>{const wrap=document.createElement("div");const b=document.createElement("button");b.type="button";b.textContent=symbol;b.setAttribute("aria-label",label);b.addEventListener("click",async e=>{e.stopPropagation();await handler(b);});const n=document.createElement("small");n.textContent=label;wrap.append(b,n);actions.append(wrap);return b;};
 addAction(liked?"♥":"♡","Like",async b=>{if(!socialUser){document.getElementById("authOpenButton")?.click();return;}const req=liked?supabase.from("content_likes").delete().eq("post_id",post.id).eq("user_id",socialUser.id):supabase.from("content_likes").insert({post_id:post.id,user_id:socialUser.id});const {error}=await req;if(error)throw error;liked=!liked;b.textContent=liked?"♥":"♡";});
 addAction("💬","Comment",async()=>{if(!socialUser){document.getElementById("authOpenButton")?.click();return;}const body=prompt("Write your comment:");if(body?.trim()){const {error}=await supabase.from("content_comments").insert({post_id:post.id,user_id:socialUser.id,body:body.trim()});if(error)throw error;}});
 addAction("↗","Share",async()=>{const url=location.origin+location.pathname+"?post="+encodeURIComponent(post.id);if(navigator.share)await navigator.share({title:post.title,url});else if(navigator.clipboard)await navigator.clipboard.writeText(url);if(socialUser)await supabase.from("content_shares").insert({post_id:post.id,user_id:socialUser.id});});
 addAction("🔖","Save",async b=>{if(!socialUser){document.getElementById("authOpenButton")?.click();return;}const itemKey=("Short_"+post.title).normalize("NFKC").toLowerCase().replace(/[^a-z0-9_-]+/g,"_").replace(/^_+|_+$/g,"").slice(0,140)||"short_item";const {data:existing}=await supabase.from("saved_items").select("id").eq("user_id",socialUser.id).eq("item_key",itemKey).maybeSingle();if(existing){await supabase.from("saved_items").delete().eq("user_id",socialUser.id).eq("item_key",itemKey);b.textContent="🔖";}else{const {error}=await supabase.from("saved_items").upsert({user_id:socialUser.id,item_key:itemKey,type:"Short",title:post.title||"Short",description:post.description||"",creator:post.creator_name||"Creator",price:String(post.price||""),category:post.category||""},{onConflict:"user_id,item_key"});if(error)throw error;b.textContent="✓";}});
 const caption=document.createElement("div");caption.className="short-caption";
 const owner=document.createElement("div");owner.className="short-owner";
 const avatarImg=document.createElement("img");avatarImg.src=avatar;avatarImg.alt="";avatarImg.onerror=()=>{avatarImg.style.display="none";};
 const ownerLink=document.createElement("button");ownerLink.type="button";ownerLink.textContent=profile.display_name||post.creator_name||"Creator";ownerLink.addEventListener("click",()=>location.href=shortProfileUrl(post.user_id));
 const connect=document.createElement("button");connect.type="button";connect.className="short-connect";connect.textContent=connected?"✓ Connected":"+ Connect";connect.addEventListener("click",async()=>{if(!socialUser){document.getElementById("authOpenButton")?.click();return;}connect.disabled=true;try{const req=connected?supabase.from("connections").delete().eq("connector_id",socialUser.id).eq("creator_id",post.user_id):supabase.from("connections").insert({connector_id:socialUser.id,creator_id:post.user_id});const {error}=await req;if(error)throw error;connected=!connected;connect.textContent=connected?"✓ Connected":"+ Connect";}catch(e){alert("Could not update connection: "+e.message);}finally{connect.disabled=false;}});
 owner.append(avatarImg,ownerLink);if(socialUser?.id!==post.user_id)owner.append(connect);
 const title=document.createElement("p");title.className="short-title";title.textContent=post.title||"";
 const desc=document.createElement("p");desc.className="short-description";desc.textContent=post.description||"";
 const more=document.createElement("button");more.type="button";more.className="short-more";more.textContent="See more";more.addEventListener("click",()=>{desc.classList.toggle("expanded");more.textContent=desc.classList.contains("expanded")?"See less":"See more";});
 caption.append(owner,title,desc,more);card.append(actions,caption);return card;
}
function observeShortVideos(){if(shortObserver)shortObserver.disconnect();shortObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{const video=entry.target.querySelector("video");if(!video)return;if(entry.isIntersecting&&entry.intersectionRatio>=.65){video.play().catch(()=>{});}else video.pause();}),{root:shortsScroll,threshold:[.2,.65,.9]});shortsScroll.querySelectorAll(".short-item").forEach(card=>shortObserver.observe(card));}
document.getElementById("shortsClose").addEventListener("click",closeShortsViewer);
document.getElementById("shortsSearchForm").addEventListener("submit",e=>{e.preventDefault();shortFilterTerm=document.getElementById("shortsSearchInput").value.trim();openShortsViewer();});
let shortsScrollTimer;shortsScroll.addEventListener("scroll",()=>{shortsViewer.classList.add("scrolling");clearTimeout(shortsScrollTimer);shortsScrollTimer=setTimeout(()=>shortsViewer.classList.remove("scrolling"),500);},{passive:true});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&shortsViewer.classList.contains("open"))closeShortsViewer();});
window.addEventListener("reb:open-shorts",openShortsViewer);
