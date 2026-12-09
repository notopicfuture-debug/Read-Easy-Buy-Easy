const items=[
 {id:"demo-book-01",isDemo:true,type:"Book",title:"The Beginner's Reading Guide",desc:"DEMO preview — a sample digital book card to test the Book section layout.",creator:"Demo Creator",price:"FREE · DEMO",views:1280,category:"Education",icon:"📘",colors:["#155e75","#312e81"]},
 {id:"demo-course-01",isDemo:true,type:"Course",title:"Learn Digital Skills — Starter Course",desc:"DEMO preview — sample course card with a playable video preview.",creator:"Demo Academy",price:"FREE · DEMO",views:960,category:"Technology",icon:"🎓",colors:["#075985","#0f766e"],videoUrl:"https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4"},
 {id:"demo-bundle-01",isDemo:true,type:"Book + Course",title:"Build Your First Website",desc:"DEMO preview — sample book bundle with an included free course video.",creator:"Demo Studio",price:"FREE · DEMO",views:840,category:"Technology",icon:"📚",colors:["#7c3aed","#1d4ed8"],bundleId:"demo-bundle-01",bundleLabel:"Book + free course",videoUrl:"https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4"},
 {id:"demo-product-01",isDemo:true,type:"Digital Product",title:"Creator Starter Toolkit",desc:"DEMO preview — sample downloadable digital product card.",creator:"Demo Market",price:"FREE · DEMO",views:720,category:"Templates",icon:"🧰",colors:["#9d174d","#6d28d9"]},
 {id:"demo-video-01",isDemo:true,type:"Video",title:"A Little Nature Break",desc:"DEMO VIDEO — sample video card for testing playback and the detail view.",creator:"Demo Channel",price:"FREE · DEMO",views:2100,category:"Lifestyle",icon:"▶️",colors:["#047857","#155e75"],videoUrl:"https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4"},
 {id:"demo-short-01",isDemo:true,type:"Shorts",title:"Quick Nature Moment",desc:"DEMO SHORT — sample short-video card for checking the Shorts section.",creator:"Demo Shorts",price:"FREE · DEMO",views:3200,category:"Lifestyle",icon:"📱",colors:["#be123c","#7c2d12"],videoUrl:"https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4"}
];
// Temporary demo-only cards. Remove this array to return to live-only content.

// One unified Home feed: Books, Courses and Digital Products appear together.
items.sort((a,b)=>(Number(b.views)||0)-(Number(a.views)||0));
const mixed=items.slice();
function makeThumb(item){const kind=item.bundleRole==="course"||item.bookBundle?"BOOK + COURSE":item.type.toUpperCase();return '<div class="thumb" style="--c1:'+item.colors[0]+';--c2:'+item.colors[1]+'"><span class="kind">'+(item.isDemo?"DEMO · ":"")+kind+'</span><span class="thumb-icon" aria-hidden="true">'+item.icon+'</span></div>'}
const feed=document.getElementById("homeFeed");
mixed.forEach(item=>{
 const card=document.createElement("article");card.className="feed-card";card.tabIndex=0;card.setAttribute("role","button");card.setAttribute("aria-label","Open "+item.title);
 card.innerHTML=makeThumb(item)+'<div class="card-info"><h2 class="card-title"></h2><p class="card-desc"></p><div class="meta"><span></span><span class="popularity">★ '+item.views.toLocaleString()+" views</span></div></div>";
 card.querySelector(".card-title").textContent=item.title;card.querySelector(".card-desc").textContent=item.desc;card.querySelector(".meta span").textContent=item.creator+" · "+item.price;
 if(item.videoUrl){const video=document.createElement("video");video.className="feed-video";video.src=item.videoUrl;video.controls=true;video.playsInline=true;video.preload="metadata";video.addEventListener("click",e=>e.stopPropagation());video.addEventListener("keydown",e=>e.stopPropagation());card.insertBefore(video,card.querySelector(".card-info"));}
 card.dataset.postId=item.postId||"";card.dataset.demo=item.isDemo?"true":"false";const open=()=>showDetails(item);card.addEventListener("click",open);card.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();open();}});feed.append(card);
});
let detailHistoryActive=false;
function showDetails(item){if(!detailHistoryActive){history.pushState({...history.state,rebDetail:true},"",location.href);detailHistoryActive=true;}document.getElementById("detailThumb").innerHTML=makeThumb(item);["detailVideo","detailPdf","detailFileLink","detailPreviewLink"].forEach(id=>{const old=document.getElementById(id);if(old)old.remove();});if(item.videoUrl){const video=document.createElement("video");video.id="detailVideo";video.className="detail-video";video.src=item.videoUrl;video.controls=true;video.playsInline=true;video.preload="metadata";document.getElementById("detailThumb").after(video);}if(item.pdfUrl){const frame=document.createElement("iframe");frame.id="detailPdf";frame.title="Book PDF preview";frame.src=item.pdfUrl;frame.style="width:100%;height:65vh;border:1px solid #405873;border-radius:10px;background:#fff;margin-top:12px";document.getElementById("detailThumb").after(frame);}const preview=item.previewUrl?{url:item.previewUrl,name:item.previewName}:null;if(preview){const link=document.createElement("a");link.id="detailPreviewLink";link.href=preview.url;link.target="_blank";link.rel="noopener";link.textContent="👁 View free preview · "+(preview.name||"Preview");link.style="display:inline-block;margin:12px 8px 12px 0;padding:10px 14px;border:1px solid #65e2d0;border-radius:9px;color:#9af5e9";document.getElementById("detailThumb").after(link);}const attachment=item.fileUrl?{url:item.fileUrl,name:item.fileName}:item.materialUrl?{url:item.materialUrl,name:item.materialName}:null;if(attachment){const link=document.createElement("a");link.id="detailFileLink";link.href=attachment.url;link.download=attachment.name||"download";link.textContent="⬇ Download "+(attachment.name||"attached file");link.style="display:inline-block;margin:12px 0;padding:10px 14px;border:1px solid #65e2d0;border-radius:9px;color:#9af5e9";document.getElementById("detailThumb").after(link);}document.getElementById("detailTitle").textContent=item.title;document.getElementById("detailDescription").textContent=item.desc;document.getElementById("detailMeta").textContent=(item.bundleLabel?item.bundleLabel+" · ":"")+item.type+" · "+item.creator+" · "+item.price;document.body.classList.add("detail-open");document.getElementById("detailOverlay").classList.add("open");window.dispatchEvent(new CustomEvent("reb:item-opened",{detail:{type:item.type||"",title:item.title||"",desc:item.desc||"",creator:item.creator||"",price:item.price||"",category:item.category||"",postId:item.postId||null,isDemo:!!item.isDemo,seller_country_code:item.seller_country_code||null,seller_currency:item.seller_currency||null,seller_price_amount:Number(item.seller_price_amount||0),hasPaidAccess:!!item.hasPaidAccess}}));}

