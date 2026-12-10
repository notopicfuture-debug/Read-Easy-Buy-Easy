(function(){
 const uploadShortcut=document.getElementById("rebQuickUpload");
 uploadShortcut?.addEventListener("click",()=>document.querySelector('#radialItems .radial-item[data-label="Upload"]')?.click());
 const profileShortcut=document.getElementById("rebProfileShortcut");
 profileShortcut?.addEventListener("click",event=>{event.preventDefault();location.href="profile.html";});
 window.addEventListener("reb:item-opened",event=>{
  const detail=document.querySelector("#detailOverlay .detail");
  if(!detail)return;
  let section=document.getElementById("relatedContent");
  if(!section){section=document.createElement("section");section.id="relatedContent";section.setAttribute("aria-label","Related content");detail.append(section);}
  const current=(window.__rebCurrentItemTitle||event.detail?.title||"").toLocaleLowerCase();
  const type=String(event.detail?.type||"");
  const related=(typeof items!=="undefined"?items:[]).filter(item=>{
   if(!item||String(item.title||"").toLocaleLowerCase()===current)return false;
   const same=String(item.type||"").toLowerCase()===type.toLowerCase();
   const sameCategory=event.detail?.category&&String(item.category||"").toLowerCase()===String(event.detail.category).toLowerCase();
   return same||sameCategory;
  }).slice(0,6);
  section.replaceChildren();
  const heading=document.createElement("h3");heading.textContent="More like this";section.append(heading);
  const grid=document.createElement("div");grid.className="related-grid";section.append(grid);
  related.forEach(item=>{
   const card=document.createElement("button");card.type="button";card.className="related-card";
   const image=document.createElement("div");image.innerHTML=typeof makeThumb==="function"?makeThumb(item):"";
   const info=document.createElement("span");const title=document.createElement("strong");title.textContent=item.title||"Untitled";
   const meta=document.createElement("small");meta.textContent=(item.creator||"Creator")+" · "+(item.type||"Content");
   info.append(title,meta);card.append(image.firstElementChild,info);
   card.addEventListener("click",()=>{if(typeof showDetails==="function")showDetails(item);});
   grid.append(card);
  });
  if(!related.length){const note=document.createElement("p");note.textContent="More content will appear here as creators publish new items.";note.style.color="#aebed5";section.append(note);}
 });
 const rail=document.getElementById("homeCategoryRail");
 rail?.querySelectorAll("[data-target]").forEach(button=>button.addEventListener("click",()=>{
  const target=button.dataset.target;
  const nav=document.querySelector('#radialItems .radial-item[data-label="'+target.replace(/"/g,'\\"')+'"]');
  if(nav)nav.click();
 }));

})();
