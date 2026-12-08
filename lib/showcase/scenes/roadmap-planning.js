// Scene: Roadmap planning. `S` is the engine context (see engine.js).
export const roadmapPlanning = {name:"Roadmap planning",est:30000,async play(S){
  await S.prompt("Turn our discovery notes into a 2027 roadmap");
  S.status("Building your roadmap board");S.agentAt(560,320);
  const title=S.add("title",40,26);await S.agentTo(48,40,700);await S.type(title,"2027 Roadmap Planning",36);
  S.label(40,92,"Discovery brief","▤");const doc=S.add("card doc",40,120,"",{w:230,h:330});await S.agentTo(262,140,700);
  const add=(tag,t,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;doc.append(e);return S.type(e,t,14)};
  await add("div","Brief: Retention push","h");
  await add("b","Goal");await add("span","Lift net revenue retention from 104% to 112%.");
  await add("b","What we heard");await add("span","Admins need SSO before renewal. Finance wants usage-based billing.");
  await add("b","Bets for 2027");await add("li","Usage-based billing API");await add("li","SSO + SCIM provisioning");await add("li","Offline mode for field teams");
  await add("b","How we'll know");await add("span","Expansion revenue up 20%.");
  S.label(300,92,"Prioritization","#");
  const m=S.add("card",300,120,`<div class="hd">Impact vs effort<span class="timer">05:00</span></div>`,{w:400,h:270});S.timer(m.querySelector(".timer"),300);
  [["Do now",28,42],["Big bets",212,42],["Fill-ins",28,146],["Park it",212,146]].forEach(([t,x,y])=>{const q=document.createElement("div");q.className="quad";Object.assign(q.style,{left:x+"px",top:y+"px",width:"176px",height:"98px"});q.textContent=t;m.append(q)});
  const ax=document.createElement("div");ax.className="axis";ax.style.cssText="left:150px;bottom:6px";ax.textContent="Effort: low → high";m.append(ax);
  await S.wait(300);
  for(const [t,c,x,y] of [["Usage-based billing API","--s-pink",360,190],["SSO + SCIM","--s-sky",545,186],["Dark mode","--s-yellow",370,292],["Template gallery","--s-mint",560,296]]){
    await S.agentTo(x+60,y+40,650);const s=S.add("sticky",x,y);s.style.background=`var(${c})`;s.textContent=t;await S.wait(250)}
  S.label(300,404,"Customer requests","▦");
  const rows=[["SSO + SCIM",41,"High"],["Usage-based billing",28,"High"],["Offline mode",19,"Medium"],["Dark mode",12,"Low"]];
  const tb=S.add("card",300,430,`<table><thead><tr><th>Request</th><th>Accounts</th><th>Priority</th></tr></thead><tbody></tbody></table>`,{w:400});
  await S.agentTo(690,470,600);
  for(const [r,n,p] of rows){const tr=document.createElement("tr");tr.className="pop";tr.innerHTML=`<td>${r}</td><td>${n}</td><td><span class="pri ${p}">${p}</span></td>`;tb.querySelector("tbody").append(tr);await S.wait(260)}
  S.cam(380,0);await S.agentTo(1010,110,1300);
  S.label(760,92,"2027 roadmap","⇶");
  const G={x:760,y:120,w:560};
  const gr=[{g:"Platform",c:"blue",rows:[["Usage-based billing API",.02,.42],["Multi-region failover",.3,.4]]},{g:"Growth",c:"orange",rows:[["Guided onboarding",.0,.24],["Referral program",.52,.4]]},{g:"Enterprise",c:"green",rows:[["SSO + SCIM",.05,.38],["Audit log export",.5,.3]]}];
  let html=`<div class="g-head"><span style="padding:8px 14px;color:var(--ink-3)">6 initiatives</span><div class="g-qs"><span>Q1 2027</span><span>Q2</span><span>Q3</span><span>Q4</span></div></div><div class="g-body">`;
  gr.forEach(g=>{html+=`<div class="g-row grp"><span class="lbl"><em style="background:var(--b-${g.c})">${g.g}</em></span><div class="g-track"></div></div>`;
    g.rows.forEach(([n,l,w])=>{html+=`<div class="g-row"><span class="lbl">${n}</span><div class="g-track"><div class="bar" data-w="${w}" style="left:${l*100}%;background:var(--b-${g.c});border-color:var(--b-${g.c}-e)">${n}</div></div></div>`})});
  html+=`<div class="today" style="left:calc(150px + (100% - 150px)*.06)"></div></div>`;
  const gc=S.add("card gantt",G.x,G.y,html,{w:G.w,h:280});
  await S.wait(400);
  for(const b of gc.querySelectorAll(".bar")){await S.agentTo(G.x+150+ (parseFloat(b.style.left)/100)*400+30,G.y+b.closest(".g-row").offsetTop+60,420);b.style.width=(b.dataset.w*100)+"%"}
  await S.link("M700 255 C 730 255, 730 196, 760 196",[[700,255],[760,196]]);
  await S.link("M700 500 C 735 500, 725 330, 760 330",[[700,500],[760,330]]);
  S.agentTo(1130,450,900);
  S.status("Added a 2027 roadmap board: brief, prioritization, requests, timeline",true);
  await S.wait(900);S.agentHide();
  const pr=S.human("priya",1040,520),le=S.human("leo",1300,520);
  await Promise.all([pr.to(985,333,1000),le.to(1035,193,1200)]);
  await pr.say("Can SSO ship before the April renewals?");
  await le.say("Billing API beta is on track for March");
  const an=S.human("ana",1250,560);await an.to(1180,470,900);
  const s=S.add("sticky lg",1196,450);s.style.background="var(--s-lilac)";s.textContent="3 enterprise deals need audit export";await S.wait(400);
  await an.say("Pulling audit export into Q3",-210,30);
  await S.wait(3000)}};
