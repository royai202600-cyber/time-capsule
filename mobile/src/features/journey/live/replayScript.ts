// Inside the live map's page: replays of runs on foot. The map and the street are shown side by side: the map with every
// runner's line, and the street as the runner you follow sees it. An orienteering run is drawn on an orienteering map.
// Buildings, paths, parks and street names are the same OpenStreetMap tiles as the live map; the trees are only scenery.
import { C } from "../../../theme";

export const REPLAY_CSS = `
#street{position:absolute;left:0;right:0;top:0;height:40%;overflow:hidden;background:#E8F1F8;display:none}
#street .sv{position:absolute;inset:0}#street .on{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.split #street{display:block}.split #map{position:absolute!important;left:0;right:0;bottom:0;top:40%;width:auto;height:auto;border-top:4px solid ${C.white}}
@media (min-width:760px),(orientation:landscape){.split #street{height:auto;bottom:0;right:50%}.split #map{top:0;left:50%;border-top:0;border-left:4px solid ${C.white}}}
.thing{position:absolute;left:0;top:0;transform-origin:50% 100%;will-change:transform;display:none}
.thing.qp{width:74px;height:118px}.split .pin.quest .pin-body{scale:.74}
.thing.pal{width:150px;height:150px}.thing.pal i{position:absolute;inset:0;background-size:400% 100%;animation:gait .5s steps(4) infinite;filter:drop-shadow(0 0 1px #fff)}.thing.pal.left i{transform:scaleX(-1)}
.thing.pal.rest i{animation:none}.thing.pal b{position:absolute;left:50%;top:-8px;transform:translateX(-50%);background:var(--c);color:#fff;font-size:17px;line-height:26px;padding:0 11px;border-radius:99px;white-space:nowrap}
.sv-tag{position:absolute;left:12px;bottom:10px;background:var(--c);color:#fff;font-weight:600;font-size:14px;line-height:30px;padding:0 13px;border-radius:99px}
.sv-road{position:absolute;right:12px;bottom:10px;background:#1E6B4A;color:#fff;border:2px solid #fff;border-radius:7px;padding:3px 10px;font-size:13px;line-height:17px;text-align:center;max-width:46%}.sv-road:empty{display:none}.sv-road small{display:block;font-size:10.5px;line-height:13px;opacity:.92}
.sv-hit{position:absolute;inset:0;box-shadow:inset 0 0 0 7px #F07A1E,inset 0 0 70px 12px rgba(240,122,30,.6);animation:svhit .7s ease-out forwards}@keyframes svhit{to{opacity:0}}
.you.runner:not(.sel){opacity:.82}.you.runner.sel{z-index:26!important}.you.runner.sel .label{outline:2px solid #fff}
.split .you.runner .me{scale:.72;transform-origin:50% 88%}.split .you.runner .label{bottom:76px}.sporting .pin{display:none}
/* On the orienteering map a runner is their portrait, exactly on the spot. The names are on the chips below. */
.you.runner .face{display:none}.sporting .you.runner .me{display:none}
.sporting .you.runner .face{display:block;position:absolute;left:50%;top:50%;width:28px;height:28px;margin:-17px;border-radius:50%;border:3px solid var(--c);background-color:#fff;background-size:33.4px;background-position:-2.5px -3.2px;box-shadow:0 0 0 1.5px #fff,0 2px 6px rgba(22,38,63,.45)}
.sporting .you.runner .label{display:none}.sporting .you.runner.sel .face{scale:1.36}
.sporting .you.runner.sel .label{display:block;bottom:auto;top:calc(50% + 27px);left:50%;transform:translateX(-50%);font-size:11.5px;line-height:14px;padding:2px 8px;outline:1.5px solid #fff}.sporting .you.runner .label:after{display:none}
.ctl{color:#A3218E;font-weight:700;font-size:19px;line-height:19px;text-shadow:0 0 3px #fff,0 0 3px #fff,0 0 2px #fff;pointer-events:none;z-index:4}
.ctf{width:15px;height:15px;border:1.5px solid #7A3A08;background:linear-gradient(135deg,#fff 50%,#F07A1E 50%);pointer-events:none;z-index:3}
/* While you play, the controls are on the map itself: the quest pin is only where you tap, until it fans out. */
.oplay .pin.quest:not(.fanned) .pin-body{translate:0 40px}.oplay .pin.quest:not(.fanned) .photo{opacity:0}.oplay .pin.quest:not(.fanned) :is(.tag,.ring,.disc){display:none}
#refit{position:absolute;right:12px;z-index:60;width:44px;height:44px;padding:0;border:0;border-radius:50%;background:rgba(246,248,251,.96);color:${C.blue};box-shadow:0 2px 10px rgba(22,38,63,.22);display:none;cursor:pointer}
#refit.on{display:flex;align-items:center;justify-content:center}
@media (prefers-reduced-motion:reduce){.sv-hit{display:none}.thing.pal i{animation:none}}
`;

