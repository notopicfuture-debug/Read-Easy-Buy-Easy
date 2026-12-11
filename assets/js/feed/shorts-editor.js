import { socialUser } from "../shared/feed-state.js";

const editorId="rebShortEditor";
let activePost=null,sourceVideoUrl="",soundUrl="",sourceObjectUrl="",soundObjectUrl="",renderedFile=null;
const filters={
  none:"none",
  vivid:"saturate(1.45) contrast(1.08)",
  warm:"sepia(.22) saturate(1.2)",
  cool:"hue-rotate(12deg) saturate(1.12)",
  mono:"grayscale(1)",
  cinematic:"contrast(1.16) saturate(.82)"
};
function ensureEditor(){
 let root=document.getElementById(editorId);if(root)return root;
 root=document.createElement("div");root.id=editorId;root.setAttribute("role","dialog");root.setAttribute("aria-modal","true");root.setAttribute("aria-label","Shorts video editor");
 root.innerHTML=`<section class="reb-editor-panel">
  <div class="reb-editor-head"><h2 id="rebEditorTitle">Create a Short</h2><button type="button" class="reb-editor-close" aria-label="Close editor">×</button></div>
  <div class="reb-editor-preview"><video id="rebEditorVideo" playsinline muted controls></video><div class="reb-editor-preview-text" id="rebEditorTextPreview"></div></div><audio id="rebEditorAudioPreview" controls preload="none" aria-label="Preview selected sound"></audio>
  <div class="reb-editor-controls">
   <label class="reb-editor-wide">Choose your video<input id="rebEditorVideoFile" type="file" accept="video/*"></label>
   <label>Filter<select id="rebEditorFilter"><option value="none">Original</option><option value="vivid">Vivid</option><option value="warm">Warm</option><option value="cool">Cool</option><option value="mono">Black &amp; White</option><option value="cinematic">Cinematic</option></select></label>
   <label>Sound volume<input id="rebEditorVolume" type="range" min="0" max="100" value="85"></label>
   <label class="reb-editor-wide">Add text to video<input id="rebEditorText" type="text" maxlength="100" placeholder="Write something…"></label>
   <label class="reb-editor-wide">Replace sound (optional)<input id="rebEditorAudioFile" type="file" accept="audio/*"></label>
   <label class="reb-editor-wide">Video title<input id="rebEditorTitleInput" type="text" maxlength="120" placeholder="Give your Short a title"></label>
   <label class="reb-editor-wide">Description<input id="rebEditorDescription" type="text" maxlength="500" placeholder="Add a caption or description"></label>
  </div>
  <p class="reb-editor-note" id="rebEditorSoundNote">Choose a video to start editing. You can add a filter, text and a new sound.</p>
  <div class="reb-editor-actions"><button type="button" id="rebEditorPreviewPlay">Preview</button><button type="button" id="rebEditorRender" disabled>Render edited video</button><button type="button" id="rebEditorPublish" disabled>Continue to publish</button></div>
  <div class="reb-editor-status" id="rebEditorStatus" role="status" aria-live="polite"></div>
 </section>`;
 document.body.append(root);
 const $=id=>root.querySelector("#"+id),video=$("rebEditorVideo");
 root.querySelector(".reb-editor-close").addEventListener("click",closeEditor);
 root.addEventListener("click",e=>{if(e.target===root)closeEditor();});
 $("rebEditorVideoFile").addEventListener("change",()=>{
  const file=$("rebEditorVideoFile").files?.[0];if(!file)return;
  if(sourceObjectUrl)URL.revokeObjectURL(sourceObjectUrl);
  sourceObjectUrl=URL.createObjectURL(file);video.src=sourceObjectUrl;video.load();
  $("rebEditorStatus").textContent="Video ready. Choose a filter or add text.";
  $("rebEditorRender").disabled=false;$("rebEditorPublish").disabled=true;renderedFile=null;syncPreview();
 });
 $("rebEditorAudioFile").addEventListener("change",()=>{
  const file=$("rebEditorAudioFile").files?.[0];if(!file)return;
  if(soundObjectUrl)URL.revokeObjectURL(soundObjectUrl);
  soundObjectUrl=URL.createObjectURL(file);soundUrl=soundObjectUrl;
  $("rebEditorAudioPreview").src=soundUrl;$("rebEditorAudioPreview").load();
  $("rebEditorSoundNote").textContent="Custom sound selected: "+file.name;
 });
 $("rebEditorFilter").addEventListener("change",syncPreview);
 $("rebEditorText").addEventListener("input",syncPreview);
 $("rebEditorPreviewPlay").addEventListener("click",()=>{if(video.paused)video.play().catch(()=>{});else video.pause();});
 $("rebEditorRender").addEventListener("click",renderEditedVideo);
 $("rebEditorPublish").addEventListener("click",continueToPublish);
 return root;
}
function syncPreview(){
 const root=document.getElementById(editorId);if(!root)return;
 const video=root.querySelector("#rebEditorVideo"),filter=root.querySelector("#rebEditorFilter").value;
 video.style.filter=filters[filter]||"none";
 root.querySelector("#rebEditorTextPreview").textContent=root.querySelector("#rebEditorText").value;
}
function openEditor(post){
 activePost=post;renderedFile=null;
 const root=ensureEditor(),$=id=>root.querySelector("#"+id);
 sourceVideoUrl=post?.video_url||"";
 soundUrl=sourceVideoUrl;
 $("rebEditorTitle").textContent="Create with this sound";
 $("rebEditorSoundNote").textContent=sourceVideoUrl?"Using the sound from “"+(post.title||"this Short")+"”. Add your own video, or replace the sound below.":"This Short has no playable source sound. Add your own audio below.";
 $("rebEditorTitleInput").value=(post?.title?"Remix: "+post.title:"");
 $("rebEditorDescription").value=post?.creator_name?"Created with sound from "+post.creator_name:"";
 $("rebEditorAudioFile").value="";$("rebEditorVideoFile").value="";$("rebEditorText").value="";$("rebEditorFilter").value="none";
 $("rebEditorVideo").removeAttribute("src");$("rebEditorVideo").load();
 $("rebEditorAudioPreview").pause();$("rebEditorAudioPreview").src=soundUrl||"";$("rebEditorAudioPreview").load();
 $("rebEditorRender").disabled=true;$("rebEditorPublish").disabled=true;$("rebEditorStatus").textContent="Choose a video from your device to begin.";
 root.classList.add("open");document.body.classList.add("reb-editor-open");
}
function closeEditor(){
 const root=document.getElementById(editorId);if(!root)return;
 root.classList.remove("open");document.body.classList.remove("reb-editor-open");
 const v=root.querySelector("#rebEditorVideo");v.pause();root.querySelector("#rebEditorAudioPreview")?.pause();
}
function waitForEvent(target,name){return new Promise((resolve,reject)=>{const done=()=>{cleanup();resolve();},fail=()=>{cleanup();reject(new Error("Could not load the selected video."));},cleanup=()=>{target.removeEventListener(name,done);target.removeEventListener("error",fail);};target.addEventListener(name,done,{once:true});target.addEventListener("error",fail,{once:true});});}
async function renderEditedVideo(){
 const root=document.getElementById(editorId),$=id=>root.querySelector("#"+id),video=$("rebEditorVideo");
 if(!video.src||!video.videoWidth){$("rebEditorStatus").textContent="Please select a video first.";return;}
 if(!HTMLCanvasElement.prototype.captureStream||!window.MediaRecorder){$("rebEditorStatus").textContent="Video rendering is not supported by this browser. Try Chrome or publish the original video.";return;}
 const button=$("rebEditorRender");button.disabled=true;$("rebEditorPublish").disabled=true;$("rebEditorStatus").textContent="Rendering in real time. Keep this screen open…";
 let audioContext=null,audioSource=null,audioElement=null,raf=0,stream=null,recorder=null,chunks=[];
 try{
  const canvas=document.createElement("canvas"),w=720,h=1280;canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext("2d");
  const canvasStream=canvas.captureStream(30);
  const filter=$("rebEditorFilter").value,overlayText=$("rebEditorText").value.trim();
  const draw=()=>{
   ctx.fillStyle="#000";ctx.fillRect(0,0,w,h);
   if(video.readyState>=2){
    const scale=Math.min(w/video.videoWidth,h/video.videoHeight),dw=video.videoWidth*scale,dh=video.videoHeight*scale;
    ctx.save();ctx.filter=filters[filter]||"none";ctx.drawImage(video,(w-dw)/2,(h-dh)/2,dw,dh);ctx.restore();
    if(overlayText){
     ctx.save();ctx.textAlign="center";ctx.textBaseline="middle";ctx.font="bold 52px system-ui, sans-serif";
     const maxWidth=w*.82;let words=overlayText.split(/\s+/),lines=[],line="";
     for(const word of words){const test=line?line+" "+word:word;if(ctx.measureText(test).width>maxWidth&&line){lines.push(line);line=word;}else line=test;}if(line)lines.push(line);
     const start=h/2-(lines.length-1)*31;
     lines.forEach((ln,i)=>{ctx.lineWidth=5;ctx.strokeStyle="#000";ctx.strokeText(ln,w/2,start+i*62,maxWidth);ctx.fillStyle="#fff";ctx.fillText(ln,w/2,start+i*62,maxWidth);});ctx.restore();
    }
   }
   if(!video.ended&&recorder?.state==="recording")raf=requestAnimationFrame(draw);
  };
  const tracks=[...canvasStream.getVideoTracks()];
  const selectedAudio=$("rebEditorAudioFile").files?.[0];
  const chosenAudio=selectedAudio?URL.createObjectURL(selectedAudio):soundUrl;
  if(chosenAudio){
   audioElement=new Audio();audioElement.crossOrigin="anonymous";audioElement.src=chosenAudio;audioElement.loop=true;audioElement.volume=Number($("rebEditorVolume").value)/100;
   audioContext=new (window.AudioContext||window.webkitAudioContext)();await audioContext.resume();
   audioSource=audioContext.createMediaElementSource(audioElement);
   const destination=audioContext.createMediaStreamDestination();audioSource.connect(destination);audioSource.connect(audioContext.destination);
   tracks.push(...destination.stream.getAudioTracks());
   await audioElement.play();
  }
  stream=new MediaStream(tracks);
  const mime=["video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"].find(type=>MediaRecorder.isTypeSupported(type));
  if(!mime)throw new Error("This browser cannot export a WebM video. Try Chrome.");
  recorder=new MediaRecorder(stream,{mimeType:mime});const stopped=new Promise(resolve=>{recorder.onstop=resolve;});
  recorder.onerror=()=>{throw new Error("The browser stopped recording unexpectedly.");};
  recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data);};
  if(video.currentTime>0)await new Promise(resolve=>{video.addEventListener("seeked",resolve,{once:true});video.currentTime=0;});
  recorder.start(250);await video.play();draw();
  const finish=()=>{if(recorder?.state==="recording")recorder.stop();};
  video.addEventListener("ended",finish,{once:true});
  await stopped;
  cancelAnimationFrame(raf);audioElement?.pause();audioContext?.close();stream?.getTracks().forEach(t=>t.stop());
  const blob=new Blob(chunks,{type:mime});if(!blob.size)throw new Error("The edited video export was empty.");
  renderedFile=new File([blob],"read-easy-short-"+Date.now()+".webm",{type:mime});
  $("rebEditorStatus").textContent="Edited video is ready ("+(renderedFile.size/1024/1024).toFixed(1)+" MB).";
  $("rebEditorPublish").disabled=false;
 }catch(error){
  cancelAnimationFrame(raf);audioElement?.pause();audioContext?.close();stream?.getTracks().forEach(t=>t.stop());
  $("rebEditorStatus").textContent=error.message||"Could not render this video. Try a shorter clip or another sound.";
 }finally{button.disabled=false;}
}
async function continueToPublish(){
 if(!renderedFile)return;
 const root=document.getElementById(editorId),$=id=>root.querySelector("#"+id);
 const title=$("rebEditorTitleInput").value.trim()||"My Short";
 const description=$("rebEditorDescription").value.trim();
 closeEditor();
 window.dispatchEvent(new Event("reb:open-upload"));
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 await wait(650);
 const category=document.querySelector('#uploadOptions [data-kind="short"]');
 if(!category){alert("Please sign in and create your Creator Page before publishing a Short.");return;}
 category.click();await wait(500);
 const fileInput=document.getElementById("videoFile");
 if(fileInput){
  const transfer=new DataTransfer();transfer.items.add(renderedFile);fileInput.files=transfer.files;fileInput.dispatchEvent(new Event("change",{bubbles:true}));
 }
 const titleInput=document.getElementById("videoTitle"),descInput=document.getElementById("videoDesc");
 if(titleInput)titleInput.value=title;if(descInput)descInput.value=description;
 const message=document.getElementById("uploadMessage");
 if(message)message.textContent="Your edited Short is ready. Review the details and tap Publish.";
}
window.addEventListener("reb:use-short-sound",event=>openEditor(event.detail?.post||{}));
