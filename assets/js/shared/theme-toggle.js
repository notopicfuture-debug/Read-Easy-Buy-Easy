(function(){
 const body=document.body,host=document.querySelector(".auth-dialog")||document.querySelector(".top")||document.querySelector("header")||document.querySelector("main");
 if(!host)return;
 const button=document.createElement("button");button.type="button";button.id="rebThemeToggle";button.setAttribute("aria-label","Switch color theme");
 const apply=value=>{body.dataset.theme=value;button.textContent=value==="light"?"☀️":"🌙";button.setAttribute("aria-label",value==="light"?"Switch to dark theme":"Switch to light theme");try{localStorage.setItem("reb-theme",value);}catch{}};
 let initial="dark";try{initial=localStorage.getItem("reb-theme")==="light"?"light":"dark";}catch{}
 apply(initial);host.append(button);button.addEventListener("click",()=>apply(body.dataset.theme==="light"?"dark":"light"));
})();