export const REPLAY_JS = `
const RP=(()=>{
const EYE=1.65,FOV=62,PUR='#A3218E',NONE={type:'FeatureCollection',features:[]};
let O={lat:0,lng:0},KX=1;const KY=110574;
const XY=(lat,lng)=>[(lng-O.lng)*KX,(lat-O.lat)*KY],LL=p=>[O.lng+p[0]/KX,O.lat+p[1]/KY],hyp=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const kinds=k=>['in',['get','kind'],['literal',k]],ROAD=['highway','major_road','minor_road'],GREEN=['park','garden','grass','wood','forest','recreation_ground','nature_reserve','playground','cemetery'];
// ---- the orienteering map: tan paving, yellow open land, grey buildings, black outlines, purple course ----
let hidden=null,course=null,ctls=[],asked=0;
const own=id=>/^(s-|runs$|trail$|reach-|area-|mark-)/.test(id);
function sportLayers(){if(map.getLayer('s-bg')||!map.getSource('base'))return;
  map.addSource('s-course',{type:'geojson',data:NONE});map.addSource('s-north',{type:'geojson',data:NONE});
  const add=(id,l,at)=>map.addLayer({id,...l},at||'reach-fill'),base=(id,type,src,filter,paint,layout)=>add(id,{type,source:'base','source-layer':src,...(filter?{filter}:{}),paint,layout:layout||{}});
  const round={'line-cap':'round','line-join':'round'},w=(a,b,c)=>['interpolate',['exponential',1.7],['zoom'],14,a,16,b,19,c];
  add('s-bg',{type:'background',paint:{'background-color':'#F6DDBB'}});
  base('s-open','fill','landuse',kinds(GREEN),{'fill-color':'#FFD27A'});
  base('s-wood','fill','landuse',kinds(['wood','forest']),{'fill-color':'#BFE3A4'});
  base('s-water','fill','water',null,{'fill-color':'#7FCDEE'});base('s-shore','line','water',null,{'line-color':'#1B1B1B','line-width':1});
  base('s-case','line','roads',kinds(ROAD),{'line-color':'#6B4A2B','line-width':w(2.6,9.4,42)},round);
  base('s-path-case','line','roads',kinds(['path']),{'line-color':'#6B4A2B','line-width':w(1.4,3.8,15)},round);
  base('s-road','line','roads',kinds(ROAD),{'line-color':'#F9E6CB','line-width':w(1.6,7.8,40)},round);
  base('s-path','line','roads',kinds(['path']),{'line-color':'#F9E6CB','line-width':w(.6,2.4,13)},round);
  base('s-house','fill','buildings',null,{'fill-color':'#8B8B8B'});base('s-wall','line','buildings',null,{'line-color':'#1B1B1B','line-width':w(.5,.9,2)});
  add('s-north',{type:'line',source:'s-north',paint:{'line-color':'#2C6FA8','line-width':.8,'line-opacity':.7}});
  add('s-leg',{type:'line',source:'s-course',filter:['==',['geometry-type'],'LineString'],layout:{'line-join':'round'},paint:{'line-color':PUR,'line-width':3}},'runs');
  add('s-ring',{type:'circle',source:'s-course',filter:['==',['geometry-type'],'Point'],paint:{'circle-radius':['get','r'],'circle-color':PUR,'circle-opacity':['case',['get','got'],.32,0],'circle-stroke-color':PUR,'circle-stroke-width':3.2}},'runs')}
const ours=()=>map.getLayersOrder().filter(id=>id.startsWith('s-'));
function hide(){for(const id of map.getLayersOrder())if(!own(id)&&map.getLayoutProperty(id,'visibility')!=='none'){hidden.add(id);map.setLayoutProperty(id,'visibility','none')}}
function drawCourse(){if(!course)return;const{start,stops,ordered}=course,mpp=40075016.686*Math.cos(stops[0].lat*Math.PI/180)/(512*Math.pow(2,map.getZoom())),q=stops.map(s=>XY(s.lat,s.lng)),o=start&&XY(start.lat,start.lng),f=[],R=15*mpp,end=q.length-1;
  const line=p=>f.push({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:p.map(LL)}}),ring=(p,r,got)=>f.push({type:'Feature',properties:{r,got:!!got},geometry:{type:'Point',coordinates:LL(p)}});
  if(o){const a=Math.atan2(q[0][1]-o[1],q[0][0]-o[0]);line([0,1,2,0].map(i=>[o[0]+R*1.25*Math.cos(a+i*2*Math.PI/3),o[1]+R*1.25*Math.sin(a+i*2*Math.PI/3)]))}
  q.forEach((p,i)=>{ring(p,15,stops[i].done);if(ordered&&i===end)ring(p,20);const s=i?q[i-1]:o;if(!ordered||!s)return;const d=hyp(s,p),a=R*1.15,b=R*(i===end?1.45:1.05);if(d>a+b)line([a,d-b].map(k=>[s[0]+(p[0]-s[0])*k/d,s[1]+(p[1]-s[1])*k/d]))});
  map.getSource('s-course').setData({type:'FeatureCollection',features:f})}
// The start (if it is known) and every control. No stops puts the normal map back.
function sport(stops,start,ordered,replay){const mine=++asked;ctls.forEach(m=>m.remove());ctls=[];course=null;
  if(!stops||!stops.length){if(hidden){for(const id of hidden)if(map.getLayer(id))map.setLayoutProperty(id,'visibility','visible');hidden=null;for(const id of ours())map.setLayoutProperty(id,'visibility','none')}mapEl.classList.remove('sporting','oplay');return}
  // The tiles may still be on their way.
  if(!map.getSource('base')){setTimeout(()=>{if(mine===asked)sport(stops,start,ordered,replay)},300);return}
  if(!sv)origin(stops[0]);sportLayers();for(const id of ours())map.setLayoutProperty(id,'visibility','visible');
  if(!hidden)hidden=new Set();hide();
  course={start,stops,ordered};drawCourse();
  // Lines to magnetic north, 150 m apart.
  map.getSource('s-north').setData({type:'FeatureCollection',features:Array.from({length:41},(_,i)=>{const x=(i-20)*150,k=Math.tan(-4.8*Math.PI/180);return{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:[LL([x-3000*k,-3000]),LL([x+3000*k,3000])]}}})});
  mapEl.classList.toggle('sporting',replay);mapEl.classList.toggle('oplay',!replay);
  stops.forEach(s=>{for(const[c,text,offset]of[['ctf','',[0,0]],['ctl',s.n,[26,-18]]]){const e=document.createElement('div');e.className=c;e.textContent=text;ctls.push(new maplibregl.Marker({element:e,offset}).setLngLat([s.lng,s.lat]).addTo(map))}})}
map.on('zoom',drawCourse);
const afterState=m=>{if(!hidden)return;if(!m.city)for(const id of [...hidden])if(id.startsWith('city-'))hidden.delete(id);hide()};
// ---- the world around the runs, from the tiles the map has already loaded ----
let world=null,tries=0;
const origin=p=>{O={lat:p.lat,lng:p.lng};KX=111320*Math.cos(O.lat*Math.PI/180)};
const inRing=(p,q)=>{let r=false;for(let i=0,j=q.length-1;i<q.length;j=i++){const a=q[i],b=q[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])r=!r}return r};
const boxed=q=>{const xs=q.map(p=>p[0]),ys=q.map(p=>p[1]);return{q,x0:Math.min(...xs),x1:Math.max(...xs),y0:Math.min(...ys),y1:Math.max(...ys)}};
const within=(l,p,r)=>l.some(b=>p[0]>b.x0-r&&p[0]<b.x1+r&&p[1]>b.y0-r&&p[1]<b.y1+r&&(inRing(p,b.q)||(r>0&&b.q.some((a,i)=>i&&segD(p,b.q[i-1],a)<r))));
const segD=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],k=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p[0]-a[0]-dx*k,p[1]-a[1]-dy*k)};
const cross=(a,b,c,d)=>{const o=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);return o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0};
const sees=(a,b)=>{if(!world)return true;const x0=Math.min(a[0],b[0]),x1=Math.max(a[0],b[0]),y0=Math.min(a[1],b[1]),y1=Math.max(a[1],b[1]);return !world.houses.some(h=>h.x1>x0&&h.x0<x1&&h.y1>y0&&h.y0<y1&&h.q.some((p,i)=>i&&cross(a,b,h.q[i-1],p)))};
function build(){if(!runs.length||world)return;if(tries++<24&&(map.isMoving()||!map.areTilesLoaded())){setTimeout(build,300);return}
  const rings=f=>f.geometry.type==='Polygon'?[f.geometry.coordinates[0]]:f.geometry.type==='MultiPolygon'?f.geometry.coordinates.map(p=>p[0]):[];
  const get=(l,filter)=>map.querySourceFeatures('base',{sourceLayer:l,...(filter?{filter}:{})}),polys=(l,f)=>get(l,f).flatMap(rings).map(r=>boxed(r.map(c=>XY(c[1],c[0]))));
  const route=[];runs.forEach(r=>r.points.forEach(p=>route.push(XY(p[1],p[2]))));
  const area=boxed(route),near=b=>b.x1>area.x0-140&&b.x0<area.x1+140&&b.y1>area.y0-140&&b.y0<area.y1+140;
  world={houses:polys('buildings').filter(near),lines:[]};
  for(const f of get('roads',kinds([...ROAD,'path'])))for(const l of f.geometry.type==='LineString'?[f.geometry.coordinates]:f.geometry.type==='MultiLineString'?f.geometry.coordinates:[]){const b=boxed(l.map(c=>XY(c[1],c[0])));if(near(b))world.lines.push({...b,kind:f.properties.kind,zh:f.properties['name:zh-Hant']||f.properties.name||'',en:f.properties['name:en']||''})}
  const green=polys('landuse',kinds(GREEN)).filter(near),water=polys('water').filter(near),trees=[],done=new Set();
  const R=(i,j,k)=>{const s=Math.sin(i*127.1+j*311.7+k*74.7)*43758.5453;return s-Math.floor(s)};
  // Trees stand on the grass, clear of paths, water and buildings, and only where a runner could see them.
  for(const p of route){const ci=Math.round(p[0]/9),cj=Math.round(p[1]/9);for(let i=ci-6;i<=ci+6;i++)for(let j=cj-6;j<=cj+6;j++){const k=i+','+j;if(done.has(k)||trees.length>1500)continue;done.add(k);
    const t=[(i+R(i,j,1)*.8)*9,(j+R(i,j,2)*.8)*9];if(R(i,j,3)<.3||!within(green,t,0)||within(water,t,1)||within(world.houses,t,2))continue;
    if(world.lines.some(l=>t[0]>l.x0-6&&t[0]<l.x1+6&&t[1]>l.y0-6&&t[1]<l.y1+6&&l.q.some((a,n)=>n&&segD(t,l.q[n-1],a)<(l.kind==='path'?3.1:6))))continue;
    if(route.some((a,n)=>n&&hyp(a,route[n-1])<60&&segD(t,route[n-1],a)<2.7))continue;trees.push([t,R(i,j,4)])}}
  const f=[],oct=(c,r,b,h,col)=>f.push({type:'Feature',properties:{b,h,c:col},geometry:{type:'Polygon',coordinates:[Array.from({length:9},(_,i)=>LL([c[0]+r*Math.cos(i*Math.PI/4+.4),c[1]+r*Math.sin(i*Math.PI/4+.4)]))]}});
  for(const[t,k]of trees){const s=.85+k*.6,g=[['#7FA867','#8FB874','#A3C886'],['#6F9C62','#80AD6E','#95BE80'],['#8DB06A','#9DC079','#B0D08C']][k*3|0];oct(t,.17*s,0,2.7*s,'#8A6A4C');oct(t,1.5*s,2.3*s,3.2*s,g[0]);oct(t,2.1*s,3.2*s,4.8*s,g[1]);oct(t,1.5*s,4.8*s,5.9*s,g[2]);oct(t,.75*s,5.9*s,6.5*s,g[2])}
  world.trees={type:'FeatureCollection',features:[...f,...signs(route)]};const src=sv&&sv.getSource('trees');if(src)src.setData(world.trees);placeFlags();wake()}
// ---- the street ----
let box=null,over=null,sv=null,things=[],pals=[],head=0,snap=true,hitAt=-1,seenAt=0,roadAt=0;
// Walls are drawn here, not downloaded: small tiles, window grilles and air conditioners as on an ordinary street, glass
// for the towers, and shops along the pavement. The pattern starts at the ground and 44 px are 3 m, the ground floor;
// above it a floor is 64 px.
const drawn=(name,w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),box=(k,x,y,a,b)=>{g.fillStyle=k;g.fillRect(x,y,a,b)};draw(box);sv.addImage(name,g.getImageData(0,0,w,h),{pixelRatio:2})};
function facade(name,wall,trim,line){drawn(name,128,128,box=>{box(wall,0,0,128,128);
  for(let y=0;y<128;y+=8)box(line,0,y,128,1);for(let x=0;x<128;x+=16)box(line,x,0,1,128);
  for(const y of[20,84]){box(trim,0,y-6,128,6);box('rgba(22,38,63,.16)',0,y-1,128,1)}
  [[8,30,0],[40,30,1],[76,30,2],[104,30,0],[8,94,2],[40,94,0],[76,94,1],[104,94,3],[8,-34,2],[40,-34,0],[76,-34,1],[104,-34,3]].forEach(([x,y,kind])=>{const w=x===104?16:22;box(trim,x-2,y-2,w+4,38);box('#5F7486',x,y,w,34);box('#8FA6B6',x,y,w/2-1,34);box('rgba(20,30,45,.35)',x,y,w,5);
    if(kind===1){for(let k=0;k<w;k+=4)box('#D9DDDC',x+k,y+8,1,28);for(const k of[8,17,26,35])box('#D9DDDC',x-1,y+k,w+2,1)}
    if(kind===2){box('#F1F1EC',x+2,y+36,16,11);box('#A9AFB0',x+4,y+38,8,7);box('rgba(22,38,63,.25)',x+2,y+47,16,2)}
    if(kind===3)box('#E8D9B0',x,y+5,w/2-1,29)})})}
const tower=(name,a,b)=>drawn(name,64,64,box=>{box(a,0,0,64,64);for(let x=0;x<64;x+=16){box(b,x,0,8,50);box('#DDE6EC',x,0,1,64)}box('#7C95A8',0,50,64,14);box('#DDE6EC',0,50,64,1);box('#DDE6EC',0,63,64,1)});
const shops=(name,sign,glow)=>drawn(name,256,64,box=>{box('#5B5650',0,0,256,64);for(const[x,k]of[[0,0],[64,1],[128,2],[192,1]]){box(sign[k],x+3,21,58,10);box(k===1?'rgba(22,38,63,.5)':'rgba(255,255,255,.85)',x+12,24,k?26:38,4);
  if(k===2){box('#A7ABA9',x+5,32,54,32);for(let y=33;y<64;y+=3)box('#8E9391',x+5,y,54,1)}else{box('#39434D',x+5,32,54,32);box(glow,x+7,34,k?26:50,22);box('rgba(22,38,63,.18)',x+7,46,k?26:50,2);if(k)box('#6E7F8B',x+36,34,20,30)}
  box('#D8D0C2',x-3,20,6,44);box('#D8D0C2',253,20,3,44);box('rgba(22,38,63,.22)',x+3,20,1,44)}});
// Signs hang out over the pavement from the houses along the route, blank like the shops they stand for.
const SIGN=['#C6402F','#E7B53C','#2F7D5B','#F3EFE4','#2F5D8A','#D9743A'];
function signs(route){const f=[],rnd=(a,b)=>{const v=Math.sin(a*12.9898+b*78.233)*43758.5453;return v-Math.floor(v)};
  for(const h of world.houses){if(!route.some(q=>q[0]>h.x0-40&&q[0]<h.x1+40&&q[1]>h.y0-40&&q[1]<h.y1+40))continue;const turn=h.q.reduce((n,p,i)=>i?n+h.q[i-1][0]*p[1]-p[0]*h.q[i-1][1]:0,0)>0?1:-1;
    for(let i=1;i<h.q.length&&f.length<1600;i++){const a=h.q[i-1],b=h.q[i],d=hyp(a,b);if(d<4)continue;const u=[(b[0]-a[0])/d,(b[1]-a[1])/d],out=[u[1]*turn,-u[0]*turn];
      for(let k=2;k<d-1;k+=6.5){const p=[a[0]+u[0]*k,a[1]+u[1]*k],v=rnd(p[0]|0,p[1]|0);if(v<.4||!route.some((q,n)=>n&&Math.abs(q[0]-p[0])<40&&segD(p,route[n-1],q)<16))continue;const w=.7+v*.5,x=[p[0]+out[0]*.15,p[1]+out[1]*.15];
        if(within(world.houses,[x[0]+out[0]*(w+.6),x[1]+out[1]*(w+.6)],0))continue;const e=[x[0]+out[0]*w,x[1]+out[1]*w],t=.09,low=3.3+(v*10%1)*.8,ring=[[x,-t],[e,-t],[e,t],[x,t],[x,-t]].map(([z,o])=>LL([z[0]+u[0]*o,z[1]+u[1]*o]));
        f.push({type:'Feature',properties:{b:low,h:low+1.6+v*2,c:SIGN[v*97%6|0]},geometry:{type:'Polygon',coordinates:[ring]}})}}}return f}
function openStreet(){if(sv||!map.getSource('base'))return;document.body.classList.add('split');map.resize();
  box=document.getElementById('street');box.innerHTML='<div class="sv"></div><div class="on"></div><div class="sv-tag"></div><div class="sv-road"></div>';over=box.querySelector('.on');
  const m=(k,z)=>k/(40075016.686*Math.cos(O.lat*Math.PI/180)/512/Math.pow(2,z)),wide=v=>['interpolate',['exponential',2],['zoom'],12,typeof v==='number'?m(v,12):v(12),24,typeof v==='number'?m(v,24):v(24)];
  const lane=z=>['match',['get','kind'],'highway',m(17,z),'major_road',m(13,z),m(6.5,z)],round={'line-cap':'round','line-join':'round'},floors=['*',3.4,['+',4,['%',['to-number',['id'],1],5]]],H=['coalesce',['get','height'],floors];
  const base=(id,type,src,filter,paint,layout)=>({id,type,source:'base','source-layer':src,...(filter?{filter}:{}),paint,layout:layout||{}}),
  WALL=[['#D9CDBB','#EFE8DC','#CBBEAA'],['#C4C6C6','#DEDFDD','#B3B6B7'],['#B98F7C','#D9C4B4','#A77D6B'],['#E4DFD3','#F4F0E8','#D3CDBF'],['#B9BEBA','#D9DBD6','#A9AFAB'],['#CDB79C','#E9DCC8','#BCA588'],['#D3D8DA','#EEF0EF','#C2C8CB']];
  const pick=l=>['match',['%',['to-number',['id'],0],l.length],...l.flatMap((x,i)=>[i,x]),l[0]];
  try{sv=new maplibregl.Map({container:box.querySelector('.sv'),interactive:false,attributionControl:false,center:[O.lng,O.lat],zoom:19,maxZoom:24,maxPitch:85,pitch:85,fadeDuration:0,style:{version:8,
    sky:{'sky-color':'#8DB9DF','horizon-color':'#E8F1F8','fog-color':'#E8F1F8','sky-horizon-blend':.7,'horizon-fog-blend':.6,'fog-ground-blend':.7},
    sources:{base:map.getStyle().sources.base,trees:{type:'geojson',data:world&&world.trees||NONE,maxzoom:16}},
    layers:[{id:'bg',type:'background',paint:{'background-color':'#DDD6C9'}},base('green','fill','landuse',kinds(GREEN),{'fill-color':'#B7D29B'}),base('water','fill','water',null,{'fill-color':'#9CC6E2'}),
      base('kerb','line','roads',kinds(ROAD),{'line-color':'#EFEAE0','line-width':wide(z=>['+',m(3,z),lane(z)])},round),base('path','line','roads',kinds(['path']),{'line-color':'#E3D3B4','line-width':wide(3.2)},round),
      base('road','line','roads',kinds(ROAD),{'line-color':'#939AA4','line-width':wide(lane)},round),base('dash','line','roads',kinds(['highway','major_road']),{'line-color':'#F6F1E6','line-width':wide(.2),'line-dasharray':[14,18]}),
      {id:'trees',type:'fill-extrusion',source:'trees',paint:{'fill-extrusion-color':['get','c'],'fill-extrusion-base':['get','b'],'fill-extrusion-height':['get','h']}}]}})}catch(e){sv=null;closeStreet();return}
  sv.setVerticalFieldOfView(FOV);
  sv.on('load',()=>{if(!sv)return;WALL.forEach((c,i)=>facade('wall'+i,...c));tower('glass0','#9FB9CB','#87A5BB');tower('glass1','#A9BFC6','#93AEB7');
    shops('shop0',['#C6402F','#F3EFE4','#2F7D5B'],'#F6E3B4');shops('shop1',['#E7B53C','#2F5D8A','#F3EFE4'],'#E6EDF0');shops('shop2',['#F3EFE4','#D9743A','#7A4B3A'],'#F9EBCB');
    sv.addLayer(base('house','fill-extrusion','buildings',null,{'fill-extrusion-pattern':['case',['>=',H,70],pick(['glass0','glass1']),pick(WALL.map((_,i)=>'wall'+i))],'fill-extrusion-base':['max',3,['coalesce',['get','min_height'],0]],'fill-extrusion-height':['max',3,H],'fill-extrusion-vertical-gradient':false}),'trees');
    sv.addLayer(base('shop','fill-extrusion','buildings',['!',['has','min_height']],{'fill-extrusion-pattern':pick(['shop0','shop1','shop2']),'fill-extrusion-height':['min',3,H],'fill-extrusion-vertical-gradient':false}),'trees')});
  window.__tcstreet=sv}
function closeStreet(){document.body.classList.remove('split');if(sv){sv.remove();sv=null}if(box)box.innerHTML='';things=[];pals=[];world=null;tries=0;map.resize()}
const FLAG=n=>'<svg width="74" height="118" viewBox="0 0 74 118" style="display:block"><path d="M37 58v60" stroke="#5F6F84" stroke-width="5"/><path d="M6 6h62v56H6z" fill="#fff"/><path d="M6 62V6h62z" fill="#F07A1E"/><path d="M6 6h62v56H6z" fill="none" stroke="#7A3A08" stroke-width="2.4"/><rect x="20" y="67" width="34" height="26" rx="4" fill="#fff" stroke="#16263F" stroke-width="2.4"/><text x="37" y="87" text-anchor="middle" font-size="20" font-weight="800" fill="#16263F">'+n+'</text></svg>';
const QPIN=s=>'<img alt="" src="'+s.frame+'" style="position:absolute;left:-22px;top:0;width:118px;height:118px;max-width:none"><div style="position:absolute;left:9px;top:18.7px;width:55px;height:55px;border-radius:50%;background:#FBF4E6 url('+s.photo+') center/cover no-repeat"></div><b style="position:absolute;right:-8px;top:2px;min-width:26px;height:26px;border-radius:13px;background:#fff;border:2px solid #C9A15A;color:#16263F;font:800 16px/22px sans-serif;text-align:center">'+s.n+'</b>';
// A flag stands beside the path, on the right as the first runner arrives, unless there is a wall.
function placeFlags(){if(!sv||!runs.length)return;things.forEach(t=>t.el.remove());things=stops.map((s,i)=>{const p=XY(s.lat,s.lng),r=runs.find(x=>x.hits.some(h=>h[0]===i));let a=0;
    if(r){const t=r.hits.find(h=>h[0]===i)[1],z=[4,8,12,20].map(d=>runPoint(r.points,Math.max(0,t-d))).map(q=>XY(q.lat,q.lng)).find(q=>hyp(q,p)>3);if(z)a=Math.atan2(p[0]-z[0],p[1]-z[1])}
    const at=[1,2.1,-1,3.1,0].map(k=>[p[0]+2.3*Math.sin(a+k*Math.PI/2),p[1]+2.3*Math.cos(a+k*Math.PI/2)]).find(q=>!world||!within(world.houses,q,.5))||p,el=document.createElement('div');el.className=s.frame?'thing qp':'thing';el.innerHTML=s.frame&&s.photo?QPIN(s):FLAG(s.n);over.appendChild(el);return{el,at,w:74,m:1.9/118,far:95,n:i}})}
function placePals(){pals.forEach(t=>t.el.remove());pals=sv?runs.map(r=>{const el=document.createElement('div');el.className='thing pal';el.style.setProperty('--c',r.color);el.innerHTML='<i style="background-image:url('+(r.walk||r.figure)+')"></i><b></b>';el.querySelector('b').textContent=r.name;over.appendChild(el);return{el,at:[0,0],w:150,m:2.35/150,drop:.12,far:80,run:r}}):[]}
function view(dt,now){const me=runs.find(r=>r.id===who)||runs[0];if(!sv||!me)return;const spot=q=>{const p=runPoint(me.points,q);return XY(p.lat,p.lng)},p=spot(time);
  // Look where the runner is about to go, and at the flag when they reach it.
  let to=head;for(const d of[3,6,11]){const q=spot(time+d);if(hyp(p,q)>4){to=Math.atan2(q[0]-p[0],q[1]-p[1])*180/Math.PI;break}}
  const hit=me.hits.find(h=>time>h[1]-3.5&&time<h[1]+3),flag=hit&&things.find(t=>t.n===hit[0]);if(flag&&hyp(flag.at,p)>1)to=Math.atan2(flag.at[0]-p[0],flag.at[1]-p[1])*180/Math.PI;
  if(snap||still){head=to;snap=false}else head+=(((to-head+540)%360)-180)*Math.min(1,dt*3.4);
  const a=head*Math.PI/180,f=[Math.sin(a),Math.cos(a)],w=box.clientWidth,h=box.clientHeight,tilt=5*Math.PI/180,eye=[p[0]-f[0]*.6,p[1]-f[1]*.6];if(!w||!h)return;
  try{sv.jumpTo(sv.calculateCameraOptionsFromTo(new maplibregl.LngLat(...LL(eye)),EYE,new maplibregl.LngLat(...LL([eye[0]+f[0]*27,eye[1]+f[1]*27])),EYE-27*Math.tan(tilt)))}catch(e){}
  const fpx=h/2/Math.tan(FOV*Math.PI/360),check=now-seenAt>140;if(check)seenAt=now;
  pals.forEach(t=>{const q=runPoint(t.run.points,time),z=XY(q.lat,q.lng);t.el.classList.toggle('rest',!playing||!q.go);const side=(z[0]-t.at[0])*f[1]-(z[1]-t.at[1])*f[0];if(Math.abs(side)>.05)t.el.classList.toggle('left',side<0);t.at=z});
  for(const t of[...things,...pals]){const dx=t.at[0]-eye[0],dy=t.at[1]-eye[1],z=dx*f[0]+dy*f[1],x=dx*f[1]-dy*f[0],d=Math.hypot(dx,dy);if(check)t.see=d<t.far&&z>1&&sees(eye,t.at);
    const on=t.see&&z>1.4&&Math.abs(x/z)<2&&!(t.run&&(t.run===me||d<2.5)),el=t.el;if(on){const zc=z*Math.cos(tilt)+EYE*Math.sin(tilt),yc=EYE*Math.cos(tilt)-z*Math.sin(tilt),s=Math.max(.16,Math.min(2.6,t.m*fpx/zc)),sx=w/2+x/zc*fpx,sy=h/2+yc/zc*fpx;
      el.style.transform='translate('+(sx-t.w/2).toFixed(1)+'px,'+(sy-(t.run?150:118)+(t.drop||0)*150*s).toFixed(1)+'px) scale('+s.toFixed(3)+')';el.style.zIndex=300-Math.round(d)}
    const v=on?'block':'none';if(el.style.display!==v)el.style.display=v}
  if(world&&now-roadAt>400){roadAt=now;let best=null;for(const l of world.lines)if(l.zh&&p[0]>l.x0-14&&p[0]<l.x1+14&&p[1]>l.y0-14&&p[1]<l.y1+14)for(let i=1;i<l.q.length;i++){const d=segD(p,l.q[i-1],l.q[i]);if(d<14&&(!best||d<best.d))best={d,l}}
    const e=box.querySelector('.sv-road'),k=best?best.l.zh+'|'+best.l.en:'';if(e.dataset.k!==k){e.dataset.k=k;e.textContent=best?best.l.zh:'';if(best&&best.l.en&&best.l.en!==best.l.zh){const s=document.createElement('small');s.textContent=best.l.en;e.appendChild(s)}}}
  const n=me.hits.filter(h=>h[1]<=time).length;
  // The controls this runner has found are filled in.
  if(course&&map.getSource('s-course')){const key=me.id+n;if(course.key!==key){course.key=key;course.stops=stops.map((s,i)=>({...s,done:me.hits.some(h=>h[0]===i&&h[1]<=time)}));drawCourse()}}
if(playing&&n>hitAt&&n&&time-me.hits[n-1][1]<2.5){const e=document.createElement('div');e.className='sv-hit';box.appendChild(e);setTimeout(()=>e.remove(),700)}hitAt=n}
// ---- the clock: the screen says when and how fast, and the page draws every frame in between ----
let who=null,stops=[],time=0,rate=0,playing=false,last=0,raf=0;
function frame(now){raf=0;if(!runs.length)return;
  // The browser can take the map's drawing away for a moment and give it back; wait for it.
  if(!map.style){last=now;raf=requestAnimationFrame(frame);return}const dt=Math.min(.1,(now-last)/1000);last=now;if(playing)time+=dt*rate;drawRuns(time,playing,!playing);view(dt,now);if(playing)raf=requestAnimationFrame(frame)}
const wake=()=>{if(!playing)seenAt=0;if(!raf&&runs.length){last=performance.now();raf=requestAnimationFrame(frame)}};
// ---- the map's camera: a replay owns it, so nothing else on the screen can carry the map away from the course ----
let fitTo=null,refit=null;
const clear=()=>{const w=mapEl.clientWidth,h=mapEl.clientHeight,side=Math.min(34,w*.08),low=Math.min(fitTo.bottom,h*.7);return{top:Math.min(fitTo.top,(h-low)*.4),bottom:low,left:side,right:side}};
function whole(ms){if(!fitTo||!runs.length||!mapEl.clientWidth)return;follow=false;const b=new maplibregl.LngLatBounds();for(const p of fitTo.points)b.extend([p.lng,p.lat]);
  map.stop();map.setPadding(clear());map.fitBounds(b,{padding:0,maxZoom:pickupZoom(fitTo.points[0].lat,100)-1,pitch:0,bearing:0,duration:still?0:ms})}
function away(){if(!refit)return;let off=false;if(fitTo&&runs.length&&!map.isMoving()){const w=mapEl.clientWidth,h=mapEl.clientHeight-clear().bottom,ps=stops.map(s=>map.project([s.lng,s.lat])),xs=ps.map(p=>p.x),ys=ps.map(p=>p.y);
    off=ps.some(p=>p.x<0||p.y<0||p.x>w||p.y>h)||(ps.length>1&&Math.max((Math.max(...xs)-Math.min(...xs))/w,(Math.max(...ys)-Math.min(...ys))/h)<.25)}
  refit.classList.toggle('on',off)}
function fit(m){const first=!fitTo;fitTo=m;if(!refit){refit=document.createElement('button');refit.id='refit';refit.type='button';refit.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM12 2v3m0 14v3M2 12h3m14 0h3"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>';refit.addEventListener('click',e=>{e.stopPropagation();whole(500)});mapEl.appendChild(refit)}
  refit.setAttribute('aria-label',m.label);refit.style.bottom=(m.bottom+4)+'px';whole(first?700:0)}
map.on('moveend',away);
map.on('resize',()=>{wake();whole(0)});
function watch(id){who=id;snap=true;hitAt=1e9;const me=runs.find(r=>r.id===id)||runs[0];runs.forEach(r=>r.mark.getElement().classList.toggle('sel',r===me));if(box&&me){const t=box.querySelector('.sv-tag');if(t){t.style.setProperty('--c',me.color);t.textContent=me.view||me.name}}wake()}
function start(m){setRuns(m.runs);if(!m.runs.length){fitTo=null;away();playing=false;time=0;stops=[];sport(null);closeStreet();return}
  stops=m.stops||[];const p=m.runs[0].points[0];if(!sv){origin({lat:p[1],lng:p[2]});world=null;tries=0;openStreet()}
  sport(m.sport?stops:null,{lat:p[1],lng:p[2]},m.ordered,true);placeFlags();placePals();watch(m.who);setTimeout(build,500)}
function at(m){const jump=!m.play||Math.abs(m.t-time)>Math.max(1.5,m.rate*.5);if(jump){if(Math.abs(m.t-time)>3){snap=true;hitAt=1e9}time=m.t}rate=m.rate||0;playing=m.play;wake()}
return{start,at,follow:watch,sport,afterState,fit,on:()=>runs.length>0};
})();
`;
