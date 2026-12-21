(() => {
  "use strict";
  const by = (id) => document.getElementById(id);
  const movie = by("video"), player = by("player"), frame = by("frame"), slider=by("timeline");
  const titles = ["动态程度","运动平滑度","成像质量","主体一致性","背景一致性","美学质量"];
  const number = n => String(n).padStart(2, "0");
  let current = 0, rate = 1, loop = false, tick = 0, dragging = false, resume = false;
  const icon=(button, name, label) => {
    button.querySelector("use").setAttribute("href","#i-"+name);
    button.setAttribute("aria-label",label);
    button.title=label;
  };
  const pressed=(el,state)=>el.setAttribute("aria-pressed",String(state));
  const root=document.documentElement;
  function theme(dark) {
    root.dataset.theme=dark?"dark":"light";
    icon(by("theme"),dark?"sun":"moon",dark?"切换浅色模式":"切换深色模式");
  }
  try { theme(localStorage.getItem("journal-mode")==="dark"); } catch {theme(false);}
  by("theme").onclick=()=>{
    theme(root.dataset.theme!=="dark");
    try {localStorage.setItem("journal-mode",root.dataset.theme);} catch {}
  };
  if (location.pathname.startsWith("/projects/coda/")) by("brand").href="/projects/";
  const showMessage = text => {
    by("message").textContent=text;
    by("message").hidden=!text;
  };
  const thumbs=clips.map((clip,i) => {
    const btn=document.createElement("button"), img=document.createElement("img"), n=document.createElement("span");
    btn.className="thumb";
    btn.title="样本 "+number(i+1)+" · ID "+clip.id;
    btn.setAttribute("aria-label","播放"+btn.title);
    img.alt="";
    img.src="./media/"+clip.key+"-thumb.jpg";
    n.textContent=number(i+1);
    btn.append(img,n);
    by("strip").append(btn);
    btn.onclick=()=>choose(i,true);
    return btn;
  });
  const frames=121, fps=24;
  const getFrame=()=>Math.min(frames-1,Math.floor(movie.currentTime*fps+0.0001));
  function renderTime() {
    const i=getFrame();
    if (!dragging) slider.value=i;
    slider.style.setProperty("--played",(100*Number(slider.value)/120)+"%");
    const index=Number(slider.value)+1;
    by("frameNo").textContent=String(index).padStart(3,"0")+" / 121 帧";
    by("time").textContent="0:"+number(Math.floor(movie.currentTime));
    slider.setAttribute("aria-valuetext","第 "+index+" 帧，共 121 帧");
  }
  function animate() {
    renderTime();
    if (!movie.paused && !movie.ended) tick=requestAnimationFrame(animate);
  }
  function updatePlay() {
    cancelAnimationFrame(tick);
    const playing=!movie.paused && !movie.ended;
    icon(by("play"),playing?"pause":"play",playing?"暂停":"播放");
    by("start").hidden=playing || (movie.currentTime>0 && !movie.ended);
    animate();
  }
  function play() {
    showMessage("");
    movie.playbackRate=rate;
    movie.play().catch(err=>{
      if (err.name==="AbortError") return;
      updatePlay();
      showMessage(err.name==="NotAllowedError"?"点击播放按钮继续观看。":"当前视频无法播放，可下载本条或切换其他样本。");
    });
  }
  const toggle=()=>movie.paused?play():movie.pause();
  function choose(i, autoplay) {
    current=i;
    const clip=clips[i];
    showMessage("");
    thumbs.forEach((b,n)=>pressed(b,i===n));
    by("counter").textContent=number(i+1)+" / "+clips.length;
    by("sample").textContent=by("scoreID").textContent="ID "+clip.id;
    movie.setAttribute("aria-label","样本 "+clip.id+" 原片、Teacher、CODA 三栏同步对比");
    by("scores").replaceChildren(...clip.metrics.map((pair,k)=>{
      const row=document.createElement("tr"), title=document.createElement("th");
      title.scope="row";
      title.textContent=titles[k];
      row.append(title);
      pair.forEach(v=>{
        const cell=document.createElement("td");
        cell.textContent=k===0?String(v):v.toFixed(4);
        cell.title=String(v);
        row.append(cell);
      });
      return row;
    }));
    const base="./media/"+clip.key;
    by("download").href=base+".mp4";
    by("download").download=clip.key+".mp4";
    if(movie.getAttribute("src")!==base+".mp4"){
      movie.pause();
      movie.poster=base+".jpg";
      movie.src=base+".mp4";
      movie.load();
    } else if(autoplay) movie.currentTime=0;
    updatePlay();
    if(autoplay) play();
  }
  function setMode(shouldLoop){
    loop=shouldLoop;
    pressed(by("series"),!loop);
    pressed(by("repeat"),loop);
    movie.loop=loop;
  }
  by("series").onclick=()=>setMode(false);
  by("repeat").onclick=()=>setMode(true);
  movie.onended=()=>{
    if (!loop && current<clips.length-1) choose(current+1,true);
    else updatePlay();
  };
  movie.onpause=movie.onplay=updatePlay;
  movie.ontimeupdate=renderTime;
  movie.onerror=()=>showMessage("视频加载失败，请重试或下载本条。");
  movie.onloadedmetadata=()=>{movie.playbackRate=rate;renderTime()};
  movie.onvolumechange=()=>icon(by("sound"),movie.muted?"mute":"volume",movie.muted?"取消静音":"静音");
  by("sound").onclick=()=>{movie.muted=!movie.muted};
  by("start").onclick=by("play").onclick=movie.onclick=toggle;
  function seek(i){
    const time=(Math.min(120,Math.max(0,i))+.01)/fps;
    if(movie.readyState===0){
      movie.preload="auto";
      movie.currentTime=time;
    }else movie.currentTime=time;
    renderTime();
  }
  function step(dir){movie.pause();seek(getFrame()+dir);}
  by("stepBack").onclick=()=>step(-1);
  by("stepNext").onclick=()=>step(1);
  slider.onpointerdown=()=>{dragging=true;resume=!movie.paused;movie.pause()};
  slider.oninput=()=>seek(Number(slider.value));
  function release(){
    if(!dragging)return;
    dragging=false;
    if(resume)play();
    resume=false;
  }
  window.addEventListener("pointerup",release);
  window.addEventListener("pointercancel",release);
  document.addEventListener("keydown",e=>{
    if (e.altKey||e.ctrlKey||e.metaKey) return;
    if (e.key==="Escape"&&player.classList.contains("expanded")) return full();
    if (e.target===slider) return;
    if (e.code==="Space" && e.target===document.body){e.preventDefault();toggle();}
    if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
      e.preventDefault();step(e.key==="ArrowLeft"?-1:1);
    }
  });
  const rates=[1,.75,.5,.25];
  by("speed").onclick=()=>{
    rate=rates[(rates.indexOf(rate)+1)%rates.length];
    movie.defaultPlaybackRate=movie.playbackRate=rate;
    by("speed").textContent=rate+"×";
    by("speed").setAttribute("aria-label","播放速度 "+rate+" 倍");
  };
  const panels=[...document.querySelectorAll(".mobileviews button")];
  panels.forEach((btn,i)=>btn.onclick=()=>{
    panels.forEach((el,j)=>pressed(el,i===j));
    if(i)frame.dataset.view=String(i);
    else delete frame.dataset.view;
    frame.style.setProperty("--pan",(-(i-1)*100/3)+"%");
  });
  function fullscreenLabel(){
    const on=document.fullscreenElement===player||player.classList.contains("expanded");
    icon(by("screen"),on?"shrink":"screen",on?"退出全屏":"全屏");
  }
  async function full(){
    if(document.fullscreenElement)await document.exitFullscreen();
    else if(player.classList.contains("expanded")){
      player.classList.remove("expanded");
      document.body.style.overflow="";
    }else{
      try{await player.requestFullscreen();}
      catch{
        player.classList.add("expanded");
        document.body.style.overflow="hidden";
      }
    }
    fullscreenLabel();
  }
  by("screen").onclick=full;
  document.onfullscreenchange=fullscreenLabel;
  movie.controls=false;
  by("controls").hidden=false;
  choose(0,false);
})();
