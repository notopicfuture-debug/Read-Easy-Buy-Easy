let activeFeedFilter="All";
const courseCategoryNames=["All Courses","Academic & Education","Business & Entrepreneurship","Marketing","Finance & Accounting","Technology","Programming & Software","Artificial Intelligence","Data Science","Design & Creativity","Photography & Video","Personal Development","Health & Fitness","Language Learning","Science","Mathematics","Arts & Music","Career & Professional Skills","Teaching & Training","Other"];
let activeCourseCategory="All Courses",courseSearchTerm="";
const courseTools=document.getElementById("courseTools"),courseCategories=document.getElementById("courseCategories");
function renderCourseCategories(){
 courseCategories.innerHTML="";
 courseCategoryNames.forEach(category=>{
  const b=document.createElement("button");b.type="button";b.className="book-category"+(activeCourseCategory===category?" active":"");b.textContent=category;
  b.setAttribute("aria-pressed",String(activeCourseCategory===category));
  b.addEventListener("click",()=>{activeCourseCategory=category;renderHomeFeed();});courseCategories.append(b);
 });
}
document.getElementById("courseSearchForm").addEventListener("submit",e=>{e.preventDefault();courseSearchTerm=document.getElementById("courseSearchInput").value.trim().toLocaleLowerCase();renderHomeFeed();});
document.getElementById("courseSearchInput").addEventListener("input",e=>{courseSearchTerm=e.target.value.trim().toLocaleLowerCase();renderHomeFeed();});
const bookCategoryNames=["All Books","Fiction","Non-Fiction","Literature","Education","Academic & Textbooks","Science","Technology","Programming","Business","Finance","History","Biography","Self-Help","Personal Development","Children","Poetry","Mystery","Thriller","Romance","Fantasy","Religion & Spirituality","Language Learning","Arts & Design","Travel","Health & Wellness","Other"];
const digitalCategoryNames=["All Digital Products","Website & Website Templates","Mobile Apps & Applications","Software & Desktop Tools","AI Tools & AI Prompts","Graphics & Graphic Design","Templates & Presentation Designs","Video Editing & Animation","Audio, Music & Sound Effects","E-books & Digital Documents","Business & Entrepreneurship","Excel, Sheets & Data Templates","Digital Marketing & SEO","Programming & Source Code","Games & Game Assets","Plugins & Extensions","Fonts, Icons & UI Kits","3D Models & Digital Art","Photography & Stock Images","Educational Resources","Other Digital Products"];
let activeDigitalCategory="All Digital Products",digitalSearchTerm="";
const digitalTools=document.createElement("section");digitalTools.id="digitalTools";digitalTools.className="book-tools";digitalTools.setAttribute("aria-label","Digital product search and categories");digitalTools.innerHTML='<form class="book-search" id="digitalSearchForm"><input id="digitalSearchInput" type="search" placeholder="Search product, creator or category…" aria-label="Search digital products"><button type="submit">Search</button></form><div class="book-categories" id="digitalCategories"></div><div class="book-results" id="digitalResults" aria-live="polite"></div>';document.querySelector("main").insertBefore(digitalTools,document.getElementById("homeFeed"));
function renderDigitalCategories(){const root=document.getElementById("digitalCategories");root.innerHTML="";digitalCategoryNames.forEach(category=>{const b=document.createElement("button");b.type="button";b.className="book-category"+(activeDigitalCategory===category?" active":"");b.textContent=category;b.setAttribute("aria-pressed",String(activeDigitalCategory===category));b.addEventListener("click",()=>{activeDigitalCategory=category;renderHomeFeed();});root.append(b);});}
document.getElementById("digitalSearchForm").addEventListener("submit",e=>{e.preventDefault();digitalSearchTerm=document.getElementById("digitalSearchInput").value.trim().toLocaleLowerCase();renderHomeFeed();});document.getElementById("digitalSearchInput").addEventListener("input",e=>{digitalSearchTerm=e.target.value.trim().toLocaleLowerCase();renderHomeFeed();});
/* Video and Shorts browse controls use the shared upload categories. */
const videoCategoryNames=["All Videos","Education","Technology","Entertainment","Business","Science","Sports","News","Lifestyle","Other"];
const shortCategoryNames=["All Shorts","Education","Technology","Entertainment","Business","Science","Sports","News","Lifestyle","Other"];
let activeVideoCategory="All Videos",videoSearchTerm="",activeShortCategory="All Shorts",shortSearchTerm="";
function createMediaBrowseTools(id,label,placeholder,categories){
 const section=document.createElement("section");section.id=id;section.className="book-tools";section.setAttribute("aria-label",label+" search and categories");
 section.innerHTML='<form class="book-search" id="'+id+'SearchForm"><input id="'+id+'SearchInput" type="search" placeholder="'+placeholder+'" aria-label="'+label+' search"><button type="submit">Search</button></form><div class="book-categories" id="'+id+'Categories" aria-label="'+label+' categories"></div><div class="book-results" id="'+id+'Results" aria-live="polite"></div>';
 document.querySelector("main").insertBefore(section,document.getElementById("homeFeed"));
 const root=section.querySelector(".book-categories"),input=section.querySelector("input");
 function render(active){root.innerHTML="";categories.forEach(category=>{const b=document.createElement("button");b.type="button";b.className="book-category"+(active===category?" active":"");b.textContent=category;b.setAttribute("aria-pressed",String(active===category));b.addEventListener("click",()=>{if(id==="videoTools")activeVideoCategory=category;else activeShortCategory=category;renderHomeFeed();});root.append(b);});}
 section.querySelector("form").addEventListener("submit",e=>{e.preventDefault();if(id==="videoTools")videoSearchTerm=input.value.trim().toLocaleLowerCase();else shortSearchTerm=input.value.trim().toLocaleLowerCase();renderHomeFeed();});
 input.addEventListener("input",()=>{if(id==="videoTools")videoSearchTerm=input.value.trim().toLocaleLowerCase();else shortSearchTerm=input.value.trim().toLocaleLowerCase();renderHomeFeed();});
 return {section,render};
}
const videoBrowse=createMediaBrowseTools("videoTools","Videos","Search videos by title, creator or category…",videoCategoryNames);
const shortBrowse=createMediaBrowseTools("shortTools","Shorts","Search shorts by title, creator or category…",shortCategoryNames);