const readerPanel=document.getElementById("readerPanel");
const readerLaunch=document.getElementById("readerLaunch");
const readerCopy=document.getElementById("readerCopy");
const chapterList=document.getElementById("chapterList");
const speedOptions=document.getElementById("speedOptions");
let activeBook=null,activeChapter=0,speechRate=1,currentWord=0,currentSentence=0,isSpeaking=false;
let speechUtterance=null,wordStarts=[],sentenceRanges=[],speechToken=0;
const speechAvailable=()=>("speechSynthesis" in window)&&("SpeechSynthesisUtterance" in window);
function stopSpeech(){speechToken++;if(speechAvailable())window.speechSynthesis.cancel();isSpeaking=false;speechUtterance=null;document.getElementById("toggleSpeech").textContent="▶ Play";document.getElementById("readerState").textContent="Paused";}
function renderReader(){
 const chapter=activeBook.chapters[activeChapter];
 document.getElementById("readerChapterTitle").textContent=chapter.title;
 document.getElementById("readerPosition").textContent="Chapter "+(activeChapter+1)+" of "+activeBook.chapters.length;
 chapterList.innerHTML="";
 activeBook.chapters.forEach((c,index)=>{const b=document.createElement("button");b.type="button";b.className="chapter-choice"+(index===activeChapter?" active":"");b.textContent=c.title;b.addEventListener("click",()=>selectChapter(index,true));chapterList.append(b);});
 const parts=chapter.text.match(/[^.!?]+[.!?]+|[^.!?]+$/g)||[chapter.text];
 let offset=0;sentenceRanges=[];wordStarts=[];
 readerCopy.innerHTML="";
 parts.forEach((part,index)=>{const span=document.createElement("span");span.className="sentence";span.textContent=part+(index<parts.length-1?" ":"");readerCopy.append(span);sentenceRanges.push({start:offset,end:offset+part.length,index});offset+=part.length+(index<parts.length-1?1:0);});
 const words=chapter.text.match(/\S+/g)||[];let searchAt=0;
 words.forEach(word=>{const at=chapter.text.indexOf(word,searchAt);wordStarts.push(at);searchAt=at+word.length;});
 currentWord=0;currentSentence=0;updateReaderProgress();
}
function highlightAt(charIndex){
 const range=sentenceRanges.find(r=>charIndex>=r.start&&charIndex<=r.end)||sentenceRanges[sentenceRanges.length-1];
 if(!range)return;currentSentence=range.index;
 readerCopy.querySelectorAll(".sentence").forEach((el,i)=>el.classList.toggle("active",i===currentSentence));
 const active=readerCopy.querySelector(".sentence.active");if(active)active.scrollIntoView({block:"nearest",behavior:"smooth"});
 const wordIndex=wordStarts.findIndex((start,i)=>start<=charIndex&&(i===wordStarts.length-1||wordStarts[i+1]>charIndex));
 if(wordIndex>=0)currentWord=wordIndex;updateReaderProgress();
}
function updateReaderProgress(){
 const total=wordStarts.length;const pct=total?Math.round((currentWord/total)*100):0;
 document.getElementById("readerProgress").textContent=pct+"% · "+currentWord+" / "+total+" words";
}
function speakFromCurrent(){
 if(!speechAvailable()){document.getElementById("readerState").textContent="Speech audio is not supported in this browser.";return;}
 const chapter=activeBook.chapters[activeChapter],words=chapter.text.match(/\S+/g)||[];
 const start=wordStarts[Math.min(currentWord,Math.max(0,wordStarts.length-1))]||0;
 const textToSpeak=chapter.text.slice(start);
 if(!textToSpeak.trim())return;
 stopSpeech();const token=++speechToken;
 speechUtterance=new SpeechSynthesisUtterance(textToSpeak);speechUtterance.rate=speechRate;speechUtterance.lang="en-US";
 speechUtterance.onstart=()=>{if(token!==speechToken)return;isSpeaking=true;document.getElementById("toggleSpeech").textContent="Ⅱ Pause";document.getElementById("readerState").textContent="Playing";};
 speechUtterance.onboundary=(event)=>{if(token!==speechToken)return;if(typeof event.charIndex==="number")highlightAt(start+event.charIndex);};
 speechUtterance.onend=()=>{if(token!==speechToken)return;isSpeaking=false;currentWord=words.length;updateReaderProgress();document.getElementById("toggleSpeech").textContent="▶ Play";document.getElementById("readerState").textContent="Finished";};
 speechUtterance.onerror=()=>{if(token!==speechToken)return;isSpeaking=false;document.getElementById("toggleSpeech").textContent="▶ Play";document.getElementById("readerState").textContent="Audio could not start";};
 window.speechSynthesis.speak(speechUtterance);
}
function selectChapter(index,autoplay){
 if(index<0||index>=activeBook.chapters.length)return;stopSpeech();activeChapter=index;renderReader();if(autoplay)speakFromCurrent();
}
function jumpWords(amount){
 const words=activeBook.chapters[activeChapter].text.match(/\S+/g)||[];
 currentWord=Math.max(0,Math.min(words.length-1,currentWord+amount));
 const char=wordStarts[currentWord]||0;highlightAt(char);
 if(isSpeaking)speakFromCurrent();
}
document.getElementById("openReader").addEventListener("click",()=>{readerPanel.classList.toggle("open");if(readerPanel.classList.contains("open"))readerPanel.scrollIntoView({behavior:"smooth",block:"nearest"});});
document.getElementById("toggleSpeech").addEventListener("click",()=>{
 if(!activeBook)return;
 if(isSpeaking&&speechAvailable()){window.speechSynthesis.pause();isSpeaking=false;document.getElementById("toggleSpeech").textContent="▶ Resume";document.getElementById("readerState").textContent="Paused";}
 else if(speechAvailable()&&window.speechSynthesis.paused){window.speechSynthesis.resume();isSpeaking=true;document.getElementById("toggleSpeech").textContent="Ⅱ Pause";document.getElementById("readerState").textContent="Playing";}
 else speakFromCurrent();
});
document.getElementById("previousChapter").addEventListener("click",()=>selectChapter(Math.max(0,activeChapter-1),true));
document.getElementById("nextChapter").addEventListener("click",()=>selectChapter(Math.min(activeBook.chapters.length-1,activeChapter+1),true));
document.getElementById("backTen").addEventListener("click",()=>jumpWords(-25));
document.getElementById("forwardTen").addEventListener("click",()=>jumpWords(25));
[0.5,0.75,1,1.25,1.5,1.75,2].forEach(rate=>{const b=document.createElement("button");b.type="button";b.textContent=rate+"x";if(rate===1)b.classList.add("active");b.addEventListener("click",()=>{speechRate=rate;speedOptions.querySelectorAll("button").forEach(x=>x.classList.toggle("active",x===b));if(isSpeaking)speakFromCurrent();});speedOptions.append(b);});
const originalShowDetails=showDetails;
showDetails=function(item){
 stopSpeech();originalShowDetails(item);activeBook=item.type==="Book"&&Array.isArray(item.chapters)?item:null;
 readerPanel.classList.remove("open");readerLaunch.style.display=activeBook?"flex":"none";
 if(activeBook)selectChapter(0,false);
};
window.addEventListener("beforeunload",()=>{if(speechAvailable())window.speechSynthesis.cancel();});

