// Scene: Dependency mapping. `S` is the engine context (see engine.js).
export const dependencyMapping = {name:"Dependency mapping",est:24000,async play(S){
  await S.prompt("Map the dependencies between our Q2 initiatives");
  S.status("Tracing dependencies");S.agentAt(560,320);
  const title=S.add("title",40,26);await S.agentTo(48,40,600);await S.type(title,"Q2 dependency map",36);
  const N=[["auth","Auth service v2","Platform · Mar",60,140],["sso","SSO + SCIM","Enterprise · Apr",330,90],["admin","Enterprise admin console","Enterprise · Jun",600,90],["events","Billing events stream","Platform · Apr",60,320],["bill","Usage-based billing","Platform · May",330,320],["upgrade","Self-serve upgrade","Growth · Jun",600,320],["offline","Offline mode","Mobile · Jun",870,205]];
  const el={};
  for(const [k,t,s,x,y] of N){await S.agentTo(x+150,y+20,520);el[k]=S.add("node",x,y,`${t}<small>${s}</small>`);await S.wait(150)}
  const R=(k)=>{const n=N.find(n=>n[0]===k);return [n[3]+170,n[4]+28]}, L=(k)=>{const n=N.find(n=>n[0]===k);return [n[3],n[4]+28]};
  const edge=async(a,b)=>{const [x1,y1]=R(a),[x2,y2]=L(b);const mx=(x1+x2)/2;await S.agentTo(x2-10,y2,380);await S.link(`M${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`,[[x1,y1],[x2,y2]])};
  S.status("Linking 7 initiatives");
  await edge("auth","sso");await edge("sso","admin");await edge("events","bill");await edge("bill","upgrade");await edge("auth","bill");await edge("admin","offline");
  await S.agentTo(150,150,700);el.auth.classList.add("risk");
  const co=S.add("card callout",60,450,"",{w:330});const b=document.createElement("b");co.append(b);await S.type(b,"Critical path",20);const sp=document.createElement("span");co.append(sp);
  await S.type(sp,"If Auth service v2 slips past March, SSO, the admin console and usage billing all slip with it.",11);
  S.status("Mapped 6 dependencies and flagged 1 critical path",true);S.agentHide();await S.wait(600);
  const le=S.human("leo",400,640),pr=S.human("priya",900,640);
  await Promise.all([le.to(200,175,1000),pr.to(710,125,1200)]);
  await le.say("Adding a second engineer to auth",14,26);
  await pr.say("Can the console ship without SCIM?",14,26);
  await S.wait(3200)}};
