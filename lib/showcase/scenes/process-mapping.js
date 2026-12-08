// Scene: Process mapping. `S` is the engine context (see engine.js).
export const processMapping = {name:"Process mapping",est:30000,async play(S){
  await S.prompt("Map how a feature request becomes a shipped release");
  S.status("Mapping the process");S.agentAt(560,320);
  S.label(40,26,"Request to release","⇢");
  const fr=S.add("card",40,56,["Customer","Product","Engineering","Release"].map((l,i)=>`<div class="plane" style="top:${i*130}px"><b>${l}</b></div>`).join(""),{w:1020,h:520});fr.style.position="absolute";
  const st={};
  const step=async(k,cls,t,x,y)=>{await S.agentTo(x+120,y+10,480);st[k]=S.add(cls,x,y,t);await S.wait(150)};
  await step("s1","proc","Submit request",160,99);
  await S.link("M225 143 C 225 251, 260 251, 320 251",null,true);
  await step("s2","proc","Triage",320,229);await S.link("M450 251 L490 251",null,true);
  await step("d1","diamond","Fits the<br>roadmap?",490,219);
  await S.link("M555 219 L555 143",null,true);S.add("elabel",562,170,"No");await step("no","proc","Decline with reason",490,99);
  await S.link("M620 251 L670 251",null,true);S.add("elabel",626,230,"Yes");await step("s3","proc","Write spec",670,229);
  await S.link("M735 273 L735 359",null,true);await step("s4","proc","Build",670,359);
  await S.link("M800 381 L850 381",null,true);await step("s5","proc","Code review",850,359);
  await S.link("M915 403 L915 489",null,true);await step("s6","proc","Ship release",850,489);
  await S.link("M980 511 C 1045 511, 945 300, 945 143",null,true);await step("s7","proc","Notify customer",880,99);
  S.status("Checking cycle times");
  for(const [t,x,y,bad] of [["avg wait 9 days",340,280,1],["1 day",568,300],["2 days",700,280],["6 days",700,410],["1 day",880,410],["same day",872,540]]){await S.agentTo(x+40,y+6,380);S.add("elabel"+(bad?" bad":""),x,y,t)}
  await S.agentTo(380,240,700);st.s2.classList.add("risk");
  const co=S.add("card callout",150,462,"",{w:330});const b=document.createElement("b");co.append(b);await S.type(b,"Bottleneck: Triage",20);const sp=document.createElement("span");co.append(sp);
  await S.type(sp,"Requests wait 9 days before anyone reads them. A weekly triage slot would cut lead time by about a third.",11);
  S.status("Mapped 8 steps across 4 teams and flagged 1 bottleneck",true);S.agentHide();await S.wait(600);
  const pr=S.human("priya",300,640),an=S.human("ana",1000,640);
  await Promise.all([pr.to(400,240,1000),an.to(960,110,1200)]);
  await pr.say("I'll own a Tuesday triage slot",14,26);
  await an.say("Link the release notes in the email",-230,34);
  await S.wait(3200)}};