function closeDetails(fromPopState=false){stopSpeech();document.getElementById("detailOverlay").classList.remove("open");document.body.classList.remove("detail-open");if(detailHistoryActive){detailHistoryActive=false;if(!fromPopState&&history.state?.rebDetail)history.back();}}
document.getElementById("closeDetail").addEventListener("click",closeDetails);document.getElementById("detailOverlay").addEventListener("click",e=>{if(e.target.id==="detailOverlay")closeDetails();});document.addEventListener("keydown",e=>{if(e.key==="Escape")closeDetails();});

const uploadOverlay=document.getElementById("uploadOverlay"),uploadOptions=document.getElementById("uploadOptions"),uploadForm=document.getElementById("uploadForm"),uploadCategoryBar=document.getElementById("uploadCategoryBar");
let uploadKind="";const localUploadKey="reb_uploaded_content_v1";
let uploadPageScrollY=0;
function openUpload(){if(document.getElementById("detailOverlay")?.classList.contains("open"))closeDetails(true);if(document.getElementById("shortsViewer")?.classList.contains("open"))window.dispatchEvent(new Event("reb:close-shorts"));setRadialOpen(false);if(!document.body.classList.contains("upload-modal-open")&&!document.body.classList.contains("upload-category-open")){uploadPageScrollY=window.scrollY||window.pageYOffset||0;document.body.style.setProperty("--upload-lock-top",`-${uploadPageScrollY}px`);}document.body.classList.remove("upload-modal-open");document.body.classList.add("upload-category-open");uploadForm.classList.remove("open");uploadOptions.style.display="grid";uploadCategoryBar.classList.add("open");uploadOverlay.classList.remove("open");}
function beginUploadForm(){document.body.classList.remove("upload-category-open");if(!document.body.classList.contains("upload-modal-open")){uploadPageScrollY=window.scrollY||window.pageYOffset||0;document.body.style.setProperty("--upload-lock-top",`-${uploadPageScrollY}px`);document.body.classList.add("upload-modal-open");}uploadCategoryBar.classList.remove("open");uploadOverlay.classList.add("open");uploadOptions.style.display="none";}
function closeUpload(){const wasLocked=document.body.classList.contains("upload-modal-open")||document.body.classList.contains("upload-category-open");document.body.classList.remove("upload-category-open","upload-modal-open");uploadOverlay.classList.remove("open");uploadCategoryBar.classList.remove("open");uploadForm.classList.remove("open");uploadOptions.style.display="grid";if(wasLocked){document.body.style.removeProperty("--upload-lock-top");window.scrollTo(0,uploadPageScrollY);}if(history.state?.rebNav==="Upload"&&!window.__rebHandlingPopState)history.back();}
function returnToUploadCategories(){uploadOverlay.classList.remove("open");uploadForm.classList.remove("open");document.body.classList.remove("upload-modal-open");document.body.classList.add("upload-category-open");document.body.style.setProperty("--upload-lock-top",`-${uploadPageScrollY}px`);uploadOptions.style.display="grid";uploadCategoryBar.classList.add("open");}
function chooseUpload(kind){
 uploadKind=kind;uploadOptions.style.display="none";uploadForm.classList.add("open");
 const sellerCurrencySection=document.getElementById("sellerCurrencySection");
 const sellerCurrencySelect=document.getElementById("sellerCurrency");
 const needsSellerCurrency=kind==="digital"||((kind==="book"||kind==="both")&&document.getElementById("bookPrice").value==="Paid");
 sellerCurrencySection.hidden=!needsSellerCurrency;
 sellerCurrencySelect.required=needsSellerCurrency;
 sellerCurrencySelect.disabled=!needsSellerCurrency;
 const activeSections={
  book:kind==="book"||kind==="both",
  course:kind==="course"||kind==="both",
  digital:kind==="digital",
  video:kind==="video"||kind==="short"
 };
 for(const [sectionId,active] of Object.entries(activeSections)){
  const section=document.getElementById(sectionId+"Fields");
  section.hidden=!active;
  section.querySelectorAll("input,select,textarea").forEach(control=>{control.disabled=!active;});
 }
 document.getElementById("standaloneCoursePriceField").hidden=kind==="both"||kind==="course";
 document.getElementById("bookCourseFreeNote").hidden=kind!=="both";
 document.getElementById("coursePrice").value="Free";updateAds("coursePrice","courseAds","courseAmount");document.getElementById("courseVideoAds").textContent="Free Video · Available Ads Earning";
 document.getElementById("digitalFields").hidden=kind!=="digital";
 document.getElementById("videoFields").hidden=kind!=="video"&&kind!=="short";
 if(kind==="video"||kind==="short")document.getElementById("uploadIntro").textContent=kind==="video"?"Upload a standard video to your Video feed.":"Upload a short video to your Shorts feed.";
 document.getElementById("uploadIntro").textContent=kind==="both"?"Complete the book and course details below.":kind==="video"?"Upload a standard video to your Video feed.":kind==="short"?"Upload a short video to your Shorts feed.":"Add the details for your content.";
 prepareCompactUploadLayout(kind);
 document.getElementById("uploadMessage").textContent="";
}

