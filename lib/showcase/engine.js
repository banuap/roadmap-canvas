// Imperative timeline engine. React owns the page; this owns the canvas DOM while a scene plays.
export const PEOPLE={priya:["Priya","#BF5549"],leo:["Leo","#1B7C97"],ana:["Ana","#B95E04"]};
const P = PEOPLE;
const ARROW=c=>`<svg viewBox="0 0 17 17"><path d="M2 1l12.5 6.6-5.6 1.6L6 15z" fill="${c}" stroke="#fff" stroke-width="1.3" stroke-linejoin="round"/></svg>`;

export function createEngine(stage) {
  let world = stage.querySelector(".world");
  let run = 0, paused = false;
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function ctx(id){
  const alive=()=>{if(id!==run)throw "stop"};
  const wait=async ms=>{if(RM){alive();return}let t=0;while(t<ms){await new Promise(r=>setTimeout(r,40));alive();if(!paused)t+=40}};
  const S={wait,alive};
  S.add=(cls,x,y,html="",o={})=>{alive();const e=document.createElement("div");e.className="el pop "+cls;e.style.left=x+"px";e.style.top=y+"px";if(o.w)e.style.width=o.w+"px";if(o.h)e.style.height=o.h+"px";e.innerHTML=html;(o.parent||world).append(e);return e};
  S.move=(e,x,y)=>{e.style.left=x+"px";e.style.top=y+"px"};
  S.label=(x,y,t,ic="#")=>S.add("flabel",x,y,`<i>${ic}</i>${t}`);
  S.type=async(e,t,ms=28)=>{for(const ch of t){alive();e.textContent+=ch;await wait(ch===" "?ms*1.6:ms)}};
  let agent=null;
  S.agentAt=(x,y)=>{agent=document.createElement("div");agent.className="cur agent";agent.innerHTML=ARROW("#02375A")+`<span>✦ Assist</span>`;agent.style.transition="none";agent.style.transform=`translate(${x}px,${y}px)`;world.append(agent);agent.offsetWidth;agent.style.transition=""};
  S.agentTo=async(x,y,ms=800)=>{agent.style.transform=`translate(${x}px,${y}px)`;await wait(ms)};
  S.agentHide=()=>{if(agent)agent.style.opacity=0};
  S.human=(key,x,y)=>{const [name,col]=P[key];const c=document.createElement("div");c.className="cur";c.innerHTML=ARROW(col)+`<span style="background:${col};color:#fff">${name}</span>`;c.style.transition="none";c.style.transform=`translate(${x}px,${y}px)`;world.append(c);c.offsetWidth;c.style.transition="";
    return{el:c,pos:[x,y],async to(nx,ny,ms=900){this.pos=[nx,ny];c.style.transform=`translate(${nx}px,${ny}px)`;await wait(ms)},
      async say(t,dx=18,dy=-30){const b=document.createElement("div");b.className="bubble";b.style.left=(this.pos[0]+dx)+"px";b.style.top=(this.pos[1]+dy)+"px";b.innerHTML=`<b style="background:${col}">${name[0]}</b>`;const s=document.createElement("span");b.append(s);world.append(b);await S.type(s,t,24)}}};
  let status=null;
  S.status=(t,done)=>{alive();if(!status){status=document.createElement("div");status.className="status";stage.append(status)}status.className="status"+(done?" done":"");status.innerHTML="<i></i>";status.append(t)};
  S.prompt=async t=>{const p=document.createElement("div");p.className="prompt";p.innerHTML=`<small>✦ Assist</small><p></p><div class="row"><span>＋</span><span class="send">↑</span></div>`;stage.append(p);
    await wait(600);await S.type(p.querySelector("p"),t,34);await wait(450);p.querySelector(".send").classList.add("press");await wait(180);p.classList.add("out");await wait(450);p.remove()};
  S.writer=doc=>async(tag,t,cls,ms=13)=>{const e=document.createElement(tag);if(cls)e.className=cls;doc.append(e);await S.type(e,t,ms);return e};
  S.link=async(d,dot,arrow)=>{alive();const svg=world.querySelector(".links");const pa=document.createElementNS("http://www.w3.org/2000/svg","path");pa.setAttribute("d",d);pa.setAttribute("pathLength","1");svg.append(pa);pa.getBoundingClientRect();pa.classList.add("on");
    if(arrow)setTimeout(()=>{if(id===run)pa.setAttribute("marker-end","url(#ah)")},RM?0:750);
    if(dot){for(const [x,y] of dot){const c=document.createElementNS("http://www.w3.org/2000/svg","circle");c.setAttribute("cx",x);c.setAttribute("cy",y);c.setAttribute("r",3.5);svg.append(c)}}await wait(500)};
  S.cam=async(x,y,ms=1300)=>{world.style.transform=`translate(${-x}px,${-y}px)`;await wait(ms)};
  S.timer=(el,sec)=>{const iv=setInterval(()=>{if(id!==run){clearInterval(iv);return}if(paused)return;sec=Math.max(0,sec-1);el.textContent=`${String(Math.floor(sec/60)).padStart(2,"0")}:${String(sec%60).padStart(2,"0")}`},1000)};
  S.dots=(el,cols)=>{const v=el.querySelector(".votes");cols.forEach((c,i)=>setTimeout(()=>{if(id===run){const s=document.createElement("s");s.style.background=c;v.append(s)}},RM?0:i*220))};
  return S}

  function reset(){const w=document.createElement("div");w.className="world snap";w.id="world";w.innerHTML=`<svg class="links" viewBox="0 0 2400 1200"><defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" style="fill:var(--accent)"/></marker></defs></svg>`;world.replaceWith(w);world=w;stage.querySelectorAll(".prompt,.status").forEach(e=>e.remove());requestAnimationFrame(()=>w.classList.remove("snap"))}

  return {
    reducedMotion: RM,
    /** Plays a scene; resolves true if it finished, false if it was interrupted. */
    async play(scene) {
      run++; const id = run; reset();
      try { await scene.play(ctx(id)); } catch (e) { if (e !== "stop") console.error(e); return false; }
      return id === run;
    },
    stop() { run++; },
    setPaused(v) { paused = v; },
  };
}
