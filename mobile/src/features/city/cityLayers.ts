// Your city on the live map: each of its six capsules colours one part of the streets around the Landmark, and the whole
// city's level decides the rest: grey at first, then colour, trees, windows and night. It is the map Today's Hunt is
// played on, so the hunt's coins change the very streets you hunted in. mapHtml adds this script.

/** What the screen sends inside the map's state. Without it the map looks as it always does. */
export type CityPaint = {
  /** The Landmark at its middle. */ lat: number; lng: number;
  /** How often each capsule has been levelled up, in order: 0 to 5. */ levels: number[];
  people: { figure: string | null; walk: string | null }[];
  /** People walk about; while a hunt is being played only the colours stay. */ show: boolean;
};

export const CITY_CSS = `
.folk{width:46px;height:46px;pointer-events:none;filter:drop-shadow(0 2px 2px rgba(22,38,63,.3))}
.folk b{position:absolute;inset:0}.folk b.left{transform:scaleX(-1)}
.folk i{position:absolute;inset:0;background:center/contain no-repeat}.folk.go i.stand{opacity:0}
.folk i.gait{opacity:0;background-size:400% 100%;background-position:0 0}.folk.go i.gait{opacity:1;animation:folkgait .5s steps(4) infinite}@keyframes folkgait{to{background-position:133.333% 0}}
#wash{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1}
@media (prefers-reduced-motion:reduce){.folk i.gait{animation:none!important}}
`;

