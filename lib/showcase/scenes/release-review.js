// Scene: Release review. `S` is the engine context (see engine.js).
export const releaseReview = {name:"Release review",est:26000,async play(S){
  S.label(40,40,"Q4 delivery","▥");
  const kb=S.add("card",40,68,`<div class="hd">Q4 board</div>`,{w:470,h:500});
  [["Building",14],["In review",164],["Shipped",314]].forEach(([t,x])=>{const c=document.createElement("div");c.className="kcol";c.style.left=x+"px";c.innerHTML=`<b>${t}</b>`;kb.append(c)});
  const cards=[["Referral program","RM-31",0,0],["Audit log export","RM-27",1,0],["SSO + SCIM beta","RM-22",1,1],["Guided onboarding","RM-18",2,0],["Dark mode","RM-40",0,1],["Usage-based billing alpha","RM-12",1,2]];
  const pos=(c,r)=>[40+14+8+c*150,68+44+34+r*62];
  const ks=cards.map(([t,id,c,r])=>{const [x,y]=pos(c,r);return S.add("kcard",x,y,`${t}<small>${id}</small>`)});
  await S.wait(800);
  await S.prompt("Summarize what shipped in Q4 and draft the release notes");
  S.status("Checking what's done");S.agentAt(560,320);
  for(const [i,r] of [[1,1],[2,2],[5,3]]){const [x,y]=pos(...cards[i].slice(2));await S.agentTo(x+100,y+20,650);const [nx,ny]=pos(2,r);S.move(ks[i],nx,ny);await S.agentTo(nx+100,ny+20,850)}
  S.status("Drafting release notes");
  S.label(540,40,"Release notes","▤");const doc=S.add("card doc",540,68,"",{w:300,h:500});await S.agentTo(830,90,700);
  const add=(tag,t,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;doc.append(e);return S.type(e,t,13)};
  await add("div","What's new in Q4","h");await add("span","Four improvements for admins and growing teams.");
  await add("b","Guided onboarding");await add("span","A checklist that gets new workspaces to first project in under 10 minutes.");
  await add("b","SSO + SCIM (beta)");await add("span","Sign in with your identity provider and provision seats automatically.");
  await add("b","Audit log export");await add("span","Download a full activity log for compliance reviews.");
  await add("b","Usage-based billing (alpha)");await add("span","Invite-only. Pay for what your team uses.");
  S.label(870,40,"Impact","◔");
  const k1=S.add("card kpi",870,68,`<small>Week-1 activation</small><strong>32% → 41%</strong><svg viewBox="0 0 170 60" width="170" height="60"><path class="ar" d="M0 52 L28 48 L56 44 L84 40 L112 28 L140 22 L170 12 L170 60 L0 60Z"/><path class="ln" pathLength="1" d="M0 52 L28 48 L56 44 L84 40 L112 28 L140 22 L170 12"/></svg>`,{w:200});
  await S.agentTo(1040,150,700);k1.classList.add("on");await S.wait(900);
  const k2=S.add("card kpi",870,268,`<small>Support tickets per account</small><strong>−18%</strong><svg viewBox="0 0 170 60" width="170" height="60"><path class="ar" d="M0 14 L28 18 L56 16 L84 26 L112 34 L140 40 L170 46 L170 60 L0 60Z"/><path class="ln" pathLength="1" d="M0 14 L28 18 L56 16 L84 26 L112 34 L140 40 L170 46"/></svg>`,{w:200});
  await S.agentTo(1040,350,700);k2.classList.add("on");await S.wait(900);
  S.status("Moved 3 items to Shipped and drafted Q4 release notes",true);S.agentHide();await S.wait(600);
  const pr=S.human("priya",700,640),an=S.human("ana",1000,640);
  await Promise.all([pr.to(700,250,1000),an.to(960,140,1100)]);
  await pr.say("Mention the SSO beta waitlist link");
  await an.say("Activation jump is the headline",-200,30);
  await S.wait(3200)}};