let activeBookCategory="All Books",bookSearchTerm="";
const bookTools=document.getElementById("bookTools"),bookCategories=document.getElementById("bookCategories");
function renderBookCategories(){
 bookCategories.innerHTML="";
 bookCategoryNames.forEach(category=>{
  const b=document.createElement("button");b.type="button";b.className="book-category"+(activeBookCategory===category?" active":"");b.textContent=category;
  b.setAttribute("aria-pressed",String(activeBookCategory===category));
  b.addEventListener("click",()=>{activeBookCategory=category;renderHomeFeed();});bookCategories.append(b);
 });
}
document.getElementById("bookSearchForm").addEventListener("submit",e=>{e.preventDefault();bookSearchTerm=document.getElementById("bookSearchInput").value.trim().toLocaleLowerCase();renderHomeFeed();});
document.getElementById("bookSearchInput").addEventListener("input",e=>{bookSearchTerm=e.target.value.trim().toLocaleLowerCase();renderHomeFeed();});
function renderHomeFeed(){
 feed.innerHTML="";
 // Home shows all content; Book page adds category and title/author search.
 // Pair Book + Course uploads before applying section filters.
 items.filter(course=>course.type==="Course"&&course.bundleId).forEach(course=>{
  const book=items.find(candidate=>candidate.bundleId===course.bundleId&&candidate.type==="Book");
  if(!book)return;
  course.pdfUrl=book.pdfUrl||course.pdfUrl;course.pdfName=book.pdfName||course.pdfName;
  course.bundleBookTitle=book.title||"Included book";course.bundleBookPrice=book.price||"Free";
  course.bundleBookPostId=book.postId||null;course.bundleBookSellerCountryCode=book.seller_country_code||null;
  course.bundleBookSellerCurrency=book.seller_currency||null;course.bundleBookSellerPriceAmount=Number(book.seller_price_amount||0);
  course.bundleLabel="Book + Course · Includes book PDF";
  book.videoUrl=course.videoUrl||"";book.bundleBookTitle=book.title||"Included book";
  book.bundleBookPrice=book.price||"Free";book.bundleCourseTitle=course.title||"Course";
  book.bundleLabel="Book + Course · Includes course video";
 });
 let visibleItems=activeFeedFilter==="All"
  ?items.filter(item=>!(item.type==="Book"&&item.bundleId))
  :activeFeedFilter==="Book + Course"
   ?items.filter(item=>item.bundleId&&(item.type==="Course"||item.type==="Book + Course"))
   :activeFeedFilter==="Course"
    ?items.filter(item=>["Course","Book + Course"].includes(item.type))
    :items.filter(item=>activeFeedFilter==="Shorts"?["Short","Shorts"].includes(item.type):item.type===activeFeedFilter);
 if(activeFeedFilter==="Book"){
  if(activeBookCategory!=="All Books")visibleItems=visibleItems.filter(item=>(item.category||"Other")===activeBookCategory);
  if(bookSearchTerm)visibleItems=visibleItems.filter(item=>[item.title,item.author,item.category,item.desc].some(value=>String(value||"").toLocaleLowerCase().includes(bookSearchTerm)));
 }
 if(activeFeedFilter==="Course"){
  if(activeCourseCategory!=="All Courses")visibleItems=visibleItems.filter(item=>(item.category||"Other")===activeCourseCategory);
  if(courseSearchTerm)visibleItems=visibleItems.filter(item=>[item.title,item.category,item.desc].some(value=>String(value||"").toLocaleLowerCase().includes(courseSearchTerm)));
 }
 if(activeFeedFilter==="Digital Product"){if(activeDigitalCategory!=="All Digital Products")visibleItems=visibleItems.filter(item=>(item.category||"Other Digital Products")===activeDigitalCategory);if(digitalSearchTerm)visibleItems=visibleItems.filter(item=>[item.title,item.category,item.desc,item.creator].some(value=>String(value||"").toLocaleLowerCase().includes(digitalSearchTerm)));}
 if(activeFeedFilter==="Video"){if(activeVideoCategory!=="All Videos")visibleItems=visibleItems.filter(item=>(item.category||"Other")===activeVideoCategory);if(videoSearchTerm)visibleItems=visibleItems.filter(item=>[item.title,item.category,item.desc,item.creator].some(value=>String(value||"").toLocaleLowerCase().includes(videoSearchTerm)));}
 if(activeFeedFilter==="Shorts"){if(activeShortCategory!=="All Shorts")visibleItems=visibleItems.filter(item=>(item.category||"Other")===activeShortCategory);if(shortSearchTerm)visibleItems=visibleItems.filter(item=>[item.title,item.category,item.desc,item.creator].some(value=>String(value||"").toLocaleLowerCase().includes(shortSearchTerm)));}

 const mixed=visibleItems.slice().sort((a,b)=>(Number(b.views)||0)-(Number(a.views)||0));
 bookTools.classList.toggle("open",activeFeedFilter==="Book");
 courseTools.classList.toggle("open",activeFeedFilter==="Course");
 digitalTools.classList.toggle("open",activeFeedFilter==="Digital Product");
 videoBrowse.section.classList.toggle("open",activeFeedFilter==="Video");
 shortBrowse.section.classList.toggle("open",activeFeedFilter==="Shorts");
 if(activeFeedFilter==="Book"){
  renderBookCategories();
  document.getElementById("bookResults").textContent=mixed.length+" book"+(mixed.length===1?"":"s")+" found";
 }
 if(activeFeedFilter==="Course"){
  renderCourseCategories();
  document.getElementById("courseResults").textContent=mixed.length+" course"+(mixed.length===1?"":"s")+" found";
 }
 if(activeFeedFilter==="Digital Product"){renderDigitalCategories();document.getElementById("digitalResults").textContent=mixed.length+" digital product"+(mixed.length===1?"":"s")+" found";}
 if(activeFeedFilter==="Video"){videoBrowse.render(activeVideoCategory);document.getElementById("videoToolsResults").textContent=mixed.length+" video"+(mixed.length===1?"":"s")+" found";}
 if(activeFeedFilter==="Shorts"){shortBrowse.render(activeShortCategory);document.getElementById("shortToolsResults").textContent=mixed.length+" short"+(mixed.length===1?"":"s")+" found";}
 const heading=document.querySelector(".feed-heading h1");
 const subtitle=document.querySelector(".feed-heading p");
 heading.textContent=activeFeedFilter==="All"?"Home":activeFeedFilter==="Digital Product"?"Digital Products":activeFeedFilter==="Shorts"?"Shorts":activeFeedFilter==="Video"?"Videos":activeFeedFilter==="Book + Course"?"Book + Course":activeFeedFilter+"s";
 subtitle.textContent=activeFeedFilter==="All"?"Books, digital products and courses picked for you.":activeFeedFilter==="Book + Course"?"Browse book bundles with an included free course.":"Browse "+(activeFeedFilter==="Digital Product"?"digital products":activeFeedFilter==="Shorts"?"short videos":activeFeedFilter==="Video"?"videos":activeFeedFilter.toLowerCase()+"s");
 const empty=document.querySelector("main > .empty-note");
 empty.style.display=mixed.length?"none":"block";
 empty.textContent=activeFeedFilter==="Book + Course"?"No Book + Course bundles are available yet.":"No "+(activeFeedFilter==="All"?"content":activeFeedFilter.toLowerCase()+"s")+" are available yet.";
 mixed.forEach(item=>{
  const isShort=item.type==="Shorts"||item.type==="Short";
  const isBundle=item.type==="Book + Course"||!!item.bookBundle||!!item.bundleBookTitle;
  const isProductVideo=item.type==="Digital Product"&&!!item.videoUrl;
  const isWide=isBundle||isProductVideo||(!isShort&&(item.type==="Video"||item.type==="Course"));
  const card=document.createElement("article");card.className="feed-card "+(isWide?"feed-card--wide":isShort?"feed-card--short":"feed-card--compact")+(isBundle?" feed-card--bundle":"")+(isProductVideo?" feed-card--product-video":"");card.tabIndex=0;card.setAttribute("role","button");card.setAttribute("aria-label","Open "+item.title);
  const dualPreview=isBundle?'<div class="card-dual-preview"><div class="card-dual-part"><span class="card-dual-label">BOOK</span><span class="card-dual-icon">📘</span></div><div class="card-dual-part is-video"><span class="card-dual-label">COURSE</span><span class="card-dual-icon">▶️</span></div></div>':isProductVideo?'<div class="card-dual-preview"><div class="card-dual-part"><span class="card-dual-label">PRODUCT</span><span class="card-dual-icon">💎</span></div><div class="card-dual-part is-video"><span class="card-dual-label">VIDEO</span><span class="card-dual-icon">▶️</span></div></div>':makeThumb(item);
  card.innerHTML=dualPreview+'<div class="card-info"><h2 class="card-title"></h2><p class="card-desc"></p><div class="meta"><span></span><span class="popularity">★ '+Number(item.views||0).toLocaleString()+" views</span></div></div>";
  if(item.thumbnail&&!isBundle&&!isProductVideo){const thumb=card.querySelector(".thumb");if(thumb){thumb.style.background="center/cover no-repeat url("+JSON.stringify(item.thumbnail)+")";thumb.querySelector(".thumb-icon").style.display="none";}}
  if(item.videoUrl&&!isBundle&&!isProductVideo){const video=document.createElement("video");video.className="feed-video";video.src=item.videoUrl;video.controls=true;video.playsInline=true;video.preload="metadata";video.addEventListener("click",e=>e.stopPropagation());video.addEventListener("keydown",e=>e.stopPropagation());card.insertBefore(video,card.querySelector(".card-info"));}
  card.dataset.demo=item.isDemo?"true":"false";
  card.querySelector(".card-title").textContent=item.title;card.querySelector(".card-desc").textContent=item.desc;card.querySelector(".meta span").textContent=(item.author?item.author+" · ":"")+(item.creator||"Creator")+" · "+item.price;
  const open=()=>showDetails(item);card.addEventListener("click",open);card.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();open();}});feed.append(card);
 });
 window.dispatchEvent(new CustomEvent("reb:feed-rendered"));
}
function restoreLocalUploads(){try{const saved=JSON.parse(localStorage.getItem(localUploadKey)||"[]");saved.forEach(x=>{if(x&&x.title&&x.type&&x.postId)items.unshift(x);});restoreVideoUrls(saved);}catch(e){console.warn("Could not restore local uploads",e);}}
restoreLocalUploads();renderHomeFeed();
const radialNav=document.getElementById("mainRadialNav"),radialToggle=document.getElementById("radialToggle");
 function updateRadialToggleIcon(){const active=radialNav.querySelector(".radial-item.active");const icon=active?.querySelector(".icon")?.textContent?.trim()||"✦";const target=radialToggle.querySelector("span");if(target)target.textContent=icon;}
  function setRadialOpen(open){updateRadialToggleIcon();radialNav.classList.toggle("open",open);radialToggle.setAttribute("aria-expanded",String(open));radialToggle.setAttribute("aria-label",open?"Close navigation menu":"Open navigation menu");}
 radialToggle.addEventListener("click",()=>setRadialOpen(!radialNav.classList.contains("open")));
 document.addEventListener("keydown",e=>{if(e.key==="Escape")setRadialOpen(false);});
 const navScreenStates=Object.create(null);
 let activeMainScreen="Home";
 function applyNavView(label){
   document.body.classList.toggle("home-screen",label==="Home");
  document.querySelectorAll(".radial-item").forEach(item=>{const selected=item.dataset.label===label;item.classList.toggle("active",selected);item.setAttribute("aria-pressed",String(selected));});
  if((uploadOverlay.classList.contains("open")||uploadCategoryBar.classList.contains("open"))&&label!=="Upload")closeUpload();
  activeMainScreen=label;
  if(label==="Home"){activeFeedFilter="All";renderHomeFeed();}
  else if(label==="Books"){activeFeedFilter="Book";renderHomeFeed();}
   else if(label==="Book + Course"){activeFeedFilter="Book + Course";renderHomeFeed();}
  else if(label==="Courses"){activeFeedFilter="Course";renderHomeFeed();}
  else if(label==="Digital Products"){activeFeedFilter="Digital Product";renderHomeFeed();}
  else if(label==="Videos"){activeFeedFilter="Video";renderHomeFeed();}
  else if(label==="Shorts"){activeFeedFilter="Shorts";renderHomeFeed();window.dispatchEvent(new Event("reb:open-shorts"));}
  const saved=navScreenStates[label];
  /* Restore each section's own scroll position after its filtered feed has rendered. */
  if(saved&&Number.isFinite(saved.scrollY)){
   requestAnimationFrame(()=>window.scrollTo(0,saved.scrollY));
  }
 }
 const initialNavState={rebNav:"Home"};
 if(!history.state||!history.state.rebNav)history.replaceState(initialNavState,"",location.href);
 document.querySelectorAll(".radial-item").forEach(button=>button.addEventListener("click",async()=>{
  const label=button.dataset.label;document.querySelectorAll(".radial-item").forEach(item=>{const selected=item===button;item.classList.toggle("active",selected);item.setAttribute("aria-pressed",String(selected));});setRadialOpen(false);
  /* Close an opened book/video/product detail layer before changing the main view. */
  if(document.getElementById("detailOverlay")?.classList.contains("open"))closeDetails();
  if((uploadOverlay.classList.contains("open")||uploadCategoryBar.classList.contains("open"))&&label!=="Upload")closeUpload();
  if(document.getElementById("shortsViewer")?.classList.contains("open")&&label!=="Shorts")window.dispatchEvent(new Event("reb:close-shorts"));
  updateRadialToggleIcon();
  if(label==="Profile"){
   location.href="profile.html";return;
  }
  if(label==="Upload"){
   history.pushState({rebNav:"Upload"},"","#view=upload");
   window.dispatchEvent(new Event("reb:open-upload"));return;
  }
  /* Preserve this destination's scroll position and keep its search/category selections. */
  if(["Home","Books","Courses","Book + Course","Digital Products","Videos","Shorts"].includes(activeMainScreen)){
   navScreenStates[activeMainScreen]={scrollY:window.scrollY||window.pageYOffset||0};
  }
  /* Replace the selected category state so mobile Back does not replay every menu tap. */
history.replaceState({rebNav:label},"","#view="+encodeURIComponent(label.toLowerCase().replace(/\s+/g,"-")));
  applyNavView(label);
 }));
 document.querySelectorAll("[data-nav-target]").forEach(tile=>tile.addEventListener("click",()=>{
 const target=tile.dataset.navTarget;
 const navButton=Array.from(document.querySelectorAll("#radialItems .radial-item")).find(item=>item.dataset.label===target);
 if(navButton)navButton.click();
}));
window.addEventListener("popstate",event=>{
  if(detailHistoryActive||document.getElementById("detailOverlay")?.classList.contains("open"))closeDetails(true);
  const label=event.state?.rebNav||"Home";
  if(label==="Upload"){window.__rebHandlingPopState=true;closeUpload();window.__rebHandlingPopState=false;return;}
  if(document.getElementById("shortsViewer")?.classList.contains("open")){
   document.getElementById("shortsViewer").classList.remove("open");
  }
  applyNavView(label);
 });

 /* Resume the last screen only when the browser restores a backgrounded tab.
    A deliberate refresh always starts from Home. */
 const rebResumeKey="reb_resume_nav_v1";
 const rebNavigationType=performance.getEntriesByType("navigation")[0]?.type||"navigate";
 if(rebNavigationType==="reload"){
  try{sessionStorage.removeItem(rebResumeKey);}catch{}
  history.replaceState({rebNav:"Home"},"",location.pathname+location.search);
  applyNavView("Home");
 }else{
  let savedNav="";
  try{savedNav=sessionStorage.getItem(rebResumeKey)||"";}catch{}
  if(savedNav){
   try{sessionStorage.removeItem(rebResumeKey);}catch{}
   if(["Home","Books","Courses","Digital Products","Videos","Shorts","Book + Course"].includes(savedNav)){
    history.replaceState({rebNav:savedNav},"",location.pathname+location.search+"#view="+encodeURIComponent(savedNav.toLowerCase().replace(/\s+/g,"-")));
    applyNavView(savedNav);
   }
  }
 }
 document.addEventListener("visibilitychange",()=>{
  if(document.visibilityState==="hidden"){
   const active=radialNav.querySelector(".radial-item.active")?.dataset.label||"Home";
   try{sessionStorage.setItem(rebResumeKey,active);}catch{}
  }else{
   try{sessionStorage.removeItem(rebResumeKey);}catch{}
  }
 });

 /* Horizontal swipe changes the eight main navigation destinations.
    Category rails keep native horizontal scrolling; vertical page scrolling remains unchanged. */
 let rebSwipeStart=null,rebSwipeConsumed=false;
 const rebSwipeIgnoreSelector='.book-categories,.book-category,.chapter-list,input,textarea,select,option,button:not(.radial-item),a,[contenteditable="true"],.upload-overlay,.detail-overlay';
 let rebSwipeRevealTimer=null;
 document.addEventListener("touchstart",event=>{
  if(event.touches.length!==1){rebSwipeStart=null;rebSwipeConsumed=false;return;}
  const target=event.target,uploadCategories=document.body.classList.contains("upload-category-open");
  if((!uploadCategories&&target?.closest?.(rebSwipeIgnoreSelector))||document.body.classList.contains("upload-modal-open")||document.body.classList.contains("detail-open")){
   rebSwipeStart=null;rebSwipeConsumed=false;return;
  }
  const touch=event.touches[0];rebSwipeStart={x:touch.clientX,y:touch.clientY};rebSwipeConsumed=false;
 },{passive:true,capture:true});
 document.addEventListener("touchmove",event=>{
  if(!rebSwipeStart||event.touches.length!==1)return;
  const touch=event.touches[0],dx=touch.clientX-rebSwipeStart.x,dy=touch.clientY-rebSwipeStart.y;
  if(Math.abs(dx)>32&&Math.abs(dx)>Math.abs(dy)*1.2){
   rebSwipeConsumed=true;
   document.body.classList.add("is-horizontal-swiping");
   if(rebSwipeRevealTimer!==null){clearTimeout(rebSwipeRevealTimer);rebSwipeRevealTimer=null;}
   if(event.cancelable)event.preventDefault();
  }
 },{passive:false,capture:true});
 document.addEventListener("touchend",event=>{
  if(!rebSwipeStart||!rebSwipeConsumed||!event.changedTouches?.length){rebSwipeStart=null;rebSwipeConsumed=false;return;}
  const dx=event.changedTouches[0].clientX-rebSwipeStart.x;rebSwipeStart=null;rebSwipeConsumed=false;
  if(!document.body.classList.contains("upload-modal-open")&&!document.body.classList.contains("detail-open")){
   const navButtons=Array.from(document.querySelectorAll("#radialItems .radial-item"));
   const byLabel=label=>navButtons.find(button=>button.dataset.label===label);
   const activeLabel=radialNav.querySelector(".radial-item.active")?.dataset.label||"Home";
   /* One continuous browse sequence: Home → Books → Courses → Book + Course → Products → Videos → Shorts.
      A left swipe always advances one section; a right swipe always goes back one section. */
   const browseOrder=["Home","Books","Courses","Book + Course","Digital Products","Videos","Shorts"];
   const currentIndex=browseOrder.indexOf(activeLabel);
   let nextLabel=activeLabel;
   if(currentIndex>=0){
    const nextIndex=dx<0?Math.min(currentIndex+1,browseOrder.length-1):Math.max(currentIndex-1,0);
    nextLabel=browseOrder[nextIndex];
   }
   const nextButton=byLabel(nextLabel);
   if(nextButton&&nextLabel!==activeLabel)nextButton.click();
  }
  if(rebSwipeRevealTimer!==null)clearTimeout(rebSwipeRevealTimer);
  rebSwipeRevealTimer=setTimeout(()=>{document.body.classList.remove("is-horizontal-swiping");rebSwipeRevealTimer=null;},650);
 },{passive:true,capture:true});
 document.addEventListener("touchcancel",()=>{
  rebSwipeStart=null;rebSwipeConsumed=false;
  if(rebSwipeRevealTimer!==null)clearTimeout(rebSwipeRevealTimer);
  rebSwipeRevealTimer=setTimeout(()=>{document.body.classList.remove("is-horizontal-swiping");rebSwipeRevealTimer=null;},250);
 },{passive:true,capture:true});
 let scrollIdleTimer=null;
 window.addEventListener("scroll",()=>{
  document.body.classList.add("is-scrolling");setRadialOpen(false);
  if(scrollIdleTimer!==null)clearTimeout(scrollIdleTimer);
  scrollIdleTimer=setTimeout(()=>{
   document.body.classList.remove("is-scrolling");
   scrollIdleTimer=null;
  },160);
 },{passive:true});



// Explicit read-only bridge for ES modules that need the current Home filter state.
window.rebGetHomeFeedState=()=>({
 activeFeedFilter,activeBookCategory,bookSearchTerm,activeCourseCategory,courseSearchTerm,
 activeDigitalCategory,digitalSearchTerm,activeVideoCategory,videoSearchTerm,activeShortCategory,shortSearchTerm
});
