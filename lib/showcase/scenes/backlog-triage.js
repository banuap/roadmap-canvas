// Scene: Backlog triage. `S` is the engine context (see engine.js).
export const backlogTriage = {name:"Backlog triage",est:24000,async play(S){
  const notes=[["Setup took our admin two days","on"],["Can't export dashboards to PDF","rep"],["App is slow on older Android phones","mob"],["Invite flow is confusing","on"],["Need weekly usage report by team","rep"],["Sync drains battery","mob"],["Didn't know where to start","on"],["Charts don't filter by region","rep"],["Offline edits get lost","mob"],["Too many steps to add a project","on"],["CSV export misses custom fields","rep"],["Onboarding emails felt generic","on"]];
  const cols=["--s-yellow","--s-pink","--s-mint","--s-sky","--s-lilac"];
  const els=notes.map(([t,k],i)=>{const x=60+((i*173)%930),y=70+((i*97)%360)+(i%3)*30;const s=S.add("sticky lg",x,y);s.style.background=`var(${cols[i%5]})`;s.style.animationDelay=(i*50)+"ms";s.textContent=t;s.dataset.k=k;return s});
  await S.wait(900);
  await S.prompt("Cluster this week's feedback and rank the themes");
  S.status("Reading 12 notes");S.agentAt(560,320);await S.wait(800);
  const groups={on:{x:40,label:"Onboarding friction",n:5},rep:{x:310,label:"Reporting gaps",n:4},mob:{x:580,label:"Mobile performance",n:3}};
  S.status("Grouping by theme");
  const labels={};
  for(const [k,g] of Object.entries(groups)){await S.agentTo(g.x+20,70,600);labels[k]=S.add("cluster",g.x,66,`${g.label} <em>${g.n} notes</em><span class="votes"></span>`);
    let i=0;for(const s of els.filter(e=>e.dataset.k===k)){S.move(s,g.x+(i%2)*116,104+Math.floor(i/2)*92);i++;await S.wait(200)}await S.wait(300)}
  await S.agentTo(880,110,700);
  S.label(840,66,"Theme ranking","≡");
  const rk=S.add("card",840,94,`<div class="hd">Impact score</div><div class="rank"></div>`,{w:230});
  for(const [t,v] of [["Onboarding friction",86],["Reporting gaps",64],["Mobile performance",48]]){const d=document.createElement("div");d.className="pop";d.innerHTML=`${t}<span>${v}</span><i><u></u></i>`;rk.querySelector(".rank").append(d);await S.wait(120);d.querySelector("u").style.width=v+"%";await S.wait(420)}
  const note=S.add("card doc",840,290,"",{w:230});note.style.padding="12px 14px";
  const sp=document.createElement("span");note.append(sp);await S.type(sp,"Onboarding friction shows up in 5 of 12 notes and matches the churn interviews. Promote it to Q1.",12);
  S.status("Clustered 12 notes into 3 themes and ranked them",true);S.agentHide();await S.wait(600);
  const pr=S.human("priya",200,600),le=S.human("leo",700,600),an=S.human("ana",450,620);
  await Promise.all([pr.to(150,72,1000),le.to(420,72,1100),an.to(160,80,1200)]);
  S.dots(labels.on,["#BF5549","#1B7C97","#B95E04"]);S.dots(labels.rep,["#1B7C97"]);
  await S.wait(700);await pr.say("Agree, onboarding first",14,24);
  await le.to(690,72,900);S.dots(labels.mob,["#1B7C97"]);await le.say("Mobile matters for field teams too",14,24);
  await S.wait(3200)}};
