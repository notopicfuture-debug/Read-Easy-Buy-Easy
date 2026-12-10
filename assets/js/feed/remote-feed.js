import { supabase } from "../shared/supabase.js";
import { socialUser } from "../shared/feed-state.js";
import { renderPost } from "./post-renderer.js";

let remotePosts=[],loadingPosts=false,feedReloadRequested=false;
const feedRoot=document.getElementById("homeFeed");

async function loadRemotePosts(){
 const feedState=window.rebGetHomeFeedState?.()||{};
 const activeFeedFilter=feedState.activeFeedFilter||"All";
 const activeBookCategory=feedState.activeBookCategory||"All Books",bookSearchTerm=feedState.bookSearchTerm||"";
 const activeCourseCategory=feedState.activeCourseCategory||"All Courses",courseSearchTerm=feedState.courseSearchTerm||"";
 const activeDigitalCategory=feedState.activeDigitalCategory||"All Digital Products",digitalSearchTerm=feedState.digitalSearchTerm||"";
 const activeVideoCategory=feedState.activeVideoCategory||"All Videos",videoSearchTerm=feedState.videoSearchTerm||"";
 const activeShortCategory=feedState.activeShortCategory||"All Shorts",shortSearchTerm=feedState.shortSearchTerm||"";
 if(loadingPosts){feedReloadRequested=true;return;}loadingPosts=true;feedReloadRequested=false;
 try{
  let connectedIds=[];
  if(socialUser){const {data:connections,error:connectionError}=await supabase.from("connections").select("creator_id").eq("connector_id",socialUser.id);if(connectionError)console.warn("Could not load connection priorities:",connectionError.message);else connectedIds=(connections||[]).map(x=>x.creator_id);}
  // Keep each category query bounded to its own content types while fetching
  // both rows needed to assemble a Book + Course bundle into one card.
  let query=supabase.from("content_posts").select("*").order("created_at",{ascending:false}).limit(100);
  if(activeFeedFilter==="Book")query=query.in("content_type",["Book","Course"]);
  else if(activeFeedFilter==="Course")query=query.eq("content_type","Course");
  else if(activeFeedFilter==="Book + Course")query=query.not("bundle_id","is",null);
  else if(activeFeedFilter==="Digital Product")query=query.eq("content_type","Digital Product");
  else if(activeFeedFilter==="Video")query=query.in("content_type",["Video","Course"]);
  else if(activeFeedFilter==="Shorts")query=query.eq("content_type","Short");
  const {data,error}=await query;
  if(error)throw error;
  const sharedPostId=new URLSearchParams(location.search).get("post");
  let postRows=data||[];
  if(sharedPostId&&!postRows.some(post=>post.id===sharedPostId)){const {data:sharedPost,error:sharedError}=await supabase.from("content_posts").select("*").eq("id",sharedPostId).maybeSingle();if(sharedError)console.warn("Could not load shared post:",sharedError.message);else if(sharedPost)postRows=[...postRows,sharedPost];}
  const bookPostIds=[...new Set(postRows.filter(post=>post.content_type==="Book").map(post=>post.id))];
  const authorByPost=new Map();
  if(bookPostIds.length){
   const {data:bookAuthorRows,error:bookAuthorError}=await supabase.from("contents").select("legacy_post_id,author_name").in("legacy_post_id",bookPostIds);
   if(bookAuthorError)console.warn("Could not load book author names for search:",bookAuthorError.message);
   (bookAuthorRows||[]).forEach(row=>{if(row.author_name)authorByPost.set(row.legacy_post_id,row.author_name);});
  }
  const connectedSet=new Set(connectedIds);
  const filterMap={
   Book:{category:activeBookCategory,all:"All Books",term:bookSearchTerm},
   Course:{category:activeCourseCategory,all:"All Courses",term:courseSearchTerm},
   "Digital Product":{category:activeDigitalCategory,all:"All Digital Products",term:digitalSearchTerm},
   Video:{category:activeVideoCategory,all:"All Videos",term:videoSearchTerm},
   Shorts:{category:activeShortCategory,all:"All Shorts",term:shortSearchTerm}
  };
  const filter=filterMap[activeFeedFilter];
  const pairedBooks=new Map(postRows.filter(post=>post.bundle_id&&post.bundle_role==="book").map(post=>[post.bundle_id,{...post,author_name:authorByPost.get(post.id)||""}]));
  remotePosts=postRows.filter(post=>{
   if(post.is_published===false)return false;
   if(post.id===sharedPostId)return true;
   const isBundleCourse=!!(post.bundle_id&&post.bundle_role==="course");
   const isBundleBook=!!(post.bundle_id&&post.bundle_role==="book");
   if(activeFeedFilter==="Book"){
    // A Book + Course bundle is one combined card, represented by its course row.
    if(post.content_type!=="Book"&&!isBundleCourse)return false;
    if(isBundleBook)return false;
   }else if(activeFeedFilter==="Course"){
    if(post.content_type!=="Course")return false;
   }else if(activeFeedFilter==="Book + Course"){
    if(!isBundleCourse)return false;
   }else if(activeFeedFilter==="Digital Product"){
    if(post.content_type!=="Digital Product")return false;
   }else if(activeFeedFilter==="Video"){
    // Course lesson videos are also discoverable in the Videos section.
    if(!["Video","Course"].includes(post.content_type))return false;
   }else if(activeFeedFilter==="Shorts"){
    if(post.content_type!=="Short")return false;
   }
   const filterPost=activeFeedFilter==="Book"?(isBundleCourse?(pairedBooks.get(post.bundle_id)||post):{...post,author_name:authorByPost.get(post.id)||""}):post;
   if(filter&&filter.category!==filter.all&&(filterPost.category||"Other")!==filter.category)return false;
   if(filter?.term&&! [filterPost.title,filterPost.author_name,filterPost.category,filterPost.description,filterPost.creator_name].some(value=>String(value||"").toLocaleLowerCase().includes(filter.term)))return false;
   return true;
  });
  if(activeFeedFilter==="All"){
   const pairedCourseBundles=new Set(postRows.filter(post=>post.bundle_id&&post.bundle_role==="course").map(post=>post.bundle_id));
   remotePosts=remotePosts.filter(post=>post.id===sharedPostId||!(post.bundle_id&&post.bundle_role==="book"&&pairedCourseBundles.has(post.bundle_id)));
  }
  remotePosts.sort((a,b)=>{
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

export { loadRemotePosts };