function prepareCompactUploadLayout(kind){
 const currencySection=document.getElementById("sellerCurrencySection");
 if(currencySection&&!currencySection.dataset.compactWrapped){const currencyDetails=document.createElement("details");currencyDetails.className="upload-extra-details";const currencySummary=document.createElement("summary");currencySummary.textContent="Pricing Currency";const currencyContent=document.createElement("div");currencyContent.className="upload-extra-content";currencySection.parentNode.insertBefore(currencyDetails,currencySection);currencyContent.append(currencySection);currencyDetails.append(currencySummary,currencyContent);currencySection.dataset.compactWrapped="true";}
 const mediaBySection={book:"bookThumb",course:"courseVideo",digital:"digitalThumb",video:"videoFile"};
 const titleBySection={book:"bookTitle",course:"courseTitle",digital:"digitalTitle",video:"videoTitle"};
 const descBySection={book:"bookDesc",course:"courseDesc",digital:"digitalDesc",video:"videoDesc"};
 const activeIds=kind==="both"?["book","course"]:kind==="video"||kind==="short"?["video"]:[kind];
 activeIds.forEach(key=>{
  const section=document.getElementById(key+"Fields");
  if(!section||section.dataset.compactBuilt==="true")return;
  const findField=id=>{const control=document.getElementById(id);return control?.closest(".upload-field")||null;};
  const titleField=findField(titleBySection[key]),descField=findField(descBySection[key]),mediaField=findField(mediaBySection[key]);
  if(!titleField||!descField||!mediaField)return;
  const grid=document.createElement("div");grid.className="upload-compact-grid";
  const media=document.createElement("div");media.className="upload-compact-media";
  const copy=document.createElement("div");copy.className="upload-compact-copy";
  const stage=document.createElement("div");stage.className="upload-preview-stage";stage.textContent=key==="video"?"Video preview":key==="course"?"Course video preview":key==="digital"?"Product preview":"Book cover preview";
  const mediaInput=mediaField.querySelector('input[type="file"]');
  if(mediaInput){
   mediaInput.addEventListener("change",()=>{
    const file=mediaInput.files?.[0];if(!file)return;
    const old=stage.querySelector("img,video");if(old){if(old.dataset.objectUrl)URL.revokeObjectURL(old.dataset.objectUrl);old.remove();}
    const url=URL.createObjectURL(file);
    let preview;
    if(file.type.startsWith("video/")){preview=document.createElement("video");preview.controls=true;preview.muted=true;preview.playsInline=true;}
    else if(file.type.startsWith("image/")){preview=document.createElement("img");preview.alt="Selected upload preview";}
    else{stage.textContent=file.name;return;}
    preview.src=url;preview.dataset.objectUrl=url;stage.textContent="";stage.append(preview);
   });
  }
  media.append(stage,mediaField);copy.append(titleField);grid.append(media,copy);
  descField.classList.add("upload-compact-description");
  const extras=document.createElement("details");extras.className="upload-extra-details";
  const summary=document.createElement("summary");summary.textContent="Additional Details";
  const content=document.createElement("div");content.className="upload-extra-content";
  const remaining=Array.from(section.children).filter(node=>node!==grid&&node!==descField&&node.tagName!=="H3");
  remaining.forEach(node=>content.append(node));
  extras.append(summary,content);
  section.append(grid,descField,extras);
  section.dataset.compactBuilt="true";
 });
}


