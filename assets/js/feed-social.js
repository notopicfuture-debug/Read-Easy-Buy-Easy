const supabase=window.rebSupabase;
let socialUser=null,remotePosts=[],loadingPosts=false,feedReloadRequested=false;const feedRoot=document.getElementById("homeFeed");
const count=async(table,id)=>{const {count,error}=await supabase.from(table).select("id",{count:"exact",head:true}).eq("post_id",id);if(error)throw error;return count||0;};
async function deleteOwnPost(post){
 if(!socialUser||socialUser.id!==post.user_id)throw new Error("Only the uploader can delete this content.");
 const {data:content,error:contentError}=await supabase.from("contents").select("id").eq("legacy_post_id",post.id).maybeSingle();
 if(contentError)throw contentError;
 if(content?.id){
  const {count:purchaseCount,error:purchaseError}=await supabase.from("purchases").select("id",{count:"exact",head:true}).eq("content_id",content.id);
  if(purchaseError)throw purchaseError;
  if(Number(purchaseCount||0)>0){
   const {error}=await supabase.from("content_posts").update({is_published:false}).eq("id",post.id).eq("user_id",socialUser.id);
   if(error)throw error;return {hidden:true};
  }
 }
 const {data:fileRows,error:fileError}=content?.id?await supabase.from("content_files").select("bucket_id,storage_path").eq("content_id",content.id):{data:[],error:null};
 if(fileError)throw fileError;
 if(content?.id){const {error}=await supabase.from("contents").delete().eq("id",content.id).eq("owner_id",socialUser.id);if(error)throw error;}
 const {data:deletedPost,error:postDeleteError}=await supabase.from("content_posts").delete().eq("id",post.id).eq("user_id",socialUser.id).select("id").maybeSingle();
 if(postDeleteError)throw postDeleteError;if(!deletedPost)throw new Error("Delete was not permitted. Please sign in again and retry.");
 const buckets=new Map();
 for(const file of fileRows||[]){if(!file.bucket_id||!file.storage_path)continue;if(!buckets.has(file.bucket_id))buckets.set(file.bucket_id,[]);buckets.get(file.bucket_id).push(file.storage_path);}
 if(post.video_path&&!((fileRows||[]).some(file=>file.storage_path===post.video_path))){const bucket=post.visibility==="private"?"private-content":String(post.price||"").toLowerCase().startsWith("paid")?"paid-content":"creator-media";if(!buckets.has(bucket))buckets.set(bucket,[]);buckets.get(bucket).push(post.video_path);}
 for(const [bucket,paths] of buckets){const {error}=await supabase.storage.from(bucket).remove([...new Set(paths)]);if(error)console.warn("Storage cleanup after deletion:",error.message);}
 return {hidden:false};
}