/** Runs inside mapHtml, which owns `map` and `still`. `BUILDING_H` is the live map's own building height. */
export const cityJs = (height: string) => `const CITY=(()=>{
const H=${height};let HOME=[0,0],KX=1,SPOTS=[],want=false;
let state=null,shown=-1,levels=[],LIGHT=null,near=new Map(),walkers=[],net=null,own=null,ticking=false,key='';
// Close above the Landmark, clear of the card at the bottom. Asked before the city has loaded, it waits for it.
const view=ms=>{if(runs.length)return;if(!state){want=true;return}map.easeTo({center:HOME,zoom:15.2,pitch:55,bearing:-14,padding:{top:80,bottom:300,left:0,right:0},duration:still?0:ms,essential:true})};
const pastel=cs=>['match',['%',['to-number',['id'],0],cs.length],...cs.flatMap((c,i)=>[i,c]),cs[0]];
const SOFT=['#F3E3D6','#DFE8F1','#F1DEDA','#E0EAD8','#F5EBD0','#E6DFF0'],RICH=['#F1D2BB','#C8D9EB','#ECC8C1','#CDE0BF','#F3DEAC','#D7CBE7'],VIVID=['#EBA97C','#8DB3DD','#E39A8E','#A5CF8A','#EFC45C','#B49FDD'];
const WALL=['#F4D9C2','#CFDDEB','#EFCFC8','#D3E3C5','#F5E2B4','#DCD1EA'],ROOF=['#D49E80','#9DB4CB','#C4958D','#A3BC97','#D4B67E','#B1A3C8'];
const NWALL=['#5B4A63','#40557A','#64495A','#46605E','#6A5A55','#54507A'],NROOF=['#433A54','#31456A','#4E3B50','#38504F','#534A4C','#434069'];
// A building takes the level of the capsule whose part of the city it stands in.
const S=['coalesce',['feature-state','s'],0],BUILDING=['match',S,1,pastel(SOFT),2,pastel(RICH),3,pastel(VIVID),4,pastel(VIVID),5,pastel(VIVID),'#EFEDE8'];
const day={bg:'#9FC4E3',earth:'#F5EEDD',parks:'#C6DCAA',water:'#9FC4E3',wl:'#7FA9CF',case:'#CCD6E2',road:'#FFFFFF',major:'#F3DCA6',label:'#2F5D8A',halo:'#FBF7EE',sky:['#BFD9EE','#F8E8CF']};
const LOOK=[
 {bg:'#E8E5DD',earth:'#F7F4ED',parks:'#F0EEE7',water:'#ECE9E2',wl:'#80858B',case:'#A9ACAF',road:'#FDFCF8',major:'#FDFCF8',label:'#6E737A',halo:'#F7F4ED',sky:['#F1EEE6','#F7F4ED'],lines:true},
 {bg:'#BCD3E6',earth:'#F3EFE6',parks:'#DCE6CF',water:'#BCD3E6',wl:'#9DBBD6',case:'#D5DDE7',road:'#FFFFFF',major:'#F1E2BF',label:'#2F5D8A',halo:'#F6F8FB',sky:['#E4EDF6','#F3EFE6']},
 day,{...day,trees:true},{...day,trees:true,windows:true},
 {bg:'#1F3154',earth:'#39466B',parks:'#3B5C5A',water:'#1F3154',wl:'#5C7AB0',case:'#2A3558',road:'#8E86A0',major:'#E9BE72',label:'#F6E3A8',halo:'#1F3154',sky:['#1B2A4E','#D98E73'],trees:true,windows:true,night:true}];
const looks=n=>{const L=LOOK[n],o=[],P=(i,k,v)=>o.push([i,'paint',k,v]),V=(i,on)=>o.push([i,'layout','visibility',on?'visible':'none']);
 P('bg','background-color',L.bg);P('earth','fill-color',L.earth);P('parks','fill-color',L.parks);P('water','fill-color',L.water);P('waterline','line-color',L.wl);P('road-case','line-color',L.case);
 P('roads','line-color',['match',['get','kind'],['highway','major_road'],L.major,L.road]);P('places','text-color',L.label);P('places','text-halo-color',L.halo);
 P('city-windows','fill-extrusion-pattern',pastel(WALL.map((_,i)=>(L.night?'nwin':'win')+i)));P('city-roofs','fill-extrusion-color',pastel(L.night?NROOF:ROOF));
 V('city-footprint',!!L.lines);P('buildings','fill-extrusion-color',BUILDING);P('buildings','fill-extrusion-opacity',.82);V('streets',false);V('buildings',!L.windows);V('city-windows',!!L.windows);V('city-roofs',!!L.windows);V('city-trees',!!L.trees);return o};
const skyOf=n=>({'sky-color':LOOK[n].sky[0],'horizon-color':LOOK[n].sky[1],'sky-horizon-blend':.6,'horizon-fog-blend':.4,'fog-color':LOOK[n].sky[1]});

// ---- metres around the Landmark ----
const KY=110540,XY=p=>[(p[0]-HOME[0])*KX,(p[1]-HOME[1])*KY],LL=(x,y)=>[HOME[0]+x/KX,HOME[1]+y/KY],off=c=>Math.hypot(...XY([c.lng,c.lat]));
function home(c){HOME=[c.lng,c.lat];KX=111320*Math.cos(c.lat*Math.PI/180);near=new Map();net=null;map.getSource('city-trees')?.setData({type:'FeatureCollection',features:[]});
  SPOTS=[0,1,2,3,4,5].map(i=>{const b=14*Math.PI/180,u=(i%3-1)*270,v=i<3?330:-270;return LL(u*Math.cos(b)-v*Math.sin(b),u*Math.sin(b)+v*Math.cos(b))})}
// Whatever stands further down the screen is in front, and always over the quest pins' layer.
const depth=(m,ll)=>{m.getElement().style.zIndex=30+Math.max(0,Math.min(60,Math.round(map.project(ll).y/16)))};
function paint(){if(!state||map.getZoom()<14.5)return;for(const f of map.querySourceFeatures('base',{sourceLayer:'buildings'})){if(f.id==null)continue;let n=near.get(f.id);
  if(!n){const g=f.geometry,c=g.type==='Polygon'?g.coordinates[0][0]:g.type==='MultiPolygon'?g.coordinates[0][0][0]:null;if(!c)continue;const p=XY(c);n=[0,1e9];SPOTS.forEach((s,i)=>{const q=XY(s),d=Math.hypot(q[0]-p[0],q[1]-p[1]);if(d<n[1])n=[i,d]});near.set(f.id,n)}
  const l=levels[n[0]]||0;if(!n[2]&&n[3]!==l){n[3]=l;map.setFeatureState({source:'base',sourceLayer:'buildings',id:f.id},{s:l})}}}
// The colour spreads outwards through the part that rose.
function wave(i){near.forEach((n,id)=>{if(n[0]!==i)return;n[2]=1;setTimeout(()=>{n[2]=0;n[3]=levels[i];map.setFeatureState({source:'base',sourceLayer:'buildings',id},{s:levels[i]})},still?0:Math.min(2600,n[1]*8))})}
function reveal(n){if(n===shown)return;if(still){setLook(n);return}view(0);
  map.once('render',()=>{const im=document.createElement('img');im.id='wash';im.src=map.getCanvas().toDataURL('image/jpeg',.85);im.onload=()=>{document.getElementById('map').querySelector('.maplibregl-canvas-container').appendChild(im);setLook(n);
    const R=Math.hypot(innerWidth,innerHeight)*.62,t0=performance.now()+700;(function grow(){const t=Math.max(0,Math.min(1,(performance.now()-t0)/1700)),r=t*t*(3-2*t)*R,m='radial-gradient(circle at 50% 38%,transparent '+r+'px,#000 '+(r+90)+'px)';im.style.webkitMaskImage=m;im.style.maskImage=m;if(t<1)requestAnimationFrame(grow);else im.remove()})();
    map.easeTo({bearing:6,duration:2400});map.once('moveend',()=>view(2200))}});map.triggerRepaint()}
function patterns(){const add=(name,draw)=>{const c=document.createElement('canvas');c.width=32;c.height=24;const g=c.getContext('2d');g.scale(2,2);draw(g);if(!map.hasImage(name))map.addImage(name,g.getImageData(0,0,32,24),{pixelRatio:2})};
  const tile=(wall,lit,on,off)=>g=>{g.fillStyle=wall;g.fillRect(0,0,16,12);[2.5,9.5].forEach((x,i)=>{g.fillStyle=lit[i]?on:off;g.fillRect(x,3,4,5.4);g.fillStyle='rgba(22,38,63,.28)';g.fillRect(x+1.8,3,.4,5.4)})};
  WALL.forEach((w,i)=>add('win'+i,tile(w,[i%3===0,i%2===1],'#F6E3A8','#AEBFD2')));NWALL.forEach((w,i)=>add('nwin'+i,tile(w,[i%3!==1,i%2===0],'#FFD978','#2B3657')))}
function streets(){if(net||map.getZoom()<14.9||off(map.getCenter())>350)return;const seen=new Set(),lines=[],ends=new Map();
  for(const f of map.querySourceFeatures('base',{sourceLayer:'roads'})){const kind=f.properties.kind;if(!['major_road','minor_road','path'].includes(kind))continue;const g=f.geometry;
    for(const c of g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[]){const p=c.map(XY);if(p.length<2||!p.some(([x,y])=>Math.hypot(x,y)<420))continue;const k=p.map(q=>q.map(Math.round).join()).join(';');if(seen.has(k))continue;seen.add(k);lines.push({kind,p})}}
  if(!lines.length)return;const at=p=>Math.round(p[0]/3)+','+Math.round(p[1]/3);
  lines.forEach((l,i)=>[0,1].forEach(e=>{const k=at(e?l.p[l.p.length-1]:l.p[0]);if(!ends.has(k))ends.set(k,[]);ends.get(k).push([i,e])}));net={lines,ends,at};
  const feats=[],ring=(x,y,r,b,h,c)=>feats.push({type:'Feature',properties:{b,h,c},geometry:{type:'Polygon',coordinates:[[0,1,2,3,4,5,6].map(a=>LL(x+r*Math.cos(a*Math.PI/3),y+r*Math.sin(a*Math.PI/3)))]}}),GREEN=['#7FA968','#93B97A','#6E9E5C'];let n=0;
  for(const l of lines){if(l.kind==='path')continue;const off=l.kind==='major_road'?11:7;for(let i=1;i<l.p.length;i++){const[a,b]=[l.p[i-1],l.p[i]],L=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let s=12;s<L&&n<420;s+=26){const u=[(b[0]-a[0])/L,(b[1]-a[1])/L],side=n%2?1:-1,x=a[0]+u[0]*s+u[1]*off*side,y=a[1]+u[1]*s-u[0]*off*side;ring(x,y,.7,0,2.4,'#8A6A50');ring(x,y,3.4,2.2,6,GREEN[n%3]);ring(x,y,2.2,6,8.6,GREEN[(n+1)%3]);n++}}}
  map.getSource('city-trees').setData({type:'FeatureCollection',features:feats});people()}
function people(){if(!net||!state)return;while(walkers.length>state.people.length)walkers.pop().m.remove();
  const walkable=net.lines.map((l,i)=>[l,i]).filter(([l])=>l.kind!=='major_road'&&Math.hypot(...l.p[0])<260);if(!walkable.length)return;
  while(walkers.length<state.people.length){const f=state.people[walkers.length],[l,i]=walkable[(walkers.length*37+11)%walkable.length],e=document.createElement('div');e.className='folk';
    const b=document.createElement('b');for(const[c,src]of[['stand',f.figure],['gait',f.walk||f.figure]]){const x=document.createElement('i');x.className=c;if(src)x.style.backgroundImage='url("'+src+'")';b.appendChild(x)}e.appendChild(b);
    const ll=LL(...l.p[0]);walkers.push({m:new maplibregl.Marker({element:e,anchor:'bottom'}).setLngLat(ll).addTo(map),line:i,to:1,dir:1,p:l.p[0].slice()})}
  walkers.forEach(w=>{w.m.getElement().classList.toggle('go',!still);depth(w.m,LL(...w.p))})}
let last=0;function step(now){requestAnimationFrame(step);if(now-last<33)return;const dt=Math.min(.1,(now-last)/1000);last=now;if(still||document.hidden)return;
  for(const w of walkers){let go=dt*9;for(let guard=0;go>0&&guard<6;guard++){const l=net.lines[w.line].p,q=l[w.to];
      if(!q){const end=w.dir>0?l[l.length-1]:l[0],next=(net.ends.get(net.at(end))||[]).filter(([i])=>i!==w.line&&net.lines[i].kind!=='major_road'&&Math.hypot(...end)<300);
        if(next.length){const[i,e]=next[Math.random()*next.length|0];w.line=i;w.dir=e?-1:1;w.to=e?net.lines[i].p.length-2:1}else{w.dir=-w.dir;w.to+=2*w.dir}continue}
      const d=Math.hypot(q[0]-w.p[0],q[1]-w.p[1]);if(d<=go){w.p=q.slice();w.to+=w.dir;go-=d}else{w.p=[w.p[0]+(q[0]-w.p[0])*go/d,w.p[1]+(q[1]-w.p[1])*go/d];const a=map.project(LL(...w.p)),b=map.project(LL(...q));if(Math.abs(b.x-a.x)>1)w.m.getElement().firstChild.classList.toggle('left',b.x<a.x);go=0}}
    const ll=LL(...w.p);w.m.setLngLat(ll);depth(w.m,ll)}}
const EXTRA=['city-footprint','city-windows','city-roofs','city-trees'];
// Our layers go in the first time a city is shown; the live map's own colours are kept, to put back afterwards.
function layers(){if(own)return;LIGHT=map.getLight();patterns();const rest=map.getFilter('buildings'),at='monument-tiles';
  map.addSource('city-trees',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
  const add=l=>map.addLayer({...l,layout:{visibility:'none'}},at),tile=l=>add({...l,source:'base','source-layer':'buildings',minzoom:15,filter:rest});
  tile({id:'city-footprint',type:'line',paint:{'line-color':'#6F757C','line-width':.8}});
  tile({id:'city-windows',type:'fill-extrusion',paint:{'fill-extrusion-height':H,'fill-extrusion-pattern':pastel(WALL.map((_,i)=>'win'+i)),'fill-extrusion-vertical-gradient':false}});
  tile({id:'city-roofs',type:'fill-extrusion',paint:{'fill-extrusion-base':['max',0,['-',H,.3]],'fill-extrusion-height':['+',H,.25],'fill-extrusion-color':pastel(ROOF),'fill-extrusion-vertical-gradient':false}});
  add({id:'city-trees',type:'fill-extrusion',source:'city-trees',paint:{'fill-extrusion-base':['get','b'],'fill-extrusion-height':['get','h'],'fill-extrusion-color':['get','c']}});
  own=looks(0).filter(([id])=>!EXTRA.includes(id)).map(([id,kind,k])=>[id,kind,k,kind==='paint'?map.getPaintProperty(id,k):'visible'])}
const dress=list=>{for(const[id,kind,k,v]of list)if(map.getLayer(id))kind==='paint'?map.setPaintProperty(id,k,v):map.setLayoutProperty(id,k,v)};
function setLook(n){shown=n;dress(looks(n));map.setSky(skyOf(n));map.setLight({intensity:.5})}
function clear(){walkers.forEach(w=>w.m.remove());walkers=[]}
function set(next){
  if(!map.getSource('base')||!map.getLayer('monument-tiles')||!map.getSource('runs'))return;
  const now=JSON.stringify(next||null);if(now===key)return;key=now;
  if(!next){if(!state)return;state=null;levels=[];shown=-1;clear();dress(own);map.setLight(LIGHT);EXTRA.forEach(id=>map.setLayoutProperty(id,'visibility','none'));map.setSky(undefined);return}
  layers();const to=next.levels,first=!state||HOME[0]!==next.lng||HOME[1]!==next.lat;if(first){clear();home(next)}const rose=first?-1:to.findIndex((l,i)=>l>levels[i]);state=next;levels=to;
  if(first){setLook(Math.min(...to));paint();if(want){want=false;view(0)}}else if(rose>=0)wave(rose);
  if(!next.show){clear();return}
  streets();people();if(!ticking){ticking=true;requestAnimationFrame(step)}}
map.on('idle',()=>{if(!state)return;paint();if(state.show){streets()}});
return{set,view,reveal,filter:f=>{for(const id of EXTRA)if(id!=='city-trees'&&map.getLayer(id))map.setFilter(id,f)}};
})();`;
