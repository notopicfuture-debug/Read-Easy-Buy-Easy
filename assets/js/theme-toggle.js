(function(){
 const body=document.body;
 const theme=document.createElement("button");theme.type="button";theme.id="rebThemeToggle";theme.setAttribute("aria-label","Switch color theme");
 const applyTheme=value=>{body.dataset.theme=value;theme.textContent=value==="light"?"☀️":"🌙";theme.setAttribute("aria-label",value==="light"?"Switch to dark theme":"Switch to light theme");try{localStorage.setItem("reb-theme",value);}catch{}};
 let initial="dark";try{initial=localStorage.getItem("reb-theme")==="light"?"light":"dark";}catch{}
 const authDialog=document.querySelector(".auth-dialog");if(authDialog)authDialog.append(theme);applyTheme(initial);theme.addEventListener("click",()=>applyTheme(body.dataset.theme==="light"?"dark":"light"));
 const rail=document.getElementById("homeCategoryRail");
 rail?.querySelectorAll("[data-target]").forEach(button=>button.addEventListener("click",()=>{
  const target=button.dataset.target;
  const nav=document.querySelector('#radialItems .radial-item[data-label="'+target.replace(/"/g,'\\"')+'"]');
  if(nav)nav.click();
 }));
 /* Upload remains available from the compact navigation menu; no oversized home Create button. */
})();
