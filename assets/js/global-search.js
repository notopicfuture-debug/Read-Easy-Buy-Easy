const searchClient=window.rebSupabase;
const searchForm=document.getElementById("globalSearchForm");
const searchInput=document.getElementById("globalSearchInput");
const searchResults=document.getElementById("globalSearchResults");
const searchButton=searchForm.querySelector("button");
const searchShell=document.getElementById("globalSearchShell");
searchInput.setAttribute("aria-hidden","true");
searchButton.setAttribute("aria-expanded","false");
function openGlobalSearch(){
 searchShell.classList.add("search-expanded");
 searchInput.setAttribute("aria-hidden","false");
 searchButton.setAttribute("aria-expanded","true");
 searchInput.focus({preventScroll:true});
}
function closeGlobalSearch({keepResults=true}={}){
 searchShell.classList.remove("search-expanded");
 searchInput.setAttribute("aria-hidden","true");
 searchButton.setAttribute("aria-expanded","false");
 searchInput.blur();
 if(!keepResults){searchResults.classList.remove("open");searchResults.replaceChildren();}
}
searchButton.addEventListener("click",event=>{
 if(!searchShell.classList.contains("search-expanded")){
  event.preventDefault();openGlobalSearch();
 }
});
document.addEventListener("keydown",event=>{
 if(event.key==="Escape"&&searchShell.classList.contains("search-expanded")){
  searchShell.classList.remove("search-expanded");searchInput.setAttribute("aria-hidden","true");
  searchButton.setAttribute("aria-expanded","false");searchResults.classList.remove("open");
  searchInput.blur();
 }
});
function addSearchResult(title,detail,kind,postId,avatarUrl){
 const row=document.createElement("button");row.type="button";row.className="global-search-result";
 row.addEventListener("click",()=>{location.href=location.pathname+"?post="+encodeURIComponent(postId);});
 const avatar=document.createElement("img");avatar.src=avatarUrl||"";avatar.alt="";avatar.style.cssText="width:34px;height:34px;object-fit:cover;border-radius:50%;float:left;margin:0 10px 0 0;background:#26374d";
 const strong=document.createElement("strong");strong.textContent=title;
 const small=document.createElement("small");small.textContent=kind+" · "+detail;
 row.append(avatar,strong,small);searchResults.append(row);
}
searchForm.addEventListener("submit",async event=>{
 event.preventDefault();
 const term=searchInput.value.trim();
 if(!term){searchResults.classList.remove("open");searchResults.replaceChildren();closeGlobalSearch({keepResults:false});return;}
 searchButton.disabled=true;searchButton.textContent="Searching…";
 searchResults.replaceChildren();searchResults.classList.add("open");
 const note=document.createElement("div");note.className="global-search-result";note.textContent="Searching books, courses, videos and products…";searchResults.append(note);
 try{
  const pattern="%"+term.replace(/[%_\\]/g,"\\$&")+"%";
  const isFullUserId=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(term);
  const [titleRows,creatorRows,categoryRows,descriptionRows,authorRows,nameUsersResult,exactUserResult]=await Promise.all([
   searchClient.from("content_posts").select("id,user_id,content_type,title,creator_name,category,description,created_at").ilike("title",pattern).eq("is_published",true).order("created_at",{ascending:false}).limit(60),
   searchClient.from("content_posts").select("id,user_id,content_type,title,creator_name,category,description,created_at").ilike("creator_name",pattern).eq("is_published",true).order("created_at",{ascending:false}).limit(60),
   searchClient.from("content_posts").select("id,user_id,content_type,title,creator_name,category,description,created_at").ilike("category",pattern).eq("is_published",true).order("created_at",{ascending:false}).limit(60),
   searchClient.from("content_posts").select("id,user_id,content_type,title,creator_name,category,description,created_at").ilike("description",pattern).eq("is_published",true).order("created_at",{ascending:false}).limit(60),
   searchClient.from("contents").select("legacy_post_id,author_name").ilike("author_name",pattern).not("legacy_post_id","is",null).limit(100),
   searchClient.from("public_profiles").select("id,display_name").ilike("display_name",pattern).limit(20),
   isFullUserId?searchClient.from("public_profiles").select("id,display_name").eq("id",term).limit(1):Promise.resolve({data:[],error:null})
  ]);
  const matchedUsers=[...(nameUsersResult.data||[]),...(exactUserResult.data||[])];
  const uniqueUsers=[...new Map(matchedUsers.map(user=>[user.id,user])).values()];
  const userIds=uniqueUsers.map(user=>user.id);
  let userPosts=[],exactIdPosts=[],authorPosts=[];
  if(userIds.length){const {data,error}=await searchClient.from("content_posts").select("id,user_id,content_type,title,creator_name,category,description,created_at").in("user_id",userIds).eq("is_published",true).order("created_at",{ascending:false}).limit(100);if(error)console.warn("Creator content search:",error.message);userPosts=data||[];}
  if(isFullUserId){const {data,error}=await searchClient.from("content_posts").select("id,user_id,content_type,title,creator_name,category,description,created_at").eq("user_id",term).eq("is_published",true).order("created_at",{ascending:false}).limit(100);if(error)console.warn("Creator ID search:",error.message);exactIdPosts=data||[];}
  const authorIds=[...new Set((authorRows.data||[]).map(row=>row.legacy_post_id).filter(Boolean))];
  if(authorIds.length){const {data,error}=await searchClient.from("content_posts").select("id,user_id,content_type,title,creator_name,category,description,created_at").in("id",authorIds).eq("is_published",true).order("created_at",{ascending:false}).limit(100);if(error)console.warn("Author book search:",error.message);authorPosts=data||[];}
  const allRows=[...(titleRows.data||[]),...(creatorRows.data||[]),...(categoryRows.data||[]),...(descriptionRows.data||[]),...userPosts,...exactIdPosts,...authorPosts];
  const uniquePosts=[...new Map(allRows.map(post=>[post.id,post])).values()];
  const authorMap=new Map((authorRows.data||[]).map(row=>[row.legacy_post_id,row.author_name]));
  const needle=term.toLocaleLowerCase();
  const score=post=>{
   const t=String(post.title||"").toLocaleLowerCase(),a=String(post.creator_name||"").toLocaleLowerCase(),c=String(post.category||"").toLocaleLowerCase(),d=String(post.description||"").toLocaleLowerCase(),w=String(authorMap.get(post.id)||"").toLocaleLowerCase();
   if(t===needle||w===needle)return 7;if(t.startsWith(needle)||w.startsWith(needle))return 6;
   if(t.includes(needle)||w.includes(needle))return 5;if(a.includes(needle))return 4;if(c.includes(needle))return 3;if(d.includes(needle))return 2;
   return userIds.includes(post.user_id)||post.user_id===term?1:0;
  };
  uniquePosts.sort((x,y)=>score(y)-score(x)||new Date(y.created_at||0)-new Date(x.created_at||0));
  const profileIds=[...new Set(uniquePosts.map(x=>x.user_id).filter(Boolean))];
  let avatarMap={};
  if(profileIds.length){const {data}=await searchClient.from("profiles").select("id,avatar_url").in("id",profileIds);(data||[]).forEach(profile=>avatarMap[profile.id]=profile.avatar_url||"");}
  searchResults.replaceChildren();let count=0;
  for(const post of uniquePosts){
   const author=authorMap.get(post.id);
   const details=[post.creator_name||"Creator",post.content_type||"Content",...(author?["Author: "+author]:[])].join(" · ");
   addSearchResult(post.title||"Untitled",details,post.content_type||"CONTENT",post.id,avatarMap[post.user_id]);count++;
  }
  if(!count){const empty=document.createElement("div");empty.className="global-search-result";empty.textContent="No matching books, courses, videos or products found.";searchResults.append(empty);}
 }catch(error){
  searchResults.replaceChildren();const fail=document.createElement("div");fail.className="global-search-result";fail.textContent="Search could not be completed. Please try again.";searchResults.append(fail);console.error(error);
 }finally{
  searchButton.disabled=false;searchButton.textContent="🔎 Search";
  closeGlobalSearch({keepResults:true});
 }
});
searchInput.addEventListener("input",()=>{if(!searchInput.value.trim()){searchResults.classList.remove("open");searchResults.replaceChildren();}});
document.addEventListener("click",event=>{
 if(!searchShell.contains(event.target)){
  if(searchShell.classList.contains("search-expanded"))closeGlobalSearch({keepResults:true});
  searchResults.classList.remove("open");
 }
});
let searchScrollCloseTimer=null;
window.addEventListener("scroll",()=>{
 if(searchShell.classList.contains("search-expanded")&&!searchInput.value.trim()){
  if(searchScrollCloseTimer!==null)clearTimeout(searchScrollCloseTimer);
  searchScrollCloseTimer=setTimeout(()=>{
   if(!searchInput.value.trim())closeGlobalSearch({keepResults:true});
   searchScrollCloseTimer=null;
  },80);
 }
},{passive:true});
