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
  const {data,error}=await supabase.from("content_posts").select("*").order("admin_priority",{ascending:false}).order("created_at",{ascending:false}).limit(100);
  if(error)throw error;
  const sharedPostId=new URLSearchParams(location.search).get("post");
  let postRows=data||[];
  if(sharedPostId&&!postRows.some(post=>post.id===sharedPostId)){const {data:sharedPost,error:sharedError}=await supabase.from("content_posts").select("*").eq("id",sharedPostId).maybeSingle();if(sharedError)console.warn("Could not load shared post:",sharedError.message);else if(sharedPost)postRows=[...postRows,sharedPost];}
  const bookRows=postRows.filter(post=>post.content_type==="Book");
  const bookIds=bookRows.map(post=>post.id);
  const authorByPost=new Map();
  if(bookIds.length){
   const {data:bookContents,error:bookContentError}=await supabase.from("contents").select("legacy_post_id,author_name").in("legacy_post_id",bookIds);
   if(bookContentError)console.warn("Could not load book authors for feed search:",bookContentError.message);
   (bookContents||[]).forEach(row=>authorByPost.set(row.legacy_post_id,row.author_name||""));
  }
  const published=postRows.filter(post=>post.is_published!==false);
  const byBundle=new Map();
  published.filter(post=>post.bundle_id).forEach(post=>{if(!byBundle.has(post.bundle_id))byBundle.set(post.bundle_id,{});byBundle.get(post.bundle_id)[post.bundle_role]=post;});
  const matches=(post,category,all,term,author="")=>{
   if(!post)return false;
   if(category!==all&&(post.category||"Other")!==category)return false;
   const q=String(term||"").toLocaleLowerCase();
   return !q||[post.title,post.category,post.description,post.creator_name,author].some(value=>String(value||"").toLocaleLowerCase().includes(q));
  };
  let selected=[];
  if(activeFeedFilter==="All"){
   const pairedBookIds=new Set([...byBundle.values()].filter(pair=>pair.book&&pair.course).map(pair=>pair.book.id));
   selected=published.filter(post=>!pairedBookIds.has(post.id));
  }else if(activeFeedFilter==="Book"){
   const matchedBooks=bookRows.filter(book=>published.some(p=>p.id===book.id)&&matches(book,activeBookCategory,"All Books",bookSearchTerm,authorByPost.get(book.id)));
   selected=matchedBooks.map(book=>{
    if(!book.bundle_id)return book;
    const pair=byBundle.get(book.bundle_id);
    if(!pair?.course)return book;
    return {...pair.course,book_author_name:authorByPost.get(book.id)||""};
   });
  }else if(activeFeedFilter==="Course"){
   selected=published.filter(post=>post.content_type==="Course"&&matches(post,activeCourseCategory,"All Courses",courseSearchTerm));
  }else if(activeFeedFilter==="Book + Course"){
   selected=published.filter(post=>post.content_type==="Course"&&post.bundle_id&&byBundle.get(post.bundle_id)?.book);
  }else if(activeFeedFilter==="Digital Product"){
   selected=published.filter(post=>post.content_type==="Digital Product"&&matches(post,activeDigitalCategory,"All Digital Products",digitalSearchTerm));
  }else if(activeFeedFilter==="Video"){
   selected=published.filter(post=>(post.content_type==="Video"||post.content_type==="Course")&&matches(post,activeVideoCategory,"All Videos",videoSearchTerm));
  }else if(activeFeedFilter==="Shorts"){
   selected=published.filter(post=>post.content_type==="Short"&&matches(post,activeShortCategory,"All Shorts",shortSearchTerm));
  }
  if(sharedPostId&&!selected.some(post=>post.id===sharedPostId)){
   const shared=postRows.find(post=>post.id===sharedPostId);
   if(shared)selected.push(shared);
  }
  const connectedSet=new Set(connectedIds);
  selected.sort((a,b)=>{
   const aOwnerPriority=a.admin_priority===true?1:0,bOwnerPriority=b.admin_priority===true?1:0;
   const aConnectionPriority=connectedSet.has(a.user_id)?1:0,bConnectionPriority=connectedSet.has(b.user_id)?1:0;
   return bOwnerPriority-aOwnerPriority||bConnectionPriority-aConnectionPriority||new Date(b.created_at||0)-new Date(a.created_at||0);
  });
  remotePosts=selected;
  const cards=await Promise.all(remotePosts.map(post=>renderPost(post,activeFeedFilter)));
  feedRoot.querySelectorAll("[data-remote-post-id]").forEach(x=>x.remove());
  feedRoot.prepend(...cards);
  const emptyNote=document.querySelector("main > .empty-note");
  if(emptyNote)emptyNote.style.display=feedRoot.querySelectorAll(".feed-card").length?"none":"block";
  if(sharedPostId){const sharedCard=[...feedRoot.querySelectorAll("[data-remote-post-id]")].find(card=>card.dataset.remotePostId===sharedPostId);if(sharedCard){sharedCard.scrollIntoView({behavior:"smooth",block:"center"});sharedCard.style.outline="2px solid #65e2d0";sharedCard.style.outlineOffset="4px";}}
 }catch(e){console.warn("Social feed unavailable:",e.message);}
 finally{loadingPosts=false;if(feedReloadRequested){feedReloadRequested=false;void loadRemotePosts();}}
}

export { loadRemotePosts };
