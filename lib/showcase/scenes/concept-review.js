// Scene: Concept review. `S` is the engine context (see engine.js).
export const conceptReview = {name:"Concept review",est:32000,async play(S){
  const top=`<div class="ph-notch"></div><div class="ph-t">Roadmap 2027</div><div class="ph-s">6 initiatives · Q1–Q4</div>`;
  const d=(i)=>`style="animation-delay:${i*110}ms"`;
  const PHONE={
    a:top+`<div class="ph-q pop"><span></span><span>Q1</span><span>Q2</span><span>Q3</span><span>Q4</span></div>`+[["Billing API",0,.45,"blue"],["Failover",.3,.4,"blue"],["Onboarding",0,.25,"orange"],["Referrals",.5,.4,"orange"],["SSO + SCIM",.05,.4,"green"],["Audit export",.5,.3,"green"]].map(([n,l,w,c],i)=>`<div class="ph-row pop" ${d(i+1)}><span>${n}</span><i><u style="left:${l*100}%;width:${w*100}%;background:var(--b-${c}-e)"></u></i></div>`).join(""),
    b:top+[["Now",[["Billing API","Q1"],["SSO + SCIM","Q1"]]],["Next",[["Failover","Q2"],["Referrals","Q3"]]],["Later",[["Audit export","Q3"],["Offline mode","Q4"]]]].map(([h,its],i)=>`<div class="ph-sec pop" ${d(i*3)}>${h}</div>`+its.map(([n,q],j)=>`<div class="ph-item pop" ${d(i*3+j+1)}>${n}<small>${q}</small></div>`).join("")).join(""),
    c:top+[["Billing API","In progress",62],["SSO + SCIM","Committed",20],["Onboarding","Shipped",100],["Failover","Exploring",8],["Referrals","Exploring",4]].map(([n,s,p],i)=>`<div class="ph-card pop" ${d(i)}><b>${n}</b><span class="ph-pill">${s}</span><i><u style="width:${p}%"></u></i></div>`).join("")};
  await S.prompt("Mock up three takes on the mobile roadmap screen");
  S.status("Sketching 3 variations");S.agentAt(560,320);
  S.label(40,40,"Roadmap screen variations","#");S.add("card",40,68,"",{w:650,h:500});
  const PH=[["A · Timeline",62,"a"],["B · Now / Next / Later",272,"b"],["C · Status first",482,"c"]];const phones={},vr={};
  for(const [lbl,x,v] of PH){await S.agentTo(x+175,130,650);S.add("vlabel",x+4,82,lbl);phones[v]=S.add("phone",x,104,`<div class="ph">${PHONE[v]}</div>`,{w:190,h:360});await S.wait(1000)}
  for(const [,x,v] of PH)vr[v]=S.add("vrow",x+78,482,'<span class="votes"></span>');
  S.status("Drafted 3 variations of the roadmap screen",true);await S.agentTo(700,560,800);
  const pr=S.human("priya",340,640),le=S.human("leo",700,640),an=S.human("ana",120,640);
  await Promise.all([pr.to(380,260,1000),le.to(600,200,1100),an.to(150,300,1200)]);
  S.dots(vr.b,["#BF5549"]);await pr.say("Now / Next reads fastest on a phone");
  S.dots(vr.c,["#1B7C97"]);await le.say("C works for exec check-ins",-180,30);
  S.dots(vr.a,["#B95E04"]);await an.to(380,380,800);S.dots(vr.b,["#1B7C97","#B95E04"]);await S.wait(900);
  S.status("Updating the spec from the vote");
  await S.agentTo(440,100,800);phones.b.classList.add("picked");S.add("badge",380,92,"Team pick");await S.wait(500);
  S.label(712,40,"Screen spec","▤");const spec=S.add("card doc",712,68,"",{w:170,h:500});await S.agentTo(870,90,700);
  const w=S.writer(spec);await w("span","Updated from the team vote","tagpill",10);await w("div","Roadmap screen, v2","h");
  await w("b","Decision");const p=document.createElement("span");spec.append(p);const hl=document.createElement("span");hl.className="hl";p.append(hl);await S.type(hl,"Go with B, Now / Next / Later.",16);const rest=document.createElement("span");p.append(rest);await S.type(rest," The team voted 3 to 1 to 1.",12);
  await w("b","Screens");await w("span","Roadmap, initiative detail, comments.");
  await w("b","Open question");await w("span","Does Later need dates at all?");
  S.label(902,40,"Interview guide","▤");const g=S.add("card doc",902,68,"",{w:170,h:500});await S.agentTo(1060,90,700);
  const w2=S.writer(g);await w2("span","For option B","tagpill",10);await w2("div","Testing the roadmap screen","h");
  await w2("b","Tasks");await w2("li","Find what ships next quarter.");await w2("li","Spot what's at risk.");await w2("li","Share it with your manager.");
  await w2("b","What we'll measure");await w2("span","Time to answer \"what's next?\" and a 1 to 5 confidence rating.");
  S.status("Updated the spec and interview guide for option B",true);S.agentHide();
  await S.wait(3200)}};
