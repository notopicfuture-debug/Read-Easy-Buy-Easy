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
function makeThumb(item){const kind=item.bundleRole==="course"||item.bookBundle?"BOOK + COURSE":String(item.type||"Content").toUpperCase();const colors=Array.isArray(item.colors)?item.colors:["#174d68","#273a78"];const icon=item.icon|| (item.type==="Book"?"📘":item.type==="Course"?"🎓":item.type==="Digital Product"?"💎":"▶️");return '<div class="thumb" style="--c1:'+colors[0]+';--c2:'+(colors[1]||colors[0])+'"><span class="kind">'+(item.isDemo?"DEMO · ":"")+kind+'</span><span class="thumb-icon" aria-hidden="true">'+icon+'</span></div>'}
const feed=document.getElementById("homeFeed");
mixed.forEach(item=>{
 const isDemoShort=item.type==="Shorts"||item.type==="Short";const isDemoBundle=item.type==="Book + Course"||!!item.bookBundle;const isDemoProductVideo=item.type==="Digital Product"&&!!item.videoUrl;const isDemoWide=isDemoBundle||isDemoProductVideo||(!isDemoShort&&(item.type==="Video"||item.type==="Course"));const card=document.createElement("article");card.className="feed-card "+(isDemoWide?"feed-card--wide":isDemoShort?"feed-card--short":"feed-card--compact")+(isDemoBundle?" feed-card--bundle":"")+(isDemoProductVideo?" feed-card--product-video":"");card.tabIndex=0;card.setAttribute("role","button");card.setAttribute("aria-label","Open "+item.title);
 const demoPreview=isDemoBundle?'<div class="card-dual-preview"><div class="card-dual-part"><span class="card-dual-label">BOOK</span><span class="card-dual-icon">📘</span></div><div class="card-dual-part is-video"><span class="card-dual-label">COURSE</span><span class="card-dual-icon">▶️</span></div></div>':isDemoProductVideo?'<div class="card-dual-preview"><div class="card-dual-part"><span class="card-dual-label">PRODUCT</span><span class="card-dual-icon">💎</span></div><div class="card-dual-part is-video"><span class="card-dual-label">VIDEO</span><span class="card-dual-icon">▶️</span></div></div>':makeThumb(item);card.innerHTML=demoPreview+'<div class="card-info"><h2 class="card-title"></h2><p class="card-desc"></p><div class="meta"><span></span><span class="popularity">★ '+item.views.toLocaleString()+" views</span></div></div>";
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



// Public bridge: ES modules must not depend on this classic script's lexical scope.
window.rebShowDetails=(item)=>showDetails(item);

/* Combined listings use one cover and let visitors choose the included item. */
const rebShowDetailsBeforeChoices=showDetails;
showDetails=function(item){
 rebShowDetailsBeforeChoices(item);
 const choices=document.getElementById("detailContentChoices"),stage=document.getElementById("detailMediaStage");
 if(!choices||!stage)return;
 choices.innerHTML="";stage.innerHTML="";
 const isBookCourse=!!(item.bundleBookTitle&&item.videoUrl);
 const isProductVideo=item.type==="Digital Product"&&!!item.videoUrl;
 if(!isBookCourse&&!isProductVideo)return;
 ["detailVideo","detailPdf","detailFileLink","detailPreviewLink"].forEach(id=>document.getElementById(id)?.remove());
 const options=isBookCourse?[
  {id:"book",label:"📖 Book",title:item.bundleBookTitle||"Book"},
  {id:"course",label:"▶ Course",title:"Course video"}
 ]:[
  {id:"product",label:"💎 Product",title:"Digital product"},
  {id:"video",label:"▶ Video",title:"Product video"}
 ];
 const showOption=id=>{
  stage.innerHTML="";
  if(id==="book"){
   if(item.pdfUrl){const frame=document.createElement("iframe");frame.title="Included book PDF";frame.src=item.pdfUrl;frame.style.cssText="display:block;width:100%;height:68vh;border:1px solid #405873;border-radius:12px;background:#fff";stage.append(frame);}
   else{const note=document.createElement("p");note.className="detail-media-note";note.textContent="The book file is available to the owner or after the required purchase/access.";stage.append(note);}
  }
  if(id==="course"||id==="video"){
   const player=document.createElement("video");player.controls=true;player.playsInline=true;player.preload="metadata";player.className="detail-video";player.src=item.videoUrl;stage.append(player);
  }
  if(id==="product"){
   if(item.fileUrl){const link=document.createElement("a");link.href=item.fileUrl;link.download=item.fileName||"digital-product";link.className="detail-product-download";link.textContent="⬇ Open / Download "+(item.fileName||"Product file");stage.append(link);}
   else{const note=document.createElement("p");note.className="detail-media-note";note.textContent="The complete product file is available after purchase or owner access.";stage.append(note);}
   if(item.previewUrl){const preview=document.createElement("a");preview.href=item.previewUrl;preview.target="_blank";preview.rel="noopener";preview.className="detail-product-download";preview.textContent="👁 View free preview";stage.append(preview);}
  }
  choices.querySelectorAll("button").forEach(button=>button.classList.toggle("active",button.dataset.choice===id));
  const selectedBook=id==="book",selectedProduct=id==="product";
  const eventDetail=isBookCourse&&selectedBook?{
   type:"Book",title:item.bundleBookTitle||item.title,desc:item.desc||"",creator:item.creator||"",
   price:item.bundleBookPrice||"Free",postId:item.bundleBookPostId||null,
   seller_country_code:item.bundleBookSellerCountryCode||null,seller_currency:item.bundleBookSellerCurrency||null,
   seller_price_amount:Number(item.bundleBookSellerPriceAmount||0),hasPaidAccess:!!item.hasPaidAccess
  }:isProductVideo&&selectedProduct?{
   type:"Digital Product",title:item.title,desc:item.desc||"",creator:item.creator||"",price:item.price||"Free",
   postId:item.postId||null,seller_country_code:item.seller_country_code||null,seller_currency:item.seller_currency||null,
   seller_price_amount:Number(item.seller_price_amount||0),hasPaidAccess:!!item.hasPaidAccess
  }:{
   type:isBookCourse?"Course":"Video",title:item.title,desc:item.desc||"",creator:item.creator||"",
   price:"Free",postId:item.postId||null,hasPaidAccess:false
  };
  window.dispatchEvent(new CustomEvent("reb:item-opened",{detail:eventDetail}));
 };
 options.forEach(option=>{
  const button=document.createElement("button");button.type="button";button.className="detail-choice-button";button.dataset.choice=option.id;button.textContent=option.label;
  button.addEventListener("click",()=>showOption(option.id));choices.append(button);
 });
};

