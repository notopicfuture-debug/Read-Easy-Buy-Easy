import {createClient} from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
const db=createClient("https://hnqwdyrhhqgxcqjmgfoh.supabase.co","sb_publishable_WaqdbyKHBe7B9PP-Nkef4w_sniIovAM");
const el=id=>document.getElementById(id),uid=new URLSearchParams(location.search).get("id");
let viewer=null,connected=false;
const backLink=document.querySelector(".top a");
backLink?.addEventListener("click",event=>{
 try{if(document.referrer&&new URL(document.referrer).origin===location.origin){event.preventDefault();history.back();}}catch{}
});
function setText(id,value){el(id).textContent=value||"";}
async function init(){
 if(!uid){setText("profileStatus","Profile ID is missing.");return;}
 const {data:{session}}=await db.auth.getSession();viewer=session?.user||null;
 const [profileResult,publicResult,postsResult,connectedResult,connectorsResult]=await Promise.all([
  db.from("profiles").select("id,display_name,avatar_url,bio").eq("id",uid).maybeSingle(),
  db.from("public_profiles").select("id,display_name").eq("id",uid).maybeSingle(),
  db.from("content_posts").select("id,user_id,title,content_type,description,created_at,thumbnail_data_url,video_url,video_path,price,is_published").eq("user_id",uid).order("created_at",{ascending:false}).limit(100),
  db.from("connections").select("creator_id",{count:"exact",head:true}).eq("connector_id",uid),
  db.from("connections").select("connector_id",{count:"exact",head:true}).eq("creator_id",uid)
 ]);
 const profile=profileResult.data||{},publicProfile=publicResult.data||{};
 setText("userName",profile.display_name||publicProfile.display_name||"User");
 setText("userBio",profile.bio||"");
 setText("userId","User ID: "+uid);
 el("userAvatar").src=profile.avatar_url||"";
 setText("connectedCount",String(connectedResult.count??0));setText("connectorsCount",String(connectorsResult.count??0));
 if(viewer&&viewer.id!==uid){
  const {data}=await db.from("connections").select("creator_id").eq("connector_id",viewer.id).eq("creator_id",uid).maybeSingle();connected=!!data;
  el("connectButton").hidden=false;el("connectButton").textContent=connected?"✓ Connected":"+ Connect";
 }
 el("connectButton").addEventListener("click",async()=>{
  if(!viewer){location.href="index.html";return;}
  el("connectButton").disabled=true;
  try{const req=connected?db.from("connections").delete().eq("connector_id",viewer.id).eq("creator_id",uid):db.from("connections").insert({connector_id:viewer.id,creator_id:uid});const {error}=await req;if(error)throw error;connected=!connected;el("connectButton").textContent=connected?"✓ Connected":"+ Connect";const {count}=await db.from("connections").select("connector_id",{count:"exact",head:true}).eq("creator_id",uid);setText("connectorsCount",String(count??0));}
  catch(e){setText("profileStatus","Could not update connection: "+e.message);}
  finally{el("connectButton").disabled=false;}
 });
 const root=el("userPosts");root.replaceChildren();
 if(postsResult.error){setText("profileStatus","Could not load uploads: "+postsResult.error.message);return;}
 const visiblePosts=(postsResult.data||[]).filter(post=>post.is_published!==false||viewer?.id===uid);
 if(!visiblePosts.length){root.innerHTML='<p class="status">No public uploads yet.</p>';return;}
 const postIds=visiblePosts.map(post=>post.id);
 const {data:contentRows,error:contentRowsError}=await db.from("contents").select("legacy_post_id,author_name").in("legacy_post_id",postIds);
 if(contentRowsError)console.warn("Could not load book author names:",contentRowsError.message);
 const authorMap=new Map((contentRows||[]).map(row=>[row.legacy_post_id,row.author_name]));
 async function deleteProfileUpload(post){
  if(!viewer||viewer.id!==uid||post.user_id!==viewer.id)throw new Error("Only the uploader can delete this content.");
  const {data:content,error:contentError}=await db.from("contents").select("id").eq("legacy_post_id",post.id).maybeSingle();
  if(contentError)throw contentError;
  if(content?.id){
   const {count:purchaseCount,error:purchaseError}=await db.from("purchases").select("id",{count:"exact",head:true}).eq("content_id",content.id);
   if(purchaseError)throw purchaseError;
   if(Number(purchaseCount||0)>0){
    const {error}=await db.from("content_posts").update({is_published:false}).eq("id",post.id).eq("user_id",viewer.id);
    if(error)throw error;return {hidden:true};
   }
  }
  const {data:fileRows,error:fileError}=content?.id?await db.from("content_files").select("bucket_id,storage_path").eq("content_id",content.id):{data:[],error:null};
  if(fileError)throw fileError;
  if(content?.id){const {error}=await db.from("contents").delete().eq("id",content.id).eq("owner_id",viewer.id);if(error)throw error;}
  const {data:deleted,error:postDeleteError}=await db.from("content_posts").delete().eq("id",post.id).eq("user_id",viewer.id).select("id").maybeSingle();
  if(postDeleteError)throw postDeleteError;if(!deleted)throw new Error("Delete was not permitted. Sign in again and retry.");
  const buckets=new Map();
  for(const file of fileRows||[]){if(!file.bucket_id||!file.storage_path)continue;if(!buckets.has(file.bucket_id))buckets.set(file.bucket_id,[]);buckets.get(file.bucket_id).push(file.storage_path);}
  if(post.video_path&&!((fileRows||[]).some(file=>file.storage_path===post.video_path))){const bucket=String(post.price||"").toLowerCase().startsWith("paid")?"paid-content":"creator-media";if(!buckets.has(bucket))buckets.set(bucket,[]);buckets.get(bucket).push(post.video_path);}
  for(const [bucket,paths] of buckets){const {error}=await db.storage.from(bucket).remove([...new Set(paths)]);if(error)console.warn("Storage cleanup after deletion:",error.message);}
  return {hidden:false};
 }
 for(const post of visiblePosts){
  const card=document.createElement("article");card.className="post";
  const paid=String(post.price||"").toLowerCase().startsWith("paid");
  let playableUrl=post.video_url||"";
  if(!playableUrl&&post.video_path&&!paid)playableUrl=db.storage.from("creator-media").getPublicUrl(post.video_path).data.publicUrl;
  if(!playableUrl&&post.video_path&&paid&&viewer?.id===uid){const {data:signed}=await db.storage.from("paid-content").createSignedUrl(post.video_path,1800);playableUrl=signed?.signedUrl||"";}
  if(playableUrl){
   const video=document.createElement("video");video.src=playableUrl;video.controls=true;video.playsInline=true;video.preload="metadata";video.addEventListener("click",event=>event.stopPropagation());card.append(video);
  }else if(post.thumbnail_data_url){
   const image=document.createElement("img");image.src=post.thumbnail_data_url;image.alt="";image.style.cssText="width:100%;max-height:190px;object-fit:cover;border-radius:12px;margin-bottom:10px";card.append(image);
  }
  const head=document.createElement("div");head.className="post-head";
  const info=document.createElement("div"),kind=document.createElement("div"),title=document.createElement("h3"),desc=document.createElement("p");
  kind.className="kind";kind.textContent=post.content_type||"CONTENT";title.textContent=post.title||"Untitled";desc.textContent=post.description||"";
  info.append(kind,title,desc);
  const author=authorMap.get(post.id);if(author){const a=document.createElement("div");a.className="author";a.textContent="Author: "+author;info.append(a);}
  head.append(info);card.append(head);
  const actions=document.createElement("div");actions.className="post-actions";
  const open=document.createElement("a");open.href="index.html?post="+encodeURIComponent(post.id);open.textContent="Open in feed";actions.append(open);
  if(viewer?.id===uid){
   const del=document.createElement("button");del.type="button";del.textContent="Delete upload";
   del.addEventListener("click",async()=>{
    if(!confirm("Delete this upload? If it has purchases, it will be hidden instead so buyers keep their access."))return;
    del.disabled=true;
    try{const result=await deleteProfileUpload(post);card.remove();if(result.hidden)alert("This upload has previous purchases, so it was hidden from public view instead of permanently deleted.");else alert("Upload deleted.");}
    catch(error){alert("Could not delete this upload: "+error.message);del.disabled=false;}
   });
   actions.append(del);
  }
  card.append(actions);root.append(card);
 }
}
init().catch(e=>setText("profileStatus","Could not load profile: "+e.message));