const uploadVisibility=document.getElementById("uploadVisibility");
const uploadScheduleMode=document.getElementById("uploadScheduleMode");
const uploadScheduledAt=document.getElementById("uploadScheduledAt");
const uploadScheduledAtField=document.getElementById("uploadScheduledAtField");
function syncUploadScheduleControls(){
 const isPrivate=uploadVisibility.value==="private";
 if(isPrivate&&uploadScheduleMode.value==="scheduled")uploadScheduleMode.value="now";
 uploadScheduleMode.disabled=isPrivate;
 uploadScheduledAtField.hidden=isPrivate||uploadScheduleMode.value!=="scheduled";
 uploadScheduledAt.disabled=isPrivate||uploadScheduleMode.value!=="scheduled";
 uploadScheduledAt.required=!isPrivate&&uploadScheduleMode.value==="scheduled";
}
uploadVisibility.addEventListener("change",syncUploadScheduleControls);
uploadScheduleMode.addEventListener("change",syncUploadScheduleControls);
syncUploadScheduleControls();
function updateAds(priceId,noteId,amountId){const paid=document.getElementById(priceId).value==="Paid";document.getElementById(noteId).textContent=paid?"No Ads":"Available Ads Earning";if(amountId){const amount=document.getElementById(amountId);amount.hidden=!paid;amount.required=paid;}}
document.getElementById("bookPrice").addEventListener("change",()=>{
 updateAds("bookPrice","bookAds","bookAmount");
 const paid=document.getElementById("bookPrice").value==="Paid";
 const activeBook=uploadKind==="book"||uploadKind==="both";
 const currencySection=document.getElementById("sellerCurrencySection");
 const currencySelect=document.getElementById("sellerCurrency");
 if(activeBook){
  currencySection.hidden=!paid;
  currencySelect.disabled=!paid;
  currencySelect.required=paid;
 }
});
document.getElementById("coursePrice").addEventListener("change",()=>{document.getElementById("coursePrice").value="Free";updateAds("coursePrice","courseAds","courseAmount");document.getElementById("courseVideoAds").textContent="Free Video · Available Ads Earning";});
document.getElementById("digitalInventoryMode").addEventListener("change",()=>{
 const mode=document.getElementById("digitalInventoryMode").value;
 const field=document.getElementById("digitalInventoryQuantityField");
 field.hidden=mode!=="limited";
 document.getElementById("digitalInventoryQuantity").required=mode==="limited";
});
uploadForm.addEventListener("reset",()=>{
 setTimeout(()=>{
  document.getElementById("digitalInventoryQuantityField").hidden=true;
  document.getElementById("digitalInventoryQuantity").required=false;
 },0);
});
 
