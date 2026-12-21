(() => {
  "use strict";
  const by = (id) => document.getElementById(id);
  const movie = by("video"), player = by("player"), frame = by("frame"), slider=by("timeline");
  const titles = ["动态程度","运动平滑度","成像质量","主体一致性","背景一致性","美学质量"];
  const number = n => String(n).padStart(2, "0");
  const mediaRoot = "/projects/coda/media/";
  const versions = [...document.querySelectorAll("[data-variant]")];
  let variant = "conditional", pending = null;
  let current = 0, rate = 1, loop = false, tick = 0, dragging = false, resume = false;
  const icon=(button, name, label) => {
    button.querySelector("use").setAttribute("href","#i-"+name);
    button.setAttribute("aria-label",label);
    button.title=label;
  };
  const pressed=(el,state)=>el.setAttribute("aria-pressed",String(state));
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
    img.src=mediaRoot+clip.key+"-thumb.jpg?v=4";
    n.textContent=number(i+1);
    btn.append(img,n);
    by("strip").append(btn);
    btn.onclick=()=>choose(i,true);
    return btn;
  });
  const frames=121, fps=24;
  const getFrame=()=>pending?.index ?? Math.min(frames-1,Math.floor(movie.currentTime*fps+0.0001));
  function renderTime() {
    const i=getFrame();
    if (!dragging) slider.value=i;
    slider.style.setProperty("--played",(100*Number(slider.value)/120)+"%");
    const index=Number(slider.value)+1;
    by("frameNo").textContent=String(index).padStart(3,"0")+" / 121 帧";
    by("time").textContent="0:"+number(Math.floor(i/fps));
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
    by("start").hidden=playing || (getFrame()>0 && !movie.ended);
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
  function choose(i, autoplay, index=0) {
    current=i;
    const clip=clips[i];
    showMessage("");
    thumbs.forEach((b,n)=>pressed(b,i===n));
    by("counter").textContent=number(i+1)+" / "+clips.length;
    by("sample").textContent=by("scoreID").textContent="ID "+clip.id;
    const guided = variant==="guided";
    versions.forEach(b=>pressed(b,b.dataset.variant===variant));
    movie.setAttribute("aria-label","样本 "+clip.id+"，Base 和 Coarse 第 23 步"+(guided?" CFG 4.5":"有声分支")+"预测、纯 Base 成片、CODA 成片");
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
    const base=mediaRoot+(guided?"guided/":"")+clip.key;
    const src=base+".mp4?v=4";
    by("download").href=src;
    by("download").download=clip.key+"-"+variant+".mp4";
    if(movie.getAttribute("src")!==src){
      movie.pause();
      pending={index, autoplay};
      movie.poster=base+".jpg?v=4";
      movie.preload="metadata";
      movie.src=src;
      movie.load();
      // Seeking is deferred until the new file has a timeline. Start from a
      // click immediately when there is no position to restore.
      if(autoplay && !index)play();
    } else if(autoplay) {
      pending=null;
      movie.currentTime=0;
      play();
    }
    updatePlay();
  }
  versions.forEach(button=>button.onclick=()=>{
    if(button.dataset.variant===variant) return;
    const resumeAfterLoad=pending?.autoplay ?? (!movie.paused && !movie.ended);
    const index=getFrame();
    variant=button.dataset.variant;
    choose(current,resumeAfterLoad,index);
  });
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
  movie.onerror=()=>{pending=null;showMessage("视频加载失败，请重试或下载本条。")};
  movie.onloadedmetadata=()=>{
    movie.playbackRate=rate;
    const restore=pending;
    pending=null;
    if(restore?.index>0){
      movie.currentTime=(restore.index+.25)/fps;
      if(restore.autoplay) play();
    }
    updatePlay();
  };
  movie.onseeked=updatePlay;
  movie.onvolumechange=()=>icon(by("sound"),movie.muted?"mute":"volume",movie.muted?"取消静音":"静音");
  by("sound").onclick=()=>{movie.muted=!movie.muted};
  by("start").onclick=by("play").onclick=movie.onclick=toggle;
  function seek(i){
    const index=Math.min(frames-1,Math.max(0,i));
    if(movie.readyState===0){
      pending={index, autoplay:false};
      movie.preload="auto";
    }else movie.currentTime=(index+.25)/fps;
    updatePlay();
  }
  function step(dir){movie.pause();seek(getFrame()+dir);}
  by("jump").querySelectorAll("button").forEach(button=>button.onclick=()=>{
    movie.pause();
    seek(Number(button.dataset.index));
  });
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
    if (e.altKey||e.ctrlKey||e.metaKey||document.querySelector("dialog[open]")) return;
    if (e.target.closest("input, textarea, select, [contenteditable], a")) return;
    if (e.key==="Escape"&&player.classList.contains("expanded")) return full();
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
  const panels=[...document.querySelectorAll(".views button")], single=by("single");
  const layouts={all:[0,4],steps:[0,2],finals:[2,2]};
  function setView(view){
    const one=!(view in layouts);
    const [first,count]=one?[Number(view),1]:layouts[view];
    panels.forEach(b=>pressed(b,b.dataset.view===view));
    single.value=one?view:"";
    single.classList.toggle("active",one);
    frame.style.setProperty("--ratio",String(count*512/576));
    frame.style.setProperty("--strip-width",(400/count)+"%");
    frame.style.setProperty("--pan",(-25*first)+"%");
  }
  panels.forEach(b=>b.onclick=()=>setView(b.dataset.view));
  single.onchange=()=>setView(single.value||"all");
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
  by("controls").hidden=by("tools").hidden=by("jump").hidden=false;
  choose(0,false);
})();
