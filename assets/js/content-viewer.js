/* Read Easy Buy Easy — unified full-screen content viewer. */
(function(){
 const overlay=document.getElementById("detailOverlay"),detail=document.querySelector("#detailOverlay .detail");
 const choices=document.getElementById("detailContentChoices"),stage=document.getElementById("detailMediaStage");
 const closeButton=document.getElementById("closeDetail"),shortsViewer=document.getElementById("shortsViewer"),shortsScroll=document.getElementById("shortsScroll");
 const previousShowDetails=window.showDetails;let shortsObserver=null,activeShortVideos=[];
 function getVideoUrl(item){
  if(!item)return "";
  const direct=item.videoUrl||item.video_url||item.mediaUrl||item.media_url||item.playbackUrl||item.playback_url;
  if(typeof direct==="string"&&direct.trim())return direct.trim();
  const file=item.videoFile||item.video_file;
  if(file&&typeof URL!=="undefined"&&typeof URL.createObjectURL==="function"){
   if(!item.__rebObjectUrl)item.__rebObjectUrl=URL.createObjectURL(file);
   return item.__rebObjectUrl;
  }
  return "";
 }
 function clearShorts(){if(shortsObserver){shortsObserver.disconnect();shortsObserver=null;}activeShortVideos.forEach(v=>{try{v.pause();}catch(_){}});activeShortVideos=[];if(shortsScroll)shortsScroll.innerHTML="";shortsViewer?.classList.remove("open");document.body.classList.remove("shorts-open");}
 function getShortItems(selected){let source=[];try{source=items.filter(x=>x&&(x.type==="Short"||x.type==="Shorts")&&getVideoUrl(x));}catch(_){}if(selected&&!source.some(x=>x===selected||(x.id&&x.id===selected.id)))source.unshift(selected);const playable=source.filter(x=>getVideoUrl(x));if(selected&&!playable.includes(selected))playable.unshift(selected);return playable;}
 function renderShorts(selected,query=""){
  if(!shortsViewer||!shortsScroll)return;clearShorts();const all=getShortItems(selected),q=String(query||"").trim().toLowerCase();
  const list=q?all.filter(x=>[x.title,x.desc,x.creator,x.category].some(v=>String(v||"").toLowerCase().includes(q))):all;
  if(!list.length){const empty=document.createElement("div");empty.className="short-empty";empty.textContent="No Shorts are available yet.";shortsScroll.append(empty);}
  list.forEach((item,index)=>{
   const card=document.createElement("section");card.className="short-item";card.dataset.shortId=item.id||String(index);
   const video=document.createElement("video");video.className="short-video";video.src=getVideoUrl(item);video.playsInline=true;video.muted=true;video.loop=true;video.autoplay=index===0;video.preload=index===0?"auto":"metadata";video.setAttribute("playsinline","");
   video.addEventListener("click",()=>{if(video.paused)video.play().catch(()=>{});else video.pause();});
   const gradient=document.createElement("div");gradient.className="short-gradient";
   const actions=document.createElement("div");actions.className="short-actions";
   const mute=document.createElement("button");mute.type="button";mute.textContent="🔇";mute.setAttribute("aria-label","Unmute video");mute.addEventListener("click",()=>{video.muted=!video.muted;mute.textContent=video.muted?"🔇":"🔊";mute.setAttribute("aria-label",video.muted?"Unmute video":"Mute video");});
   const play=document.createElement("button");play.type="button";play.textContent="Ⅱ";play.setAttribute("aria-label","Pause video");play.addEventListener("click",()=>{if(video.paused){video.play().catch(()=>{});play.textContent="Ⅱ";play.setAttribute("aria-label","Pause video");}else{video.pause();play.textContent="▶";play.setAttribute("aria-label","Play video");}});
   actions.append(mute,play);const caption=document.createElement("div");caption.className="short-caption";
   const owner=document.createElement("div");owner.className="short-owner";const ownerName=document.createElement("strong");ownerName.textContent=item.creator||"Creator";owner.append(ownerName);
   const title=document.createElement("p");title.className="short-title";title.textContent=item.title||"Short video";
   const description=document.createElement("p");description.className="short-description";description.textContent=item.desc||"";caption.append(owner,title,description);
   card.append(video,gradient,actions,caption);shortsScroll.append(card);activeShortVideos.push(video);
  });
  shortsViewer.classList.add("open");document.body.classList.add("shorts-open");
  if("IntersectionObserver" in window){shortsObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{const v=entry.target.querySelector("video");if(!v)return;if(entry.isIntersecting&&entry.intersectionRatio>=0.65){activeShortVideos.forEach(other=>{if(other!==v)other.pause();});v.play().catch(()=>{});}else v.pause();}),{root:shortsScroll,threshold:[0.25,0.65,0.9]});shortsScroll.querySelectorAll(".short-item").forEach(card=>shortsObserver.observe(card));}
  else if(activeShortVideos[0])activeShortVideos[0].play().catch(()=>{});
 }
 function closeShorts(){clearShorts();}
 document.getElementById("shortsClose")?.addEventListener("click",closeShorts);window.addEventListener("reb:close-shorts",closeShorts);
 window.addEventListener("reb:open-shorts",()=>renderShorts(null));
 document.getElementById("shortsSearchForm")?.addEventListener("submit",e=>{e.preventDefault();renderShorts(null,document.getElementById("shortsSearchInput")?.value||"");});
 function note(message){const p=document.createElement("p");p.className="detail-media-note";p.textContent=message;stage.append(p);}
 function addVideo(url,label){const v=document.createElement("video");v.className="detail-video";v.controls=true;v.playsInline=true;v.preload="metadata";v.src=url;v.setAttribute("playsinline","");v.setAttribute("aria-label",label||"Content video");stage.append(v);}
 function addBook(item){if(item.pdfUrl){const f=document.createElement("iframe");f.className="detail-pdf-frame";f.title="Book PDF reader";f.src=item.pdfUrl;stage.append(f);}else note("The book PDF is not available in this preview, or requires the appropriate access.");}
 function addProduct(item){const file=item.fileUrl||item.materialUrl,name=item.fileName||item.materialName||"Product file";if(file){const a=document.createElement("a");a.href=file;a.download=name;a.className="detail-product-download";a.textContent="⬇ Open / Download "+name;stage.append(a);}else note("The complete product file is available after purchase or owner access.");if(item.previewUrl){const a=document.createElement("a");a.href=item.previewUrl;a.target="_blank";a.rel="noopener";a.className="detail-product-download";a.textContent="👁 View free preview";stage.append(a);}}
 function emitSelection(item,kind){const isBook=kind==="book",isProduct=kind==="product";const data=isBook?{type:"Book",title:item.bundleBookTitle||item.title,desc:item.desc||"",creator:item.creator||"",price:item.bundleBookPrice||item.price||"Free",postId:item.bundleBookPostId||item.postId||null,seller_country_code:item.bundleBookSellerCountryCode||item.seller_country_code||null,seller_currency:item.bundleBookSellerCurrency||item.seller_currency||null,seller_price_amount:Number(item.bundleBookSellerPriceAmount??item.seller_price_amount??0),hasPaidAccess:!!item.hasPaidAccess}:isProduct?{type:"Digital Product",title:item.title,desc:item.desc||"",creator:item.creator||"",price:item.price||"Free",postId:item.postId||null,seller_country_code:item.seller_country_code||null,seller_currency:item.seller_currency||null,seller_price_amount:Number(item.seller_price_amount||0),hasPaidAccess:!!item.hasPaidAccess}:{type:kind==="course"?"Course":"Video",title:item.title,desc:item.desc||"",creator:item.creator||"",price:"Free",postId:item.postId||null,hasPaidAccess:false};window.dispatchEvent(new CustomEvent("reb:item-opened",{detail:data}));}
 function showChoice(item,kind,emit=true){stage.innerHTML="";if(kind==="book")addBook(item);else if(kind==="course"||kind==="video")addVideo(getVideoUrl(item),kind==="course"?"Course video":"Video");else if(kind==="product")addProduct(item);choices.querySelectorAll("button").forEach(b=>b.classList.toggle("active",b.dataset.choice===kind));if(emit)emitSelection(item,kind);}
 function createChoice(item,kind,label){const b=document.createElement("button");b.type="button";b.className="detail-choice-button";b.dataset.choice=kind;b.textContent=label;b.addEventListener("click",()=>showChoice(item,kind,true));choices.append(b);}
 function showDetails(item){
  if(!item)return;const type=String(item.type||"");if(type==="Short"||type==="Shorts"){renderShorts(item);return;}closeShorts();
  const isBookCourse=!!(getVideoUrl(item)&&(item.bundleBookTitle||type==="Book + Course"||item.bookBundle));
  const isProductVideo=type==="Digital Product"&&!!getVideoUrl(item);
  const initialKind=isBookCourse?"book":isProductVideo?"product":type==="Book"?"book":type==="Digital Product"?"product":type==="Course"?"course":"video";
  const initialItem=isBookCourse&&type!=="Book"?{...item,type:"Book",title:item.bundleBookTitle||item.title,price:item.bundleBookPrice||item.price||"Free",postId:item.bundleBookPostId||item.postId||null}:item;
  if(typeof previousShowDetails==="function")previousShowDetails(initialItem);
  overlay?.classList.add("content-viewer-open");detail?.classList.add("content-viewer-detail");document.body.classList.add("content-viewer-locked");
  if(closeButton){closeButton.textContent="×";closeButton.setAttribute("aria-label","Close viewer");}
  document.getElementById("detailThumb").innerHTML="";["detailVideo","detailPdf","detailFileLink","detailPreviewLink"].forEach(id=>document.getElementById(id)?.remove());
  choices.innerHTML="";stage.innerHTML="";
  if(isBookCourse){createChoice(item,"book","📖 Book");createChoice(item,"course","▶ Course");}
  else if(isProductVideo){createChoice(item,"product","💎 Product");createChoice(item,"video","▶ Video");}
  showChoice(item,initialKind,false);
 }
 window.showDetails=showDetails;window.rebShowDetails=showDetails;
 function cleanupDetail(){overlay?.classList.remove("content-viewer-open");detail?.classList.remove("content-viewer-detail");document.body.classList.remove("content-viewer-locked");}
 closeButton?.addEventListener("click",cleanupDetail);window.addEventListener("popstate",cleanupDetail);
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&shortsViewer?.classList.contains("open"))closeShorts();else if(e.key==="Escape"&&overlay?.classList.contains("open"))cleanupDetail();});
})();