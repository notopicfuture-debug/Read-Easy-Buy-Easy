const tabs=[...document.querySelectorAll("[data-tab]")],panels=[...document.querySelectorAll("[data-panel]")];
function showTab(name){tabs.forEach(t=>{const active=t.dataset.tab===name;t.classList.toggle("active",active);t.setAttribute("aria-selected",String(active));});panels.forEach(p=>p.classList.toggle("hidden",p.dataset.panel!==name));if(name==="wallet")history.replaceState(null,"","#wallet");}
tabs.forEach(t=>t.addEventListener("click",()=>showTab(t.dataset.tab)));
document.querySelectorAll("[data-tab-link]").forEach(a=>a.addEventListener("click",()=>showTab(a.dataset.tabLink)));
if(location.hash==="#wallet")showTab("wallet");
