import { supabase } from "../shared/supabase.js";
import { Upload as TusUpload } from "https://cdn.jsdelivr.net/npm/tus-js-client@4/+esm";
import { socialUser, setSocialUser } from "../shared/feed-state.js";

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
 setSocialUser(session?.user||null);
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
 window.dispatchEvent(new Event("reb:feed-rendered"));
 return {ok:true};
}

export { deleteOwnPost, publishItems };
