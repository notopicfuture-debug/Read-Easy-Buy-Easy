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
 const uploadIntroText={both:"Complete the book and course details below.",video:"Upload a standard video to your Video feed.",short:"Upload a short video to your Shorts feed."};
 document.getElementById("uploadIntro").textContent=uploadIntroText[kind]||"Add the details for your content.";
 prepareCompactUploadLayout(kind);
 if(kind==="short")document.getElementById("uploadIntro").textContent="Upload a short video to your Shorts feed.";
 document.getElementById("uploadMessage").textContent="";
}

function prepareCompactUploadLayout(kind){
 const currencySection=document.getElementById("sellerCurrencySection");
 if(currencySection&&!currencySection.dataset.compactWrapped){
  const currencyDetails=document.createElement("details");currencyDetails.className="upload-extra-details";
  const currencySummary=document.createElement("summary");currencySummary.textContent="Pricing Currency";
  const currencyContent=document.createElement("div");currencyContent.className="upload-extra-content";
  currencySection.parentNode.insertBefore(currencyDetails,currencySection);currencyContent.append(currencySection);currencyDetails.append(currencySummary,currencyContent);currencySection.dataset.compactWrapped="true";
 }
 const mediaBySection={book:"bookPdf",course:"courseVideo",digital:"digitalFile",video:"videoFile"};
 const thumbBySection={book:"bookThumb",course:"courseThumb",digital:"digitalThumb",video:"videoThumb"};
 const titleBySection={book:"bookTitle",course:"courseTitle",digital:"digitalTitle",video:"videoTitle"};
 const descBySection={book:"bookDesc",course:"courseDesc",digital:"digitalDesc",video:"videoDesc"};
 const activeIds=kind==="both"?["book","course"]:kind==="video"||kind==="short"?["video"]:[kind];
 const makePicker=(field,input,label,kindLabel)=>{
  if(!field||!input||field.dataset.pickerBuilt==="true")return;
  const help=field.querySelector("small");
  const button=document.createElement("button");button.type="button";button.className="upload-file-picker-button";
  button.setAttribute("aria-label",label);button.dataset.defaultLabel=label;button.dataset.defaultIcon=kindLabel==="image"?"🖼️":kindLabel==="pdf"?"📄":kindLabel==="video"?"▶️":"📁";button.innerHTML='<span class="upload-picker-icon" aria-hidden="true">'+(kindLabel==="image"?"🖼️":kindLabel==="pdf"?"📄":kindLabel==="video"?"▶️":"📁")+'</span><span class="upload-picker-copy"><strong>'+label+'</strong><small>Tap here to choose a file</small></span>';
  input.classList.add("upload-file-input-hidden");input.tabIndex=-1;input.setAttribute("aria-hidden","true");
  button.addEventListener("click",()=>input.click());
  input.addEventListener("change",()=>{
   const file=input.files?.[0];if(!file)return;
   button.classList.add("has-file");
   let preview=button.querySelector("img");
   if(kindLabel==="image"){
    if(preview){if(preview.dataset.objectUrl)URL.revokeObjectURL(preview.dataset.objectUrl);preview.remove();}preview=document.createElement("img");preview.alt="Selected thumbnail";preview.dataset.objectUrl=URL.createObjectURL(file);preview.src=preview.dataset.objectUrl;button.prepend(preview);
   }
   const copy=button.querySelector(".upload-picker-copy");
   copy.innerHTML="<strong>"+(kindLabel==="image"?"Thumbnail selected":"File selected")+"</strong><small></small>";
   copy.querySelector("small").textContent=file.name;
  });
  field.replaceChildren(button,input);if(help)field.append(help);
  field.dataset.pickerBuilt="true";
 };
 activeIds.forEach(key=>{
  const section=document.getElementById(key+"Fields");
  if(!section)return;
  const findField=id=>{const control=document.getElementById(id);return control?.closest(".upload-field")||null;};
  const titleField=findField(titleBySection[key]),descField=findField(descBySection[key]),mediaField=findField(mediaBySection[key]),thumbField=findField(thumbBySection[key]);
  const authorField=key==="book"?findField("bookAuthor"):null;
   const promoField=key==="digital"?findField("digitalVideo"):null;
  const thumbInput=document.getElementById(thumbBySection[key]);
  if(thumbField){
   const sharedBundleThumb=kind==="both"&&key==="course";
   thumbField.hidden=sharedBundleThumb;
   if(thumbInput)thumbInput.disabled=sharedBundleThumb;
  }
  if(section.dataset.compactBuilt==="true")return;
  if(!titleField||!descField||!mediaField||!thumbField)return;
  const mediaInput=mediaField.querySelector('input[type="file"]');
  const mediaKind=key==="book"?"pdf":key==="course"||key==="video"?"video":"file";
  makePicker(mediaField,mediaInput,key==="book"?"Upload book PDF":key==="course"?"Upload course video":key==="digital"?"Upload product file":"Upload video",mediaKind);
  makePicker(thumbField,thumbInput,"Upload thumbnail","image");
  if(promoField){
   const promoInput=promoField.querySelector('input[type="file"]');
   makePicker(promoField,promoInput,"Add product video (optional)","video");
  }
  const grid=document.createElement("div");grid.className="upload-compact-grid";
  const media=document.createElement("div");media.className="upload-compact-media";media.append(mediaField);
  const copy=document.createElement("div");copy.className="upload-compact-copy";copy.append(titleField);
  grid.append(media,copy);
  descField.classList.add("upload-compact-description");
  const extras=document.createElement("details");extras.className="upload-extra-details";
  const summary=document.createElement("summary");summary.textContent="Additional Details";
  const content=document.createElement("div");content.className="upload-extra-content";
  const excluded=new Set([grid,descField,thumbField,promoField,authorField]);
  const remaining=Array.from(section.children).filter(node=>!excluded.has(node)&&node.tagName!=="H3");
  remaining.forEach(node=>content.append(node));
  extras.append(summary,content);
  section.append(grid,thumbField);if(promoField)section.append(promoField);section.append(descField);
   if(authorField){authorField.classList.add("upload-author-field");section.append(authorField);}
   section.append(extras);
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
  document.querySelectorAll(".upload-file-picker-button").forEach(button=>{
   const preview=button.querySelector("img");if(preview?.dataset.objectUrl)URL.revokeObjectURL(preview.dataset.objectUrl);
   button.classList.remove("has-file");button.innerHTML='<span class="upload-picker-icon" aria-hidden="true">'+(button.dataset.defaultIcon||"📁")+'</span><span class="upload-picker-copy"><strong>'+button.dataset.defaultLabel+'</strong><small>Tap here to choose a file</small></span>';
  });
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
   const thumbInputId=uploadKind==="both"?"bookThumb":"courseThumb";const thumbFile=document.getElementById(thumbInputId).files[0];const thumb=thumbFile?await fileAsDataUrl(thumbFile):"";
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


// Public bridge for the authenticated upload entry module.
window.rebOpenUpload=()=>openUpload();
