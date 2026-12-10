import { supabase } from "../shared/supabase.js";
import { socialUser } from "../shared/feed-state.js";
import { deleteOwnPost } from "./publishing.js";

const count=async(table,id)=>{const {count,error}=await supabase.from(table).select("id",{count:"exact",head:true}).eq("post_id",id);if(error)throw error;return count||0;};

async function renderPost(post){
 const {data:owner}=await supabase.from("public_profiles").select("display_name").eq("id",post.user_id).maybeSingle();
 const {data:ownerProfile}=await supabase.from("profiles").select("avatar_url").eq("id",post.user_id).maybeSingle();
 const [likes,comments,shares]=await Promise.all([
  count("content_likes",post.id),
  count("content_comments",post.id),
  count("content_shares",post.id)
 ]);
 let liked=false,connected=false;
 if(socialUser){
  const [l,c]=await Promise.all([
   supabase.from("content_likes").select("id").eq("post_id",post.id).eq("user_id",socialUser.id).maybeSingle(),
   supabase.from("connections").select("creator_id").eq("creator_id",post.user_id).eq("connector_id",socialUser.id).maybeSingle()
  ]);
  liked=!!l.data;connected=!!c.data;
 }
 let playableVideoUrl=post.visibility==="private"?"":post.video_url||"";
 if(post.visibility==="private"&&post.video_path&&socialUser?.id===post.user_id){
  const {data:signed,error:signedError}=await supabase.storage.from("private-content").createSignedUrl(post.video_path,900);
  if(signedError)console.warn("Could not prepare private video:",signedError.message);
  playableVideoUrl=signed?.signedUrl||"";
 }else if(!playableVideoUrl&&post.video_path&&String(post.price||"").startsWith("Paid")){
  const {data:signed}=await supabase.storage.from("paid-content").createSignedUrl(post.video_path,1800);
  playableVideoUrl=signed?.signedUrl||"";
 }
 const {data:contentRecord}=await supabase.from("contents").select("id,author_name").eq("legacy_post_id",post.id).maybeSingle();
 const detailAssets={};let hasPaidAccess=!!(post.video_path&&!post.video_url&&playableVideoUrl);
 if(contentRecord?.id){
  const {data:fileRows,error:fileError}=await supabase.from("content_files").select("bucket_id,storage_path,original_filename,mime_type,file_role").eq("content_id",contentRecord.id);
  if(fileError)console.warn("Could not load content file metadata:",fileError.message);
  for(const file of fileRows||[]){
   let url="";
   if(file.bucket_id==="private-content"){
    if(!socialUser||socialUser.id!==post.user_id)continue;
    const {data:signed,error:signedError}=await supabase.storage.from("private-content").createSignedUrl(file.storage_path,900);
    if(signedError||!signed?.signedUrl)continue;
    url=signed.signedUrl;hasPaidAccess=true;
   }else if(file.bucket_id==="paid-content"){
    if(!socialUser)continue;
    const {data:signed,error:signedError}=await supabase.storage.from("paid-content").createSignedUrl(file.storage_path,900);
    if(signedError||!signed?.signedUrl)continue;
    url=signed.signedUrl;hasPaidAccess=true;
   }else{
    url=supabase.storage.from(file.bucket_id).getPublicUrl(file.storage_path).data.publicUrl;
   }
   if(file.file_role==="book_pdf")Object.assign(detailAssets,{pdfUrl:url,pdfName:file.original_filename});
   if(file.file_role==="digital_product_file")Object.assign(detailAssets,{fileUrl:url,fileName:file.original_filename});
   if(file.file_role==="free_preview")Object.assign(detailAssets,{previewUrl:url,previewName:file.original_filename});
   if(file.file_role==="course_material")Object.assign(detailAssets,{materialUrl:url,materialName:file.original_filename});
  }
 }
 // For a bundled course, load its paired book and reuse its single thumbnail.
 let bundleBookPost=null,bundleBookAuthor="";
 if(post.bundle_id&&post.bundle_role==="course"){
  const {data:bundleBook,error:bundleBookError}=await supabase.from("content_posts").select("id,title,description,category,price,visibility,user_id,thumbnail_data_url,seller_country_code,seller_currency,seller_price_amount").eq("bundle_id",post.bundle_id).eq("bundle_role","book").maybeSingle();
  if(bundleBookError)console.warn("Could not load bundled book:",bundleBookError.message);
  if(bundleBook){
   bundleBookPost=bundleBook;
   detailAssets.bundleBookTitle=bundleBook.title||"Included book";
   const {data:bookContent}=await supabase.from("contents").select("id,author_name").eq("legacy_post_id",bundleBook.id).maybeSingle();
   bundleBookAuthor=bookContent?.author_name||"";
   if(bookContent?.id){
    const {data:bookFiles}=await supabase.from("content_files").select("bucket_id,storage_path,original_filename,file_role").eq("content_id",bookContent.id).eq("file_role","book_pdf").limit(1);
    const bookFile=bookFiles?.[0];
    if(bookFile){
     if(bookFile.bucket_id==="private-content"){
      if(socialUser?.id===bundleBook.user_id){const {data:signedBook}=await supabase.storage.from("private-content").createSignedUrl(bookFile.storage_path,900);if(signedBook?.signedUrl){detailAssets.pdfUrl=signedBook.signedUrl;detailAssets.pdfName=bookFile.original_filename;hasPaidAccess=true;}}
     }else if(bookFile.bucket_id==="paid-content"){
      if(socialUser){const {data:signedBook}=await supabase.storage.from("paid-content").createSignedUrl(bookFile.storage_path,900);if(signedBook?.signedUrl){detailAssets.pdfUrl=signedBook.signedUrl;detailAssets.pdfName=bookFile.original_filename;hasPaidAccess=true;}}
     }else{
      detailAssets.pdfUrl=supabase.storage.from(bookFile.bucket_id).getPublicUrl(bookFile.storage_path).data.publicUrl;
      detailAssets.pdfName=bookFile.original_filename;
     }
    }
   }
  }
 }
 const activeFeedFilter=window.rebGetHomeFeedState?.().activeFeedFilter||"All";
 const showBundleCard=!!bundleBookPost&&activeFeedFilter!=="Video";
 const isVideoPost=["Video","Short","Course"].includes(post.content_type)||(post.content_type==="Digital Product"&&!!playableVideoUrl);
 const card=document.createElement("article");card.className="feed-card";card.dataset.remotePostId=post.id;card.dataset.contentType=post.content_type;
 const thumb=document.createElement("div");thumb.className="thumb";thumb.style.cssText="--c1:#174d68;--c2:#273a78";
 const cardThumbnail=showBundleCard?(bundleBookPost?.thumbnail_data_url||post.thumbnail_data_url):post.thumbnail_data_url;
 if(cardThumbnail)thumb.style.background="center/cover no-repeat url("+JSON.stringify(cardThumbnail)+")";
 else{const ic=document.createElement("span");ic.className="thumb-icon";ic.textContent=post.content_type==="Book"?"📘":post.content_type==="Course"?"🎓":post.content_type==="Video"?"▶️":post.content_type==="Short"?"📱":"💎";thumb.append(ic);}
 const kind=document.createElement("span");kind.className="kind";kind.textContent=showBundleCard?"BOOK + COURSE":post.content_type.toUpperCase();thumb.append(kind);
 const isBundleCard=showBundleCard;
 const isProductVideoCard=post.content_type==="Digital Product"&&!!playableVideoUrl;
 if(isBundleCard||isProductVideoCard){
  card.classList.add("feed-card--composite");
  card.classList.add(isBundleCard?"feed-card--bundle":"feed-card--product-video");
  const composite=document.createElement("div");composite.className="feed-composite";
  const makePart=(label,text,image,icon)=>{
   const part=document.createElement("div");part.className="composite-part";
   if(image)part.style.backgroundImage="url("+JSON.stringify(image)+")";
   const badge=document.createElement("span");badge.className="composite-part-label";badge.textContent=label;
   const symbol=document.createElement("span");symbol.className="composite-part-icon";symbol.textContent=icon;
   const caption=document.createElement("strong");caption.className="composite-part-title";caption.textContent=text||label;
   part.append(badge,symbol,caption);return part;
  };
  if(isBundleCard){
   const bookPart=makePart("BOOK",bundleBookPost.title||"Included book",bundleBookPost.thumbnail_data_url||cardThumbnail,"📘");
   const coursePart=makePart("COURSE · FREE",post.title||"Course video",post.thumbnail_data_url||cardThumbnail,"▶️");
   composite.append(bookPart,coursePart);
  }else{
   const productPart=makePart("PRODUCT",post.title||"Digital product",post.thumbnail_data_url,"💎");
   const videoPart=document.createElement("div");videoPart.className="composite-part";
   const badge=document.createElement("span");badge.className="composite-part-label";badge.textContent="FREE VIDEO";
   const player=document.createElement("video");player.className="composite-video";player.src=playableVideoUrl;player.controls=true;player.playsInline=true;player.preload="metadata";player.muted=true;
   player.addEventListener("click",event=>event.stopPropagation());
   const caption=document.createElement("strong");caption.className="composite-part-title";caption.textContent="Watch product video";
   videoPart.append(player,badge,caption);composite.append(productPart,videoPart);
  }
  card.append(composite);
 }else{
  if(post.content_type==="Short")card.classList.add("feed-card--short");
  else if(post.content_type==="Book"||post.content_type==="Digital Product")card.classList.add("feed-card--compact");
  else if(post.content_type==="Video"||post.content_type==="Course")card.classList.add("feed-card--wide-mobile");
  card.append(thumb);
 }
 const info=document.createElement("div");info.className="card-info";
 const title=document.createElement("h2");title.className="card-title";title.textContent=showBundleCard?bundleBookPost.title+" + "+post.title:post.title;
 const desc=document.createElement("p");desc.className="card-desc";desc.textContent=showBundleCard&&activeFeedFilter==="Book"?(bundleBookPost.description||post.description):post.description;
 const meta=document.createElement("div");meta.className="meta";
 const stockRemaining=post.content_type==="Digital Product"&&post.inventory_mode!=="unlimited"?Math.max(0,Number(post.inventory_quantity||0)-Number(post.inventory_sold||0)-Number(post.inventory_reserved||0)):null;
 const stockText=stockRemaining===null?"":stockRemaining===0?" · Sold Out":" · "+stockRemaining+" left";
 const authorName=(showBundleCard?bundleBookAuthor:contentRecord?.author_name)||"";
 const cardPrice=showBundleCard?"Book: "+(bundleBookPost.price||"Free")+" · Course: Free":(post.price||"Free");
 meta.textContent=(owner?.display_name||post.creator_name||"Creator")+(authorName?" · Author: "+authorName:"")+" · "+cardPrice+stockText+(post.location_name?" · 📍 "+post.location_name:"");
 info.append(title,desc,meta);card.append(info);
 const line=document.createElement("div");line.className="social-owner";
 const ownerAvatar=document.createElement("img");ownerAvatar.src=ownerProfile?.avatar_url||"";ownerAvatar.alt="";ownerAvatar.style.cssText="width:28px;height:28px;border-radius:50%;object-fit:cover;vertical-align:middle;margin-right:7px;cursor:pointer";ownerAvatar.addEventListener("click",e=>{e.stopPropagation();location.href="user.html?id="+encodeURIComponent(post.user_id);});
 const ownerLink=document.createElement("a");ownerLink.href="user.html?id="+encodeURIComponent(post.user_id);ownerLink.textContent=owner?.display_name||post.creator_name||"Creator";ownerLink.style.cssText="color:#a8f0e5;font-weight:700;text-decoration:none";
 line.append(ownerAvatar,ownerLink);
 const postDate=post.created_at?new Date(post.created_at).toLocaleDateString():"";
 const stats=document.createElement("small");stats.style.cssText="display:block;color:#8fa4be;font-size:10px;margin-left:45px";
 const updateStats=()=>{stats.textContent=(isVideoPost?"Views: "+Number(post.view_count||0):"")+(postDate?(isVideoPost?" · ":"")+postDate:"");};
 updateStats();line.append(stats);
 if(playableVideoUrl&&post.content_type!=="Digital Product"&&!isBundleCard){
  const player=document.createElement("video");player.className="feed-video";player.src=playableVideoUrl;player.controls=true;player.playsInline=true;player.preload="metadata";
  player.addEventListener("click",e=>e.stopPropagation());
  let viewRecorded=false;
  player.addEventListener("play",async()=>{
   if(viewRecorded)return;
   viewRecorded=true;
   let viewerKey="";
   if(socialUser)viewerKey="user:"+socialUser.id;
   else{
    try{let guestKey=localStorage.getItem("reb_viewer_key")||"";if(!guestKey){guestKey=crypto.randomUUID();localStorage.setItem("reb_viewer_key",guestKey);}viewerKey="guest:"+guestKey;}
    catch(_){viewerKey="guest:"+crypto.randomUUID();}
   }
   const {error}=await supabase.from("content_post_views").insert({post_id:post.id,viewer_key:viewerKey});
   if(error&&error.code!=="23505"){viewRecorded=false;console.warn("Could not record video view:",error.message);return;}
   if(!error){post.view_count=Number(post.view_count||0)+1;updateStats();}
  });
  card.insertBefore(player,info);
 }
 card.append(line);
 const bar=document.createElement("div");bar.className="social-bar";
 const actions=[["like","👍 Like",likes,liked],["comment","💬 Comment",comments,false],["share","↗ Share",shares,false]];
 if(!socialUser||socialUser.id!==post.user_id)actions.push(["connect",connected?"✓ Connected":"+ Connect",null,connected]);
 for(const [kindLabel,label,n,active] of actions){
  const b=document.createElement("button");b.type="button";b.classList.toggle("active",!!active);b.textContent=label+(n===null?"":" · "+n);
  b.addEventListener("click",async e=>{
   e.stopPropagation();
   if(!socialUser){alert("Sign in with Google to do this.");document.getElementById("authOpenButton")?.click();return;}
   b.disabled=true;
   try{
    if(kindLabel==="like"){
     if(liked){const {error}=await supabase.from("content_likes").delete().eq("post_id",post.id).eq("user_id",socialUser.id);if(error)throw error;}
     else{const {error}=await supabase.from("content_likes").insert({post_id:post.id,user_id:socialUser.id});if(error)throw error;}
    }
    if(kindLabel==="connect"){
     if(connected){const {error}=await supabase.from("connections").delete().eq("connector_id",socialUser.id).eq("creator_id",post.user_id);if(error)throw error;}
     else{const {error}=await supabase.from("connections").insert({connector_id:socialUser.id,creator_id:post.user_id});if(error)throw error;}
    }
    if(kindLabel==="comment"){
     const body=prompt("Write your comment:");
     if(!body||!body.trim())return;
     const {error}=await supabase.from("content_comments").insert({post_id:post.id,user_id:socialUser.id,body:body.trim()});
     if(error)throw error;
    }
    if(kindLabel==="share"){
     const url=location.origin+location.pathname+"?post="+post.id;
     if(navigator.share)await navigator.share({title:post.title,url});
     else if(navigator.clipboard){await navigator.clipboard.writeText(url);alert("Link copied.");}
     const {error}=await supabase.from("content_shares").insert({post_id:post.id,user_id:socialUser.id});
     if(error)throw error;
    }
    window.dispatchEvent(new Event("reb:feed-rendered"));
   }catch(err){if(err.name!=="AbortError")alert("Action could not be completed: "+err.message);}
   finally{b.disabled=false;}
  });
  bar.append(b);
 }
 card.append(bar);
 if(socialUser&&socialUser.id===post.user_id){
  const del=document.createElement("button");del.type="button";del.textContent="🗑 Delete";del.className="owner-delete";
  del.addEventListener("click",async event=>{
   event.stopPropagation();
   if(!confirm("Delete this upload? If it has purchases, it will be hidden instead so buyers keep their access."))return;
   del.disabled=true;
   try{const result=await deleteOwnPost(post);card.remove();if(result.hidden)alert("This upload has previous purchases, so it was hidden from public view instead of permanently deleted.");else alert("Upload deleted.");}
   catch(error){alert("Could not delete this upload: "+error.message);del.disabled=false;}
  });
  bar.append(del);
 }
 const bundleNote=post.bundle_id?(post.bundle_role==="book"?"Book + Course bundle":"Included Course · Free"):"";
 const detailItem={type:post.content_type,title:bundleBookPost?bundleBookPost.title+" + "+post.title:post.title,desc:post.description,creator:owner?.display_name||post.creator_name||"Creator",price:post.price||"Free",postId:post.id,category:post.category||"",seller_country_code:post.seller_country_code||null,seller_currency:post.seller_currency||null,seller_price_amount:Number(post.seller_price_amount||0),videoUrl:playableVideoUrl||"",hasPaidAccess,...detailAssets};
 if(bundleNote)detailItem.bundleLabel=post.bundle_role==="course"?"Book + Course · Includes book PDF":bundleNote;
 if(bundleBookPost){detailItem.bundleBookPostId=bundleBookPost.id;detailItem.bundleBookPrice=bundleBookPost.price||"Free";detailItem.bundleBookSellerCountryCode=bundleBookPost.seller_country_code||null;detailItem.bundleBookSellerCurrency=bundleBookPost.seller_currency||null;detailItem.bundleBookSellerPriceAmount=Number(bundleBookPost.seller_price_amount||0);}
 card.tabIndex=0;card.setAttribute("role","button");card.setAttribute("aria-label","Open "+(post.title||"content"));
 const openCard=()=>{
  if(post.content_type==="Short")window.dispatchEvent(new CustomEvent("reb:open-shorts",{detail:{postId:post.id}}));
  else window.rebShowDetails?.(detailItem);
 };
 card.addEventListener("click",event=>{if(event.target.closest("button,a,video"))return;openCard();});
 card.addEventListener("keydown",event=>{if((event.key==="Enter"||event.key===" ")&&event.target===card){event.preventDefault();openCard();}});

 const box=document.createElement("div");box.className="social-comments";
 const {data:rows,error:commentsError}=await supabase.from("content_comments").select("body").eq("post_id",post.id).order("created_at",{ascending:false}).limit(3);
 if(commentsError)console.warn("Could not load comments:",commentsError.message);
 for(const row of rows||[]){const p=document.createElement("div");p.className="social-comment";p.textContent=row.body;box.append(p);}
 if(box.childNodes.length)card.append(box);
 return card;
}

export { renderPost };