async function publishItems(items){
 const createdPosts=[],createdContentIds=[],createdCourseIds=[],uploadedObjects=[],publishNowPostIds=[],publishNowContentIds=[],publishNowCourseIds=[];
 const {data:{session},error:sessionError}=await supabase.auth.getSession();
 if(sessionError)throw sessionError;
 socialUser=session?.user||null;
 if(!socialUser)throw new Error("Please sign in before publishing.");
 const extFor=file=>{
  const name=String(file?.name||"").split(".").pop().toLowerCase();
  const map={"jpeg":"jpg","jpg":"jpg","png":"png","webp":"webp","pdf":"pdf","mp4":"mp4","webm":"webm","mov":"mov","m4v":"m4v","ogv":"ogv"};
  return map[name]||({"image/jpeg":"jpg","image/png":"png","image/webp":"webp","application/pdf":"pdf","video/mp4":"mp4","video/webm":"webm","video/quicktime":"mov","video/x-m4v":"m4v","video/ogg":"ogv"})[file?.type]||"bin";
 };
 const uploadAsset=async(postId,contentId,file,role,isPaid=false,thumbnail=false,isPrivate=false)=>{
  if(!file)return null;
  if(file.size>50*1024*1024)throw new Error("This Supabase project is currently on the Free plan, whose global upload limit is 50 MB per file. The app is prepared for 5 GB uploads, but Supabase Pro and a 5 GB global Storage limit are required before files larger than 50 MB can upload.");
  const bucket=isPrivate?"private-content":isPaid?"paid-content":thumbnail?"public-thumbnails":"creator-media";
  const ext=extFor(file),id=crypto.randomUUID();
  const path=(isPrivate||isPaid)?socialUser.id+"/"+contentId+"/"+role+"-"+id+"."+ext:
    thumbnail?socialUser.id+"/thumbnails/"+postId+"-"+id+"."+ext:
    socialUser.id+"/"+role+"s/"+postId+"-"+id+"."+ext;
  if(file.size>5*1024*1024*1024)throw new Error("Each uploaded file must be 5 GB or smaller.");
  if(file.size>6*1024*1024){
   const {data:{session},error:sessionError}=await supabase.auth.getSession();
   if(sessionError)throw sessionError;
   if(!session?.access_token)throw new Error("Your sign-in session expired. Please sign in again.");
   await new Promise((resolve,reject)=>{
    const upload=new TusUpload(file,{
     endpoint:"https://hnqwdyrhhqgxcqjmgfoh.storage.supabase.co/storage/v1/upload/resumable",
     retryDelays:[0,3000,5000,10000,20000],
     headers:{authorization:"Bearer "+session.access_token,apikey:"sb_publishable_WaqdbyKHBe7B9PP-Nkef4w_sniIovAM","x-upsert":"false"},
     uploadDataDuringCreation:true,removeFingerprintOnSuccess:true,chunkSize:6*1024*1024,
     metadata:{bucketName:bucket,objectName:path,contentType:file.type||"application/octet-stream",cacheControl:"3600",metadata:JSON.stringify({owner_id:socialUser.id,content_id:contentId,file_role:role})},
     onError:reject,onSuccess:resolve
    });
    upload.findPreviousUploads().then(previous=>{if(previous.length)upload.resumeFromPreviousUpload(previous[0]);upload.start();}).catch(reject);
   });
  }else{
   const {error:uploadError}=await supabase.storage.from(bucket).upload(path,file,{upsert:false,contentType:file.type||"application/octet-stream"});
   if(uploadError)throw uploadError;
  }
  uploadedObjects.push({bucket,path});
  const {data:record,error:recordError}=await supabase.from("content_files").insert({
   content_id:contentId,owner_id:socialUser.id,bucket_id:bucket,storage_path:path,
   original_filename:file.name||role+"."+ext,mime_type:file.type||null,
   file_size_bytes:file.size||0,file_role:role,is_downloadable:["book_pdf","course_material","digital_product_file"].includes(role)
  }).select("id").single();
  if(recordError)throw recordError;
  const publicUrl=(isPaid||isPrivate)?"":supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  return {id:record.id,bucket,path,url:publicUrl};
 };
 try{
  for(const item of items){
   const isPaidBook=item.type==="Book"&&String(item.price||"").toLowerCase().startsWith("paid");
   const isPaidProduct=item.type==="Digital Product";
   const isPrivate=(item.visibility||"public")==="private";
   const payload={
    user_id:socialUser.id,content_type:item.type,title:item.title,description:item.desc||"",
    creator_name:socialUser.user_metadata?.full_name||socialUser.user_metadata?.name||"Creator",
    category:item.category||"",price:String(item.price||"Free"),thumbnail_data_url:"",
    seller_country_code:item.seller_country_code||null,seller_currency:item.seller_currency||null,
    seller_price_amount:Number(item.seller_price_amount||0),
    inventory_mode:item.type==="Digital Product"?(item.inventoryMode||"unlimited"):"unlimited",
    inventory_quantity:item.type==="Digital Product"&&item.inventoryMode!=="unlimited"?Number(item.inventoryQuantity||1):null,
    bundle_id:item.bundleId||null,bundle_role:item.bundleRole||null,visibility:item.visibility||"public",scheduled_publish_at:item.scheduledPublishAt||null,location_name:item.locationName||null,is_published:false
   };
   const {data:post,error:postError}=await supabase.from("content_posts").insert(payload).select().single();
   if(postError)throw postError;
   createdPosts.push(post.id);item.postId=post.id;
   const {data:content,error:contentError}=await supabase.from("contents").select("id").eq("legacy_post_id",post.id).single();
   if(contentError||!content?.id)throw contentError||new Error("Commerce content record was not created.");
   const contentId=content.id;createdContentIds.push(contentId);if((item.visibility||"public")==="public"&&!item.scheduledPublishAt){publishNowPostIds.push(post.id);publishNowContentIds.push(contentId);}
   const {error:draftError}=await supabase.from("contents").update({status:"draft"}).eq("id",contentId).eq("owner_id",socialUser.id);
   if(draftError)throw draftError;
   const files={};
   if(item.thumbnail){
    const thumbResponse=await fetch(item.thumbnail);
    if(!thumbResponse.ok)throw new Error("Could not prepare the thumbnail image.");
    const thumbBlob=await thumbResponse.blob();
    const thumbFile=new File([thumbBlob],"thumbnail."+extFor({type:thumbBlob.type}),{type:thumbBlob.type||"image/jpeg"});
    files.thumbnail=await uploadAsset(post.id,contentId,thumbFile,"thumbnail",false,true,isPrivate);
    const {error:updateThumbError}=await supabase.from("content_posts").update({thumbnail_data_url:files.thumbnail.url}).eq("id",post.id).eq("user_id",socialUser.id);
    if(updateThumbError)throw updateThumbError;
    const {error:updateContentThumbError}=await supabase.from("contents").update({thumbnail_path:files.thumbnail.path}).eq("id",contentId).eq("owner_id",socialUser.id);
    if(updateContentThumbError)throw updateContentThumbError;
   }
   if(item.videoFile){
    const paidVideo=item.type==="Course"&&String(item.price||"").toLowerCase().startsWith("paid");
    const video=await uploadAsset(post.id,contentId,item.videoFile,"video",paidVideo,false,isPrivate);
    files.video=video;
    const update={video_path:video.path,video_mime_type:item.videoFile.type,video_size_bytes:item.videoFile.size};
    if(!paidVideo)update.video_url=video.url;
    const {error:updateVideoError}=await supabase.from("content_posts").update(update).eq("id",post.id).eq("user_id",socialUser.id);
    if(updateVideoError)throw updateVideoError;
    const {data:videoRow,error:videoRowError}=await supabase.from("videos").insert({
     content_id:contentId,owner_id:socialUser.id,storage_path:video.path,
     external_video_url:video.url||null,aspect_ratio:item.type==="Short"?"9:16":"16:9"
    }).select("id").single();
    if(videoRowError)throw videoRowError;
    files.videoRecordId=videoRow.id;
   }
   if(item.pdfFile){
    files.bookPdf=await uploadAsset(post.id,contentId,item.pdfFile,"book_pdf",isPaidBook,false,isPrivate);
    const {error:bookError}=await supabase.from("books").insert({
     content_id:contentId,owner_id:socialUser.id,pdf_file_id:files.bookPdf.id,
     language_code:item.language||null
    });
    if(bookError)throw bookError;
    if(item.author){
     const {error:authorError}=await supabase.from("contents").update({author_name:item.author}).eq("id",contentId).eq("owner_id",socialUser.id);
     if(authorError)throw authorError;
    }
   }
   if(item.type==="Course"){
    const {data:courseRow,error:courseError}=await supabase.from("courses").insert({content_id:contentId,owner_id:socialUser.id,total_lessons:1}).select("id").single();
    if(courseError)throw courseError;
    createdCourseIds.push(courseRow.id);if((item.visibility||"public")==="public"&&!item.scheduledPublishAt)publishNowCourseIds.push(courseRow.id);
    const {error:lessonError}=await supabase.from("course_lessons").insert({
     course_id:courseRow.id,owner_id:socialUser.id,title:(item.title||"Course")+" · Lesson 1",
     description:item.desc||"",video_id:files.videoRecordId,lesson_order:1,is_preview:false
    });
    if(lessonError)throw lessonError;
   }
   if(item.previewFile){
    files.preview=await uploadAsset(post.id,contentId,item.previewFile,"free_preview",false,false,isPrivate);
   }
   if(item.productFile){
    files.product=await uploadAsset(post.id,contentId,item.productFile,"digital_product_file",isPaidProduct,false,isPrivate);
   }
   if(item.type==="Digital Product"){
    const deliveryMode=item.productFile&&item.videoFile?"both":item.productFile?"download":"online";
    const {error:productError}=await supabase.from("digital_products").insert({content_id:contentId,owner_id:socialUser.id,delivery_mode:deliveryMode,access_url:null});
    if(productError)throw productError;
   }
  }
  if(publishNowContentIds.length){
   const {error:contentPublishError}=await supabase.from("contents").update({status:"published",published_at:new Date().toISOString()}).in("id",publishNowContentIds).eq("owner_id",socialUser.id);
   if(contentPublishError)throw contentPublishError;
  }
  if(publishNowCourseIds.length){
   const {error:lessonPublishError}=await supabase.from("course_lessons").update({is_preview:true}).in("course_id",publishNowCourseIds).eq("owner_id",socialUser.id);
   if(lessonPublishError)throw lessonPublishError;
  }
  if(publishNowPostIds.length){
   const {error:publishError}=await supabase.from("content_posts").update({is_published:true}).in("id",publishNowPostIds).eq("user_id",socialUser.id);
   if(publishError)throw publishError;
  }
 }catch(error){
  console.error("Content publish failed",error);
  for(const bucket of ["creator-media","public-thumbnails","paid-content","private-content"]){
   const paths=uploadedObjects.filter(x=>x.bucket===bucket).map(x=>x.path);
   if(paths.length){const {error:removeError}=await supabase.storage.from(bucket).remove(paths);if(removeError)console.warn("Upload rollback cleanup failed:",removeError.message);}
  }
  if(createdContentIds.length){
   const {error:contentDeleteError}=await supabase.from("contents").delete().in("id",createdContentIds).eq("owner_id",socialUser.id);
   if(contentDeleteError)console.warn("Commerce rollback cleanup failed:",contentDeleteError.message);
  }
  if(createdPosts.length){
   const {error:deleteError}=await supabase.from("content_posts").delete().in("id",createdPosts).eq("user_id",socialUser.id);
   if(deleteError)console.warn("Post rollback cleanup failed:",deleteError.message);
  }
  return {ok:false,error:error.message||"Could not publish your content."};
 }
 await loadRemotePosts();
 return {ok:true};
}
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
 // For a bundled course, load its paired book PDF so the Course tab exposes both parts.
 if(post.bundle_id&&post.bundle_role==="course"){
  const {data:bundleBook,error:bundleBookError}=await supabase.from("content_posts").select("id,title,price,visibility,user_id").eq("bundle_id",post.bundle_id).eq("bundle_role","book").maybeSingle();
  if(bundleBookError)console.warn("Could not load bundled book:",bundleBookError.message);
  if(bundleBook){
   detailAssets.bundleBookTitle=bundleBook.title||"Included book";
   const {data:bookContent}=await supabase.from("contents").select("id").eq("legacy_post_id",bundleBook.id).maybeSingle();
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
 const isVideoPost=post.content_type==="Video"||post.content_type==="Short";
 const card=document.createElement("article");card.className="feed-card";card.dataset.remotePostId=post.id;
 const thumb=document.createElement("div");thumb.className="thumb";thumb.style.cssText="--c1:#174d68;--c2:#273a78";
 if(post.thumbnail_data_url)thumb.style.background="center/cover no-repeat url("+JSON.stringify(post.thumbnail_data_url)+")";
 else{const ic=document.createElement("span");ic.className="thumb-icon";ic.textContent=post.content_type==="Book"?"📘":post.content_type==="Course"?"🎓":post.content_type==="Video"?"▶️":post.content_type==="Short"?"📱":"💎";thumb.append(ic);}
 const kind=document.createElement("span");kind.className="kind";kind.textContent=post.bundle_id&&post.bundle_role==="course"?"BOOK + COURSE":post.content_type.toUpperCase();thumb.append(kind);
 const info=document.createElement("div");info.className="card-info";
 const title=document.createElement("h2");title.className="card-title";title.textContent=post.title;
 const desc=document.createElement("p");desc.className="card-desc";desc.textContent=post.description;
 const meta=document.createElement("div");meta.className="meta";
 const stockRemaining=post.content_type==="Digital Product"&&post.inventory_mode!=="unlimited"?Math.max(0,Number(post.inventory_quantity||0)-Number(post.inventory_sold||0)-Number(post.inventory_reserved||0)):null;
 const stockText=stockRemaining===null?"":stockRemaining===0?" · Sold Out":" · "+stockRemaining+" left";
 meta.textContent=(owner?.display_name||post.creator_name||"Creator")+(contentRecord?.author_name?" · Author: "+contentRecord.author_name:"")+" · "+(post.bundle_id?(post.bundle_role==="book"?"Book + Course":"Book + Course · Book included")+" · ":"")+(post.price||"")+stockText+(post.location_name?" · 📍 "+post.location_name:"");
 info.append(title,desc,meta);card.append(thumb,info);
 const line=document.createElement("div");line.className="social-owner";
 const ownerAvatar=document.createElement("img");ownerAvatar.src=ownerProfile?.avatar_url||"";ownerAvatar.alt="";ownerAvatar.style.cssText="width:28px;height:28px;border-radius:50%;object-fit:cover;vertical-align:middle;margin-right:7px;cursor:pointer";ownerAvatar.addEventListener("click",e=>{e.stopPropagation();location.href="user.html?id="+encodeURIComponent(post.user_id);});
 const ownerLink=document.createElement("a");ownerLink.href="user.html?id="+encodeURIComponent(post.user_id);ownerLink.textContent=owner?.display_name||post.creator_name||"Creator";ownerLink.style.cssText="color:#a8f0e5;font-weight:700;text-decoration:none";
 line.append(ownerAvatar,ownerLink);
 const postDate=post.created_at?new Date(post.created_at).toLocaleDateString():"";
 const stats=document.createElement("small");stats.style.cssText="display:block;color:#8fa4be;font-size:10px;margin-left:45px";
 const updateStats=()=>{stats.textContent=(isVideoPost?"Views: "+Number(post.view_count||0):"")+(postDate?(isVideoPost?" · ":"")+postDate:"");};
 updateStats();line.append(stats);
 if(playableVideoUrl){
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
    await loadRemotePosts();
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
 const detailItem={type:post.content_type,title:post.title,desc:post.description,creator:owner?.display_name||post.creator_name||"Creator",price:post.price||"Free",postId:post.id,category:post.category||"",seller_country_code:post.seller_country_code||null,seller_currency:post.seller_currency||null,seller_price_amount:Number(post.seller_price_amount||0),videoUrl:playableVideoUrl||"",hasPaidAccess,...detailAssets};
 if(bundleNote)detailItem.bundleLabel=post.bundle_role==="course"?"Book + Course · Includes book PDF":bundleNote;
 card.tabIndex=0;card.setAttribute("role","button");card.setAttribute("aria-label","Open "+(post.title||"content"));
 card.addEventListener("click",()=>showDetails(detailItem));
 card.addEventListener("keydown",event=>{if((event.key==="Enter"||event.key===" ")&&event.target===card){event.preventDefault();showDetails(detailItem);}});

 const box=document.createElement("div");box.className="social-comments";
 const {data:rows,error:commentsError}=await supabase.from("content_comments").select("body").eq("post_id",post.id).order("created_at",{ascending:false}).limit(3);
 if(commentsError)console.warn("Could not load comments:",commentsError.message);
 for(const row of rows||[]){const p=document.createElement("div");p.className="social-comment";p.textContent=row.body;box.append(p);}
 if(box.childNodes.length)card.append(box);
 return card;
}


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
  shortsScroll.append(...shortCards);observeShortVideos();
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

async function loadRemotePosts(){
 if(loadingPosts){feedReloadRequested=true;return;}loadingPosts=true;feedReloadRequested=false;
 try{
  let connectedIds=[];
  if(socialUser){const {data:connections,error:connectionError}=await supabase.from("connections").select("creator_id").eq("connector_id",socialUser.id);if(connectionError)console.warn("Could not load connection priorities:",connectionError.message);else connectedIds=(connections||[]).map(x=>x.creator_id);}
  let query=supabase.from("content_posts").select("*").order("created_at",{ascending:false}).limit(100);
  if(activeFeedFilter==="Video")query=query.eq("content_type","Video");
  else if(activeFeedFilter==="Shorts")query=query.eq("content_type","Short");
  else if(activeFeedFilter==="Book + Course")query=query.not("bundle_id","is",null);
  else if(["Book","Course","Digital Product"].includes(activeFeedFilter))query=query.eq("content_type",activeFeedFilter);
  const {data,error}=await query;if(error)throw error;
  const sharedPostId=new URLSearchParams(location.search).get("post");
  let postRows=data||[];
  if(sharedPostId&&!postRows.some(post=>post.id===sharedPostId)){const {data:sharedPost,error:sharedError}=await supabase.from("content_posts").select("*").eq("id",sharedPostId).maybeSingle();if(sharedError)console.warn("Could not load shared post:",sharedError.message);else if(sharedPost)postRows=[...postRows,sharedPost];}
  const connectedSet=new Set(connectedIds);
  const filterMap={
   Book:{category:activeBookCategory,all:"All Books",term:bookSearchTerm},
   Course:{category:activeCourseCategory,all:"All Courses",term:courseSearchTerm},
   "Digital Product":{category:activeDigitalCategory,all:"All Digital Products",term:digitalSearchTerm},
   Video:{category:activeVideoCategory,all:"All Videos",term:videoSearchTerm},
   Shorts:{category:activeShortCategory,all:"All Shorts",term:shortSearchTerm}
  };
  const filter=filterMap[activeFeedFilter];
  remotePosts=postRows.filter(post=>{
   if(post.is_published===false)return false;
   if(post.id===sharedPostId)return true;
   if(filter&&filter.category!==filter.all&&(post.category||"Other")!==filter.category)return false;
   if(filter?.term&&! [post.title,post.category,post.description,post.creator_name].some(value=>String(value||"").toLocaleLowerCase().includes(filter.term)))return false;
   return true;
  }).sort((a,b)=>{
   const aPriority=connectedSet.has(a.user_id)?1:0,bPriority=connectedSet.has(b.user_id)?1:0;
   return bPriority-aPriority||new Date(b.created_at||0)-new Date(a.created_at||0);
  });
  const cards=await Promise.all(remotePosts.map(renderPost));
  feedRoot.querySelectorAll("[data-remote-post-id]").forEach(x=>x.remove());
  feedRoot.prepend(...cards);
  const emptyNote=document.querySelector("main > .empty-note");
  if(emptyNote)emptyNote.style.display=feedRoot.querySelectorAll(".feed-card").length?"none":"block";
  if(sharedPostId){const sharedCard=[...feedRoot.querySelectorAll("[data-remote-post-id]")].find(card=>card.dataset.remotePostId===sharedPostId);if(sharedCard){sharedCard.scrollIntoView({behavior:"smooth",block:"center"});sharedCard.style.outline="2px solid #65e2d0";sharedCard.style.outlineOffset="4px";}}
 }catch(e){console.warn("Social feed unavailable:",e.message);}
 finally{loadingPosts=false;if(feedReloadRequested){feedReloadRequested=false;void loadRemotePosts();}}
}
window.rebPublishItems=publishItems;window.addEventListener("reb:feed-rendered",()=>{void loadRemotePosts();});
const {data:{session}}=await supabase.auth.getSession();socialUser=session?.user||null;
let openingUpload=false;
window.addEventListener("reb:open-upload",async()=>{
 if(openingUpload)return;
 openingUpload=true;
 try{
  // Always read the latest Supabase session; the cached socialUser can be stale
  // immediately after OAuth redirects or a sign-in state change.
  const {data:{session:latestSession},error:sessionError}=await supabase.auth.getSession();
  if(sessionError)throw sessionError;
  socialUser=latestSession?.user||null;
  if(!socialUser){
   try{sessionStorage.setItem("reb.pendingUpload","1");}catch{}
   window.dispatchEvent(new Event("reb:auth-open"));return;
  }
  const {data:creatorPage,error:creatorPageError}=await supabase.from("creator_pages").select("id").eq("user_id",socialUser.id).maybeSingle();
  if(creatorPageError)throw creatorPageError;
  if(!creatorPage){location.href="creator.html?return=upload";return;}
  openUpload();
 }catch(error){
  console.error("Could not open creator upload:",error);
  const status=document.getElementById("authStatus");
  if(status)status.textContent="Upload could not open: "+(error.message||"Please try again.");
  window.dispatchEvent(new Event("reb:auth-open"));
 }finally{openingUpload=false;}
});
supabase.auth.onAuthStateChange((_e,session)=>{socialUser=session?.user||null;loadRemotePosts();});await loadRemotePosts();