uploadOptions.querySelectorAll("[data-kind]").forEach(b=>b.addEventListener("click",()=>{beginUploadForm();chooseUpload(b.dataset.kind);}));
document.getElementById("backUploadOptions").addEventListener("click",returnToUploadCategories);
document.getElementById("closeUpload").addEventListener("click",closeUpload);
document.getElementById("closeUploadCategoryBar").addEventListener("click",closeUpload);
uploadOverlay.addEventListener("click",e=>{if(e.target===uploadOverlay)closeUpload();});
const MAX_CONTENT_FILE_BYTES=5*1024*1024*1024;
function fileAsDataUrl(file){return new Promise((resolve,reject)=>{if(!file){resolve("");return;}if(!file.type.startsWith("image/")){reject(new Error("Please select an image file."));return;}if(file.size>2*1024*1024){reject(new Error("Thumbnail must be 2 MB or smaller."));return;}const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error("Could not read thumbnail."));reader.readAsDataURL(file);});}
function getSellerPriceSettings(required=false){
 const raw=document.getElementById("sellerCurrency")?.value||"";
 const [country,currency]=raw.split(":");
 if(!country||!currency){
  if(required)throw new Error("Select your country and currency to publish paid content.");
  return {seller_country_code:null,seller_currency:null};
 }
 return {seller_country_code:country,seller_currency:currency};
}
function attachSellerPrice(item,amount,paid){
 const settings=getSellerPriceSettings(!!paid);
 item.seller_country_code=settings.seller_country_code;
 item.seller_currency=settings.seller_currency;
 item.seller_price_amount=paid?Number(amount):0;
 item.price=paid?"Paid · "+Number(amount).toLocaleString(undefined,{maximumFractionDigits:2})+" "+settings.seller_currency:"Free";
 return item;
}
function newUploadItem(type,title,desc,price,thumb,language,author,category){
 return {type,title,desc,price,language:language||"",author:author||"",category:category||"Other",icon:type==="Book"?"📘":type==="Course"?"🎓":"💎",colors:type==="Book"?["#174d68","#273a78"]:type==="Course"?["#185b55","#284b88"]:["#67418c","#284d83"],creator:"Creator",views:0,thumbnail:thumb||""};
}
const videoDbName="reb_product_video_db";
function saveVideoBlob(id,blob){return new Promise((resolve,reject)=>{const req=indexedDB.open(videoDbName,2);req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains("videos"))db.createObjectStore("videos");if(!db.objectStoreNames.contains("uploads"))db.createObjectStore("uploads");};req.onerror=()=>reject(req.error);req.onsuccess=()=>{const db=req.result,tx=db.transaction("videos","readwrite");tx.objectStore("videos").put(blob,id);tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};};});}
function saveUploadBlob(id,blob){return new Promise((resolve,reject)=>{const req=indexedDB.open(videoDbName,2);req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains("videos"))db.createObjectStore("videos");if(!db.objectStoreNames.contains("uploads"))db.createObjectStore("uploads");};req.onerror=()=>reject(req.error);req.onsuccess=()=>{const db=req.result,tx=db.transaction("uploads","readwrite");tx.objectStore("uploads").put(blob,id);tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};};});}
function loadUploadBlob(id){return new Promise((resolve,reject)=>{const req=indexedDB.open(videoDbName,2);req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains("videos"))db.createObjectStore("videos");if(!db.objectStoreNames.contains("uploads"))db.createObjectStore("uploads");};req.onerror=()=>reject(req.error);req.onsuccess=()=>{const db=req.result,get=db.transaction("uploads","readonly").objectStore("uploads").get(id);get.onsuccess=()=>{db.close();resolve(get.result||null);};get.onerror=()=>{db.close();reject(get.error);};};});}
function loadVideoBlob(id){return new Promise((resolve,reject)=>{const req=indexedDB.open(videoDbName,2);req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains("videos"))db.createObjectStore("videos");if(!db.objectStoreNames.contains("uploads"))db.createObjectStore("uploads");};req.onerror=()=>reject(req.error);req.onsuccess=()=>{const db=req.result,get=db.transaction("videos","readonly").objectStore("videos").get(id);get.onsuccess=()=>{db.close();resolve(get.result||null);};get.onerror=()=>{db.close();reject(get.error);};};});}
async function restoreVideoUrls(list){for(const item of list){if(item.videoId&&!item.videoUrl){try{const blob=await loadVideoBlob(item.videoId);if(blob)item.videoUrl=URL.createObjectURL(blob);}catch(err){console.warn("Could not restore product video",err);}}for(const [idKey,urlKey] of [["pdfId","pdfUrl"],["previewId","previewUrl"],["fileId","fileUrl"],["materialId","materialUrl"]]){if(item[idKey]&&!item[urlKey]){try{const blob=await loadUploadBlob(item[idKey]);if(blob)item[urlKey]=URL.createObjectURL(blob);}catch(err){console.warn("Could not restore uploaded file",err);}}}}renderHomeFeed();}
uploadForm.addEventListener("submit",async e=>{
 e.preventDefault();const msg=document.getElementById("uploadMessage");msg.textContent="Preparing your content…";
 try{
  const additions=[];
  const bundleId=uploadKind==="both"?crypto.randomUUID():null;
  if(uploadKind==="book"||uploadKind==="both"){
   const title=document.getElementById("bookTitle").value.trim(),desc=document.getElementById("bookDesc").value.trim(),language=document.getElementById("bookLanguage").value,author=document.getElementById("bookAuthor").value.trim(),category=document.getElementById("bookCategory").value;
   if(!title)throw new Error("Please enter a book name.");
   const thumbFile=document.getElementById("bookThumb").files[0];const thumb=thumbFile?await fileAsDataUrl(thumbFile):"";
   const pdfFile=document.getElementById("bookPdf").files[0];if(!pdfFile||pdfFile.type!=="application/pdf"&&!pdfFile.name.toLowerCase().endsWith(".pdf"))throw new Error("Please upload the book as a PDF file.");if(pdfFile.size>MAX_CONTENT_FILE_BYTES)throw new Error("Book PDF must be 5 GB or smaller.");
   const bookPrice=document.getElementById("bookPrice").value,bookAmount=document.getElementById("bookAmount").value;if(bookPrice==="Paid"&&!(Number(bookAmount)>0))throw new Error("Enter a valid book price.");
   const book=attachSellerPrice(newUploadItem("Book",title,desc,bookPrice==="Paid"?"Paid · "+bookAmount:bookPrice,thumb,language,author,category),bookAmount,bookPrice==="Paid");book.pdfId="book-pdf-"+Date.now()+"-"+Math.random().toString(36).slice(2);book.pdfName=pdfFile.name;book.pdfFile=pdfFile;book.bundleId=bundleId;book.bundleRole=uploadKind==="both"?"book":null;book.pdfUrl=URL.createObjectURL(pdfFile);additions.push(book);
  }
  if(uploadKind==="course"||uploadKind==="both"){
   const title=document.getElementById("courseTitle").value.trim(),desc=document.getElementById("courseDesc").value.trim();
   if(!title)throw new Error("Please enter a course title.");
   const thumbFile=document.getElementById("courseThumb").files[0];const thumb=thumbFile?await fileAsDataUrl(thumbFile):"";
   const category=document.getElementById("courseCategory").value||"Other";
   const coursePrice="Free",courseAmount="";
   const course=attachSellerPrice(newUploadItem("Course",title,desc,"Free",thumb,"","",category),"",false);course.bookBundle=uploadKind==="both";course.bundleId=bundleId;course.bundleRole=uploadKind==="both"?"course":null;const lesson=document.getElementById("courseVideo").files[0];if(!lesson||!lesson.type.startsWith("video/"))throw new Error("Please upload at least one valid course video.");if(lesson.size>MAX_CONTENT_FILE_BYTES)throw new Error("Course video must be 5 GB or smaller.");course.videoId="course-video-"+Date.now()+"-"+Math.random().toString(36).slice(2);course.videoUrl=URL.createObjectURL(lesson);course.videoFile=lesson;additions.push(course);
  }
  if(uploadKind==="video"||uploadKind==="short"){
   const title=document.getElementById("videoTitle").value.trim(),desc=document.getElementById("videoDesc").value.trim(),category=document.getElementById("videoCategory").value,videoFile=document.getElementById("videoFile").files[0];
   if(!title)throw new Error("Please enter a video title.");
   if(!videoFile||!videoFile.type.startsWith("video/"))throw new Error("Please select a valid video file.");
   if(videoFile.size>MAX_CONTENT_FILE_BYTES)throw new Error("Video must be 5 GB or smaller.");
   const thumbFile=document.getElementById("videoThumb").files[0];const thumb=thumbFile?await fileAsDataUrl(thumbFile):"";
   const item=newUploadItem(uploadKind==="short"?"Short":"Video",title,desc,"Free",thumb,"","",category||"Other");item.videoFile=videoFile;additions.push(item);
  }
  if(uploadKind==="digital"){
   const title=document.getElementById("digitalTitle").value.trim(),desc=document.getElementById("digitalDesc").value.trim(),category=document.getElementById("digitalCategory").value;
   if(!title)throw new Error("Please enter a product name.");
   const digitalAmount=document.getElementById("digitalAmount").value;if(!(Number(digitalAmount)>0))throw new Error("Enter a valid product price.");
   const thumbFile=document.getElementById("digitalThumb").files[0];const thumb=thumbFile?await fileAsDataUrl(thumbFile):"";
    const product=attachSellerPrice(newUploadItem("Digital Product",title,desc,"Paid · "+digitalAmount,thumb,"","",category),digitalAmount,true);
   const inventoryMode=document.getElementById("digitalInventoryMode").value;
   const inventoryQuantity=inventoryMode==="exclusive"?1:inventoryMode==="limited"?Number(document.getElementById("digitalInventoryQuantity").value):null;
   if(inventoryMode==="limited"&&(!Number.isInteger(inventoryQuantity)||inventoryQuantity<1))throw new Error("Enter a whole number of available copies (at least 1).");
   product.inventoryMode=inventoryMode;
   product.inventoryQuantity=inventoryQuantity;
   const previewFile=document.getElementById("digitalPreview").files[0];if(previewFile){if(previewFile.size>MAX_CONTENT_FILE_BYTES)throw new Error("Free preview must be 5 GB or smaller.");if(!previewFile.type.startsWith("image/")&&previewFile.type!=="application/pdf"&&!previewFile.name.toLowerCase().endsWith(".pdf"))throw new Error("Free preview must be an image or PDF.");product.previewId="digital-preview-"+Date.now()+"-"+Math.random().toString(36).slice(2);product.previewName=previewFile.name;product.previewFile=previewFile;product.previewUrl=URL.createObjectURL(previewFile);}
   const productFile=document.getElementById("digitalFile").files[0];if(!productFile)throw new Error("Please upload the complete digital product file.");if(productFile.size>MAX_CONTENT_FILE_BYTES)throw new Error("Digital product file must be 5 GB or smaller.");product.fileId="digital-file-"+Date.now()+"-"+Math.random().toString(36).slice(2);product.fileName=productFile.name;product.productFile=productFile;product.fileUrl=URL.createObjectURL(productFile);
   const videoFile=document.getElementById("digitalVideo").files[0];
   if(videoFile){if(!videoFile.type.startsWith("video/"))throw new Error("Please select a valid video file.");if(videoFile.size>MAX_CONTENT_FILE_BYTES)throw new Error("Product video must be 5 GB or smaller.");product.videoId="product-video-"+Date.now()+"-"+Math.random().toString(36).slice(2);product.videoUrl=URL.createObjectURL(videoFile);product.videoFile=videoFile;}
   additions.push(product);
  }

  const visibility=uploadVisibility.value==="private"?"private":"public";
  const scheduleMode=visibility==="public"&&uploadScheduleMode.value==="scheduled"?"scheduled":"now";
  let scheduledPublishAt=null;
  if(scheduleMode==="scheduled"){
   if(!uploadScheduledAt.value)throw new Error("Please choose a date and time for scheduled publishing.");
   const selectedTime=new Date(uploadScheduledAt.value);
   if(Number.isNaN(selectedTime.getTime())||selectedTime.getTime()<=Date.now())throw new Error("Scheduled publishing time must be in the future.");
   scheduledPublishAt=selectedTime.toISOString();
  }
  const locationName=document.getElementById("uploadLocation").value.trim();
  additions.forEach(item=>{item.visibility=visibility;item.scheduleMode=scheduleMode;item.scheduledPublishAt=scheduledPublishAt;item.locationName=locationName;});

  msg.textContent="Uploading files securely and publishing…";
  if(typeof window.rebPublishItems!=="function")throw new Error("The secure upload service is still starting. Please try again in a moment.");
  const result=await window.rebPublishItems(additions);
  if(!result?.ok)throw new Error(result?.error||"Publishing failed. Your form is still available so you can retry.");
  uploadForm.reset();syncUploadScheduleControls();updateAds("bookPrice","bookAds","bookAmount");updateAds("coursePrice","courseAds","courseAmount");document.getElementById("courseVideoAds").textContent="Free Video · Available Ads Earning";
  msg.textContent="Content published successfully.";setTimeout(closeUpload,1600);
 }catch(err){msg.textContent=err.message||"Could not publish. Please try again.";}
});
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
 let visibleItems=activeFeedFilter==="All"?items:activeFeedFilter==="Book + Course"?items.filter(item=>item.bundleId):activeFeedFilter==="Course"?items.filter(item=>["Course","Book + Course"].includes(item.type)):items.filter(item=>activeFeedFilter==="Shorts"?["Short","Shorts"].includes(item.type):item.type===activeFeedFilter);
 // Attach the paired local PDF to its course card so both parts open together.
 if(activeFeedFilter==="Course"){
  visibleItems.forEach(course=>{
   if(!course.bundleId)return;
   const book=items.find(candidate=>candidate.bundleId===course.bundleId&&candidate.type==="Book");
   if(book){course.pdfUrl=book.pdfUrl||course.pdfUrl;course.pdfName=book.pdfName||course.pdfName;course.bundleBookTitle=book.title||"Included book";course.bundleLabel="Book + Course · Includes book PDF";}
  });
 }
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
  const card=document.createElement("article");card.className="feed-card";card.tabIndex=0;card.setAttribute("role","button");card.setAttribute("aria-label","Open "+item.title);
  card.innerHTML=makeThumb(item)+'<div class="card-info"><h2 class="card-title"></h2><p class="card-desc"></p><div class="meta"><span></span><span class="popularity">★ '+Number(item.views||0).toLocaleString()+" views</span></div></div>";
  if(item.thumbnail){const thumb=card.querySelector(".thumb");thumb.style.background="center/cover no-repeat url("+JSON.stringify(item.thumbnail)+")";thumb.querySelector(".thumb-icon").style.display="none";}
  if(item.videoUrl){const video=document.createElement("video");video.className="feed-video";video.src=item.videoUrl;video.controls=true;video.playsInline=true;video.preload="metadata";video.addEventListener("click",e=>e.stopPropagation());video.addEventListener("keydown",e=>e.stopPropagation());card.insertBefore(video,card.querySelector(".card-info"));}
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
