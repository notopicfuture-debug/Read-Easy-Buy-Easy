document.getElementById("profileHomeLink").addEventListener("click",function(event){
 event.preventDefault();
 if(document.referrer&&new URL(document.referrer).origin===location.origin&&history.length>1)history.back();
 else location.assign(new URL("./index.html",location.href).href);
});
const historyTab=document.getElementById("historyTab"),savedTab=document.getElementById("savedTab");
historyTab.addEventListener("click",()=>{historyTab.classList.add("active");savedTab.classList.remove("active");historyTab.setAttribute("aria-selected","true");savedTab.setAttribute("aria-selected","false");document.getElementById("historyPanel").classList.remove("hidden");document.getElementById("savedPanel").classList.add("hidden");});
savedTab.addEventListener("click",()=>{savedTab.classList.add("active");historyTab.classList.remove("active");savedTab.setAttribute("aria-selected","true");historyTab.setAttribute("aria-selected","false");document.getElementById("savedPanel").classList.remove("hidden");document.getElementById("historyPanel").classList.add("hidden");});
document.getElementById("settingsToggle").addEventListener("click",()=>{const p=document.getElementById("settingsPanel"),open=p.classList.toggle("hidden")===false;document.getElementById("settingsToggle").setAttribute("aria-expanded",String(open));if(open)p.scrollIntoView({behavior:"smooth",block:"start"});});
document.getElementById("bio").addEventListener("input",()=>{document.getElementById("bioCount").textContent=String(document.getElementById("bio").value.length);});
