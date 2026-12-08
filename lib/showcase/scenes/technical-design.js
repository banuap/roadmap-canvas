// Scene: Technical design. `S` is the engine context (see engine.js).
export const technicalDesign = {name:"Technical design",est:30000,async play(S){
  await S.prompt("Draft the architecture for usage-based billing");
  S.status("Designing the architecture");S.agentAt(560,320);
  const t=S.add("title",40,26);await S.agentTo(48,40,600);await S.type(t,"Usage-based billing · architecture",30);
  const N=[["apps","client","Client","Web & mobile apps","Send usage events",40,262],["gw","svc","Edge","API gateway","Auth, rate limits",250,262],["meter","svc","Service","Metering service","Counts usage per workspace",460,142],["bill","svc","Service","Billing service","Plans, rates, invoices",460,382],["stream","infra","Infra","Event stream","7-day retention",670,142],["db","infra","Infra","Usage store","Hourly rollups",670,382],["pay","ext","External","Payments provider","Charges cards",880,262]];
  const el={};
  for(const [k,kind,tag,tt,s,x,y] of N){await S.agentTo(x+150,y+20,480);el[k]=S.add("node tech",x,y,`<em>${tag}</em>${tt}<small>${s}</small>`);el[k].dataset.k=kind;await S.wait(120)}
  S.status("Connecting the services");
  const E=[["M210 295 L250 295","HTTPS",206,270],["M420 295 C 440 295, 440 175, 460 175","usage events",362,212],["M420 295 C 440 295, 440 415, 460 415","checkout",382,364],["M630 175 L670 175","publish",622,150],["M755 208 L755 382","hourly rollup",762,286],["M630 415 L670 415","read usage",612,424],["M545 448 C 545 545, 965 545, 965 328","charge invoice",722,500]];
  for(const [dd,l,lx,ly] of E){const m=dd.match(/([\d.]+) ([\d.]+)$/);await S.agentTo(+m[1]-8,+m[2]-4,420);await S.link(dd,null,true);S.add("elabel",lx,ly,l)}
  S.label(40,420,"Open questions","?");const q=S.add("card doc",40,448,"",{w:330});
  await S.agentTo(360,470,600);const w=S.writer(q);await w("li","Bill on hourly or daily rollups?");await w("li","What happens when the stream lags?");
  S.status("Drafted the billing architecture: 7 components, 7 flows",true);await S.agentTo(400,600,800);
  const le=S.human("leo",560,640),pr=S.human("priya",900,640);
  await Promise.all([le.to(560,200,1000),pr.to(770,190,1200)]);
  await le.say("Every event needs an idempotency key",14,26);
  await pr.say("Do we keep raw events past 7 days?",14,26);
  await S.wait(600);S.status("Adding your notes to the design");
  await S.agentTo(360,520,900);await w("li","Idempotency key on every event (Leo)");await w("li","Archive raw events to cold storage for 13 months (Priya)");
  S.status("Added 2 decisions from comments",true);S.agentHide();
  await S.wait(3200)}};
