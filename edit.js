// Edit model: perubahan disimpan per elemen di atas IFC asli, jadi file asli tidak berubah dan semuanya bisa dikembalikan.
import {CAT,catName,discOf,quant,clash} from './model.js';
import {gizmo} from './gizmo.js';
import {inv,spin,gid} from './fed.js';
const PI=Math.PI,AX=['#d92d20','#15803d','#2563eb'],HEX=/^#[0-9a-f]{6}$/i,lim=(v,a,b)=>Math.max(a,Math.min(b,v));
export const num=(v,d=0)=>v!=null&&v!==''&&Number.isFinite(+v)?+v:d;
const CH='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
export const guid=()=>{const r=crypto.getRandomValues(new Uint8Array(22));return CH[r[0]&3]+[...r.slice(1)].map(x=>CH[x&63]).join('')};
// id dokumen tidak boleh memuat tanda dolar, padahal GlobalId IFC bisa memilikinya
export const enc=g=>String(g).replace(/\$/g,'-');

// ================= perhitungan =================
// data bersama bisa berisi apa saja, jadi tiap nilai diperiksa dulu
const norm=r=>{const T=Array.isArray(r.T)?r.T:[],S=Array.isArray(r.S)?r.S:[];return{...r,T:[0,1,2,3].map(i=>lim(num(T[i]),-1e5,1e5)),S:[0,1,2].map(i=>lim(num(S[i],1),.001,1000)),c:CAT[r.c]?r.c:null,col:HEX.test(r.col||'')?r.col:null,n:typeof r.n=='string'?r.n.slice(0,80):null,s:Number.isInteger(r.s)?r.s:null,no:num(r.no)|0,box:r.box&&typeof r.box=='object'?{k:r.box.k=='bulat'?'bulat':'kotak',d:[0,1,2].map(i=>lim(num(r.box.d?.[i],1),.01,500))}:null}};
const org=e=>[(e.b[0]+e.b[3])/2,(e.b[1]+e.b[4])/2,e.b[2]];
// putar sebesar a mengelilingi c, lalu geser sejauh d
export const turnT=(T,a,c,d)=>{const s=Math.sin(a),k=Math.cos(a),x=T[1]-c[0],y=T[2]-c[1],A=T[0]+a;return[+(((A+PI)%(2*PI)+2*PI)%(2*PI)-PI).toFixed(8),k*x-s*y+c[0]+d[0],s*x+k*y+c[1]+d[1],T[3]+d[2]].map((v,i)=>i?+v.toFixed(5):v)};
const put=(T,p)=>{const s=Math.sin(T[0]),k=Math.cos(T[0]);return[k*p[0]-s*p[1]+T[1],s*p[0]+k*p[1]+T[2],p[2]+T[3]]};
function mesh({k,d:[l,w,h]}){const n=k=='bulat'?28:4,P=[],F=[],G=[];
  for(const z of[0,h])for(let i=0;i<n;i++){const a=n==4?0:i/n*2*PI;P.push(...n==4?[[-1,1,1,-1][i]*l/2,[-1,-1,1,1][i]*w/2]:[Math.cos(a)*l/2,Math.sin(a)*w/2],z)}
  for(let i=0;i<n;i++){const j=(i+1)%n;F.push(i,j,n+j,i,n+j,n+i);G.push(i,j,n+i,n+j);if(n==4)G.push(i,n+i);if(i&&j)F.push(0,j,i,n,n+i,n+j)}return{P,F,G}}
const BASE={Walls:'#d9d2c5',Columns:'#b5b0a8','Structural Framing':'#b5b0a8',Floors:'#c9c6c0'};let VER=0;
export function apply(base,L){
  const E=L.filter(r=>r&&r.m==base.id&&r.g).map(norm);if(!E.length)return base;
  const B=new Map(base.els.map(e=>[e.g,e])),R=new Map,A=[];for(const r of E)if(r.box||r.src){if(!r.del&&(r.box||B.has(r.src)))A.push(r)}else if(B.has(r.g))R.set(r.g,r);
  let v=base.pos.length/3,i=base.idx.length,g=base.edg.length,nv=v,ni=i,ng=g;for(const r of A){if(r.box){const q=r.q=mesh(r.box);nv+=q.P.length/3;ni+=q.F.length;ng+=q.G.length}else for(const p of B.get(r.src).p){nv+=p.vc;ni+=p.ic;ng+=p.ec}}
  const M={...base,base,ver:++VER,mats:base.mats.slice(),pos:new Float32Array(nv*3),idx:new Uint32Array(ni),edg:new Uint32Array(ng),els:[],gone:[]},P=M.pos,mc=new Map;delete M.vis;P.set(base.pos);M.idx.set(base.idx);M.edg.set(base.edg);
  const mat=(c,a)=>{const k=c+a;if(!mc.has(k)){mc.set(k,M.mats.length);M.mats.push(['Warna '+c,...[1,3,5].map(q=>parseInt(c.slice(q,q+2),16)),a])}return mc.get(k)},dye=(p,r)=>r.col?{...p,m:mat(r.col,M.mats[p.m][4])}:{...p};
  const xf=(e,r,o)=>{const[a,x,y,z]=r.T,c=Math.cos(a),s=Math.sin(a),S=r.S,b=[1e9,1e9,1e9,-1e9,-1e9,-1e9];for(const p of e.p)for(let k=p.v0*3,q=(p.v0+p.vc)*3;k<q;k+=3){const X=o[0]+(P[k]-o[0])*S[0],Y=o[1]+(P[k+1]-o[1])*S[1];P[k]=c*X-s*Y+x;P[k+1]=s*X+c*Y+y;P[k+2]=o[2]+(P[k+2]-o[2])*S[2]+z;for(let j=0;j<3;j++){const w=P[k+j];if(w<b[j])b[j]=w;if(w>b[j+3])b[j+3]=w}}e.b=b;e.ft=null};
  const dress=(e,r,q)=>{e.ed=r;if(r.c){e.c=r.c;e.d=discOf(r.c)}if(r.n)e.n=r.n;if(r.s!=null&&r.s>=0&&r.s<M.levels.length)e.s=r.s;if(q){const t=quant(M,e);e.a=t.a;e.v=t.v}if(e.c=='Planting')e.v=null};
  for(const e0 of base.els){const r=R.get(e0.g),e={...e0,model:M};if(r){const sc=r.S.some(x=>x!=1);e.p=e0.p.map(p=>dye(p,r));if(sc||r.T.some(x=>x))xf(e,r,org(e0));dress(e,r,sc)}(r?.del?M.gone:M.els).push(e)}
  for(const r of A){const e0=B.get(r.src),e=e0&&!r.box?{...e0}:{c:r.c||'Generic Models',s:0,t:'IFCBUILDINGELEMENTPROXY',n:''};Object.assign(e,{g:r.g,id:'B'+r.no,model:M,p:[],ft:null});if(r.box)e.d=discOf(e.c);
    const add=(pos,idx,edg,m)=>{const p={m,v0:v,vc:pos.length/3,i0:i,ic:idx.length,e0:g,ec:edg.length};P.set(pos,v*3);for(const k of idx)M.idx[i++]=k+v;for(const k of edg)M.edg[g++]=k+v;v+=p.vc;e.p.push(dye(p,r))};
    if(r.box)add(r.q.P,r.q.F,r.q.G,mat(BASE[r.c]||'#a9b7c6',1));else for(const p of e0.p)add(base.pos.subarray(p.v0*3,(p.v0+p.vc)*3),base.idx.subarray(p.i0,p.i0+p.ic).map(k=>k-p.v0),base.edg.subarray(p.e0,p.e0+p.ec).map(k=>k-p.v0),p.m);
    delete r.q;xf(e,r,r.box?[0,0,0]:org(e0));dress(e,r,r.box||r.S.some(x=>x!=1));M.els.push(e)}
  return M}
// apa yang berubah pada satu elemen, dalam kata-kata
export function words(e,nf){const r=e.ed;if(!r)return null;const b=e.model.base?.els.find(x=>x.g==(r.src||r.g)),o=[],up=t=>t[0].toUpperCase()+t.slice(1);if(r.del)return{k:'hapus',t:'Dihapus'};if(r.box)return{k:'baru',t:'Ditambahkan'};
  if(b){const p=org(b),q=put(r.T,p),d=Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]);if(!r.src){if(d>.0005)o.push(`dipindah ${nf(d,2)} m`)}const a=Math.abs(r.T[0]*180/PI);if(a>.01)o.push(`diputar ${nf(a,1)}°`)}
  if(r.S.some(x=>Math.abs(x-1)>1e-4))o.push('diubah ukurannya');if(r.col)o.push('diganti warna');if(r.c&&!r.box&&b&&r.c!=b.c)o.push('ganti kategori');if(r.s!=null&&b&&r.s!=b.s&&!r.src)o.push('ganti level');if(r.n)o.push('diberi nama');
  return r.src?{k:'baru',t:up(['disalin dari '+(b?.id??'elemen lain'),...o].join(', '))}:{k:'ubah',t:up(o.join(', ')||'diubah')}}

// ================= tulis IFC4 =================
const CLS={Walls:'WALL',Floors:'SLAB',Windows:'WINDOW',Doors:'DOOR',Stairs:'STAIR',Railings:'RAILING','Curtain Wall Mullions':'MEMBER','Curtain Panels':'PLATE',Columns:'COLUMN','Structural Framing':'BEAM',Furniture:'FURNITURE',Casework:'FURNITURE','Plumbing Fixtures':'SANITARYTERMINAL',Ceilings:'COVERING',Coverings:'COVERING',Roofs:'ROOF',Foundations:'FOOTING',Pipes:'PIPESEGMENT',Ducts:'DUCTSEGMENT',Planting:'GEOGRAPHICELEMENT'};
const st=s=>"'"+String(s??'').replace(/\\/g,'\\\\').replace(/'/g,"''").replace(/[^\x20-\x7e]+/g,x=>'\\X2\\'+x.split('').map(c=>c.charCodeAt(0).toString(16).toUpperCase().padStart(4,'0')).join('')+'\\X0\\')+"'";
const rl=v=>{const s=(+v).toFixed(4).replace(/0+$/,'');return s=='-0.'?'0.':s};
export function toIFC(ms,{project,file,author,nf}){
  const O=[],seen=new Set;let n=0;const w=t=>{O.push(`#${++n}=${t};`);return'#'+n},G=()=>st(guid());ms=[].concat(ms);
  const o=w('IFCCARTESIANPOINT((0.,0.,0.))'),ax=w(`IFCAXIS2PLACEMENT3D(${o},$,$)`),ctx=w(`IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-5,${ax},$)`),un=w(`IFCUNITASSIGNMENT((${['LENGTHUNIT.,$,.METRE','AREAUNIT.,$,.SQUARE_METRE','VOLUMEUNIT.,$,.CUBIC_METRE','PLANEANGLEUNIT.,$,.RADIAN'].map(u=>w(`IFCSIUNIT(*,.${u}.)`)).join()}))`),pl=w(`IFCLOCALPLACEMENT($,${ax})`);
  const pr=w(`IFCPROJECT(${G()},$,${st(project)},$,$,$,$,(${ctx}),${un})`),si=w(`IFCSITE(${G()},$,'Tapak',$,$,${pl},$,$,.ELEMENT.,$,$,$,$,$)`),B=[];w(`IFCRELAGGREGATES(${G()},$,$,$,${pr},(${si}))`);
  for(const m of ms){const LV=m.own||m,dz=m.P?.[3]||0,bu=w(`IFCBUILDING(${G()},$,${st(m.name)},$,$,${pl},$,$,.ELEMENT.,$,$,$)`),lv=LV.levels.map((l,i)=>w(`IFCBUILDINGSTOREY(${G()},$,${st(l)},$,$,${pl},$,$,.ELEMENT.,${rl(LV.elev[i]+dz)})`)),near=z=>LV.elev.reduce((k,e,i)=>Math.abs(e+dz-z)<Math.abs(LV.elev[k]+dz-z)?i:k,0);B.push(bu);w(`IFCRELAGGREGATES(${G()},$,$,$,${bu},(${lv.join()}))`);
  const sty=m.mats.map(()=>null),sy=k=>sty[k]??=(q=>w(`IFCSURFACESTYLE(${st(q[0])},.BOTH.,(${w(`IFCSURFACESTYLERENDERING(${w(`IFCCOLOURRGB($,${rl(q[1]/255)},${rl(q[2]/255)},${rl(q[3]/255)})`)},${rl(1-q[4])},$,$,$,$,$,$,.NOTDEFINED.)`)}))`))(m.mats[k]),C=LV.levels.map(()=>[]);
  for(const e of m.els){const I=[];for(const p of e.p){if(!p.ic)continue;const c=[],t=[];for(let i=p.v0*3,z=(p.v0+p.vc)*3;i<z;i+=3)c.push(`(${rl(m.pos[i])},${rl(m.pos[i+1])},${rl(m.pos[i+2])})`);for(let i=p.i0;i<p.i0+p.ic;i+=3)t.push(`(${m.idx[i]-p.v0+1},${m.idx[i+1]-p.v0+1},${m.idx[i+2]-p.v0+1})`);const f=w(`IFCTRIANGULATEDFACESET(${w(`IFCCARTESIANPOINTLIST3D((${c.join()}))`)},$,$,(${t.join()}),$)`);w(`IFCSTYLEDITEM(${f},(${sy(p.m)}),$)`);I.push(f)}
    if(!I.length)continue;let g=gid(e.g);if(seen.has(g))g=guid();seen.add(g);const sh=w(`IFCPRODUCTDEFINITIONSHAPE($,$,(${w(`IFCSHAPEREPRESENTATION(${ctx},'Body','Tessellation',(${I.join()}))`)}))`),k=CLS[e.c]||'BUILDINGELEMENTPROXY',x=w(`IFC${k}(${st(g)},$,${st(e.n||catName(e.c)+' '+e.id)},$,${st(e.c)},${pl},${sh},${st(e.id)},${k=='DOOR'||k=='WINDOW'?'$,$,$,$,$':'$'})`);C[!m.own?e.s:e.ed?.s!=null?near(m.elev[e.s]):e.s0]?.push(x);
    const d=words(e,nf);if(d)w(`IFCRELDEFINESBYPROPERTIES(${G()},$,$,$,(${x}),${w(`IFCPROPERTYSET(${G()},$,'Rangka_Perubahan',$,(${w(`IFCPROPERTYSINGLEVALUE('Perubahan',$,IFCTEXT(${st(d.t)}),$)`)}))`)})`)}
  C.forEach((L,i)=>{if(L.length)w(`IFCRELCONTAINEDINSPATIALSTRUCTURE(${G()},$,$,$,(${L.join()}),${lv[i]})`)})}
  w(`IFCRELAGGREGATES(${G()},$,$,$,${si},(${B.join()}))`);
  return`ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('ViewDefinition [DesignTransferView_V1.0]'),'2;1');\nFILE_NAME(${st(file)},'${new Date().toISOString().slice(0,19)}',(${st(author)}),(''),'Rangka CDE','Rangka CDE','');\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\n${O.join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`}

// ================= halaman =================
export function editor(C){
const{$,esc,nf,I,IC,opt,X,dlg,err,val,many,toast,pop,mitem}=C;
Object.assign(IC,{pen:'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4',move:'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',rot:'M20 12a8 8 0 11-2.500-5.800M20 3v5h-5',p2p:'M6 18a2 2 0 100-.1M18 6a2 2 0 100-.1M8 16l8-8M12 8h4v4',dupl:'M8 8h12v12H8zM16 8V4H4v12h4',redo:'M15 7l5 5-5 5M20 12H9a5 5 0 000 10h3',wall:'M3 6h18v12H3zM3 12h18M9 6v6M15 12v6',col:'M9 4h6v16H9zM6 4h12M6 20h12',beam:'M3 9h18v5H3zM5 14v6M19 14v6',slab:'M3 14l7-5h11l-7 5zM3 14v3h11l7-5v-3M14 14v3',box:'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8'});
const U=()=>C.U.ed??={tool:'pindah',undo:[],redo:[],step:.05,touch:new Set},R=()=>C.S.edit||[],V=()=>C.V,M0=()=>C.models()[0],can=()=>C.can('edit'),ok=()=>can()||(C.deny('edit'),false);
const sel=()=>{const v=V();return v&&v.sel.size?v.els.filter(e=>v.sel.has(e.g)):[]},live=()=>sel().filter(e=>!e.ed?.del),name=e=>`${catName(e.c)} ${e.id}`,recOf=e=>structuredClone(R().find(r=>r.g==e.g)||{id:enc(e.g),g:e.g,m:e.model.id});
const box=L=>[0,1,2].map(k=>Math.min(...L.map(e=>e.b[k]))).concat([3,4,5].map(k=>Math.max(...L.map(e=>e.b[k])))),mid=L=>{const b=box(L);return[0,1,2].map(k=>(b[k]+b[k+3])/2)},stor=l=>{const m=M0();return+((m.elev[l+1]??m.elev[l]+(l?m.elev[l]-m.elev[l-1]:3))-m.elev[l]).toFixed(3)};
const MAX=200,big=L=>L.length>MAX?(toast(`Paling banyak ${MAX} elemen sekali ubah. Sekarang ${nf(L.length)} dipilih.`),true):false;
// catatan yang tidak lagi mengubah apa pun dihapus, supaya daftar perubahan tetap jujur
const trim=r=>r.del||r.box||r.src||(r.T||[]).some(x=>Math.abs(x)>1e-7)||(r.S||[]).some(x=>Math.abs(x-1)>1e-6)||r.col||r.c||r.n||r.s!=null?r:{id:r.id,g:r.g,m:r.m,_del:1};
function commit(L,msg,pick){const u=U(),b=L.map(r=>structuredClone(R().find(x=>x.id==r.id)||{id:r.id,g:r.g,m:r.m,_del:1})),a=L.map(r=>trim({...r,by:C.me(),day:C.now()}));u.undo.push([b,a]);if(u.undo.length>60)u.undo.shift();u.redo=[];write(a,pick);if(msg)toast(msg,['edundo:','Urungkan'])}
function write(L,pick){const u=U();C.saveAll('edit',L);for(const r of L)u.touch.add(r.id);C.save('log',{id:u.lid??='le'+C.uid(),by:C.me(),day:C.now(),t:`mengubah ${u.touch.size} elemen di Edit model`});const v=V();if(v&&pick)v.sel=new Set(pick);C.remodel();ui()}
function step(k){const u=U(),q=u[k].pop();if(!q)return toast(k=='undo'?'Belum ada yang bisa diurungkan.':'Tidak ada yang bisa diulangi.');u[k=='undo'?'redo':'undo'].push(q);const L=q[k=='undo'?0:1];write(L);const v=V();if(v){v.sel=new Set(L.map(r=>r.g).filter(g=>v.by.has(g)&&!v.by.get(g).ed?.del));paint();ui()}}
const nextNo=()=>Math.max(0,...R().map(r=>r.no|0))+1;
function copyRec(e,no){const r=recOf(e),g=guid();if(!r.box&&!r.src)r.src=e.g;return Object.assign(r,{id:enc(g),g,no,s:r.s??e.s})}
function xform(a,d,dup,L=live(),c=L.length?mid(L):[0,0,0]){if(!ok()||!L.length||big(L))return;let no=nextNo();const out=L.map(e=>{const r=dup?copyRec(e,no++):recOf(e);const P=e.model.P;r.T=turnT(r.T||[0,0,0,0],a,P?inv(P,c):c,P?spin(-P[0],d):d);return r});commit(out,null,out.map(r=>r.g))}
const each=(f,msg,L=live())=>{if(!ok()||!L.length||big(L))return;commit(L.map(e=>{const r=recOf(e);f(r,e);return r}),msg)};

// ---- kerangka
function page(){const u=U(),ms=C.models();if(!ms.length)return C.noModel('Edit model');
  C.set(`<div class="vwr edw"><div class="fbar"><span class="ft" style="--c:#0a6fc2" aria-hidden="true">M3</span><b>Edit model</b><span class="edh"><button class="ib sm" data-a="edundo:" id="edu" title="Urungkan (Ctrl+Z)" aria-label="Urungkan">${I(IC.undo)}</button><button class="ib sm" data-a="edredo:" id="edr" title="Ulangi (Ctrl+Y)" aria-label="Ulangi">${I(IC.redo)}</button><small id="edst" role="status"></small></span><button class="b" data-a="eddl:" aria-haspopup="true">${I(IC.down)}<span>Unduh</span></button><button class="ib" data-a="goto:model" aria-label="Selesai mengedit" title="Selesai mengedit">${I(IC.x)}</button></div>
  <div class="edg"><section class="cv light" id="cv">${C.VC}<div id="cut"></div><div id="edc"></div><div class="tb" role="toolbar" aria-label="Alat edit" id="edt"></div></section><aside class="side edp" id="edp" aria-label="Panel edit"></aside></div></div>`);
  ui();C.three('#cv',enter)}
function enter(v){const u=U();if(!u.in){u.in=1;u.meas=v.meas;const g=C.U.side?.e;v.sel=new Set(g&&v.by.has(g)?[g]:[])}v.meas=[];v.pins=[];v.xray=false;v.tint=new Map;v.simA=0;v.through=true;v.extra=G.svg;v.onov=G.down;v.onpoint=point;C.home(v);tint();v.refresh();setTool(u.tool);C.cutbox()}
function leave(){const u=U(),v=V();endAdd();if(v){if(u.cmp){u.cmp=0;C.remodel()}v.through=false;v.tool='pilih';v.extra=v.onov=v.onpoint=v.anchor=v.flat=v.hv=null;v.ghost(null);v.sel=new Set;v.tint=new Map;v.meas=u.meas||[];v.oh=null;v.dirty=1}u.in=0;C.U.side=null}
function tint(){const v=V(),u=U();G.reset();if(!v)return;v.tint=new Map;if(u.cmp)for(const e of v.els)if(e.ed&&!v.sel.has(e.g))v.tint.set(e.g,{baru:'#1f9d55',ubah:'#e0a100',hapus:'#d92d20'}[words(e,nf).k])}
// model yang ditampilkan: saat perbandingan, elemen terhapus ikut digambar
const vis=m=>{if(C.U.ed?.cmp&&C.view()=='edit'&&m.gone?.length)m.vis=[...m.els,...m.gone];else delete m.vis};
function paint(){const v=V();tint();v?.refresh()}
function ui(){if(C.view()!='edit')return;bar();panel();stat();hint()}
function stat(){const u=U(),x=$('#edst');if(!x)return;const n=R().length,p=C.pending();x.textContent=p>1?`Menyimpan ${p} perubahan…`:n?`${nf(n)} elemen berbeda dari IFC asli`:'Sama dengan IFC asli';$('#edu').disabled=!u.undo.length;$('#edr').disabled=!u.redo.length;clearTimeout(stat.t);if(p)stat.t=setTimeout(stat,600)}
function bar(){const u=U(),x=$('#edt');if(!x)return;const n=live().length,b=(a,i,l,p,off)=>`<button data-a="${a}" ${p==null?'':`aria-pressed="${!!p}"`} ${off?'disabled':''}>${I(IC[i])}${l}</button>`;
  x.innerHTML=b('edtool:pilih','ptr','Pilih',u.tool=='pilih'&&!u.add)+b('edtool:pindah','move','Pindah',u.tool=='pindah'&&!u.add)+b('edtool:putar','rot','Putar',u.tool=='putar'&&!u.add)+b('edtool:titik','p2p','Ke titik',u.tool=='titik'&&!u.add)+'<i></i>'+b('edcopy:','dupl','Salin',null,!n)+b('eddel:','del','Hapus',null,!n)+b('edadd:','plus','Tambah',!!u.add)+'<i></i>'+b('edhide:','hide','Sembunyi',null,!n)+b('ediso:','iso','Isolasi',null,!n)+b('sbox:','sbox','Section box',!!C.U.sb)+b('edfit:','fit','Paskan')}
// petunjuk singkat di atas model
function hint(){const u=U(),v=V(),x=$('#edc');if(!x)return;const n=live().length,A=u.add&&ADD[u.add.k],t=!can()?`Hanya ${C.who('edit')} yang bisa mengubah model.`:A?A.two?v?.anchor?A.t2:A.t1:'Klik tempatnya di denah level.':u.tool=='titik'?!n?'Pilih elemennya dulu dengan alat Pilih.':v?.anchor?'Klik titik tujuan.':'Klik titik asal, misalnya sudut elemen.':!n?'Klik elemen yang ingin diubah.':u.tool=='pindah'?'Tarik panah merah, hijau, atau biru. Kotak di tengah untuk geser bebas.':u.tool=='putar'?'Tarik lingkarannya untuk memutar.':'';
  const h=v?.hidden.size&&!u.add?`<button data-a="edshow:">Tampilkan ${nf(v.hidden.size)} elemen tersembunyi</button>`:'';x.innerHTML=t||h?`<div class="edtip ${n&&!u.add&&u.tool!='titik'&&!h?'q':''}">${t?`<span>${t}</span>`:''}${u.add||v?.anchor?`<button data-a="edesc:">${u.add?'Selesai':'Batal'}</button>`:''}${h}</div>`:''}

const touch=()=>matchMedia('(pointer:coarse)').matches;
// ---- panel kanan
const inp=(k,v,o='')=>`<input type="number" step="any" inputmode="decimal" data-ed="${k}" value="${v}" ${o}>`,r3=v=>+(+v).toFixed(3);
const STEP={0:'Bebas','.01':'1 cm','.05':'5 cm','.1':'10 cm','.5':'50 cm','1':'1 m'};
function panel(){const x=$('#edp');if(!x)return;const u=U(),y=x.scrollTop,S=sel(),L=live(),dis=can()?'':'disabled';let h='';
  if(u.add)h=addForm();else if(S.length&&!L.length)h=goneForm(S);else if(L.length)h=elForm(L,dis);
  else h=`<h2>Edit model</h2><p class="sub">${touch()?'Ketuk elemen di model.':'Klik elemen di model. Tahan Ctrl untuk memilih beberapa sekaligus.'}</p>${can()?`<div class="sec"><h3>Tambah elemen</h3><div class="edk">${Object.entries(ADD).map(([k,a])=>`<button data-a="edadd:${k}">${I(IC[a.i])}${a.n}</button>`).join('')}</div></div>`:''}`;
  x.innerHTML=(touch()&&can()&&!u.add?`<label class="chk"><input type="checkbox" data-ed="multi" ${u.multi?'checked':''}>Pilih beberapa elemen</label>`:'')+h+(u.add?'':list());x.scrollTop=y;if(L.length&&!u.add)setTimeout(hits,30)}
function elForm(L,dis){const u=U(),e=L[0],one=L.length==1,w=one&&words(e,nf),lv=e.model.levels,same=f=>L.every(q=>f(q)==f(e))?f(e):null,col=e.model.mats[e.p[0].m],hex='#'+[1,2,3].map(i=>col[i].toString(16).padStart(2,'0')).join(''),r=one&&e.ed,D=one&&size(e);
  return`${X('ednone:')}<h2>${one?esc(name(e)):`${nf(L.length)} elemen dipilih`}</h2><p class="sub">${one?`${esc(e.n||'')}${e.n?', ':''}${esc(lv[e.s])}`:esc([...new Set(L.map(q=>catName(q.c)))].slice(0,4).join(', '))}</p>${w?`<p class="edb ${w.k}">${esc(w.t)}</p>`:''}<p class="edcl" id="edcl"></p>
  ${one?`<button class="lk" data-a="edlike:">Pilih semua ${esc(catName(e.c).toLowerCase())} di ${esc(lv[e.s])}</button>`:''}
  <fieldset ${dis}><div class="sec"><h3>Geser</h3><div class="tri">${['X','Y','Z'].map((k,i)=>`<label style="--c:${AX[i]}"><span>${k}</span>${inp('d'+i,0)}</label>`).join('')}</div><p class="hlp">Meter. X ke timur, Y ke utara, Z ke atas.</p><div class="acts"><button class="b p" data-a="edmove:">Geser</button><button class="b" data-a="edmove:1">Salin ke sana</button></div>
  <label class="ln">Kelipatan saat ditarik<select class="sel" data-ed="step">${opt(STEP,String(u.step).replace(/^0\./,'.'))}</select></label></div>
  <div class="sec"><h3>Putar</h3><div class="row"><button class="b" data-a="edrot:90">90° kiri</button><button class="b" data-a="edrot:-90">90° kanan</button>${inp('deg',45,'aria-label="Derajat"')}<button class="b" data-a="edrot:">Putar</button></div></div>
  ${one?`<div class="sec"><h3>Ukuran</h3><div class="tri">${['Panjang','Lebar','Tinggi'].map((k,i)=>`<label><span>${k}</span>${inp('s'+i,r3(D[i]),'min="0.01"')}</label>`).join('')}</div>${r?.box?'':'<p class="hlp">Bentuk asli diregangkan mengikuti ukuran ini.</p>'}</div>`:''}
  <div class="sec"><h3>Sifat</h3>${one?`<label class="ln">Nama<input class="sel" data-ed="n" maxlength="80" value="${esc(r?.n||'')}" placeholder="${esc(e.n||'Tanpa nama')}"></label>`:''}<label class="ln">Kategori<select class="sel" data-ed="c">${same(q=>q.c)?'':'<option value="">Beragam</option>'}${opt(CAT,same(q=>q.c))}</select></label><label class="ln">Level<select class="sel" data-ed="s">${same(q=>q.s)==null?'<option value="">Beragam</option>':''}${opt(Object.fromEntries(lv.map((l,i)=>[i,l])),same(q=>q.s))}</select></label><label class="ln">Warna<span><input type="color" data-ed="col" value="${hex}">${L.some(q=>q.ed?.col)?'<button type="button" class="lk" data-a="edcol0:">Warna asli</button>':''}</span></label></div>
  <div class="sec"><h3>Perbanyak</h3><div class="row"><button class="b" data-a="edarr:">Salin berjajar</button><button class="b" data-a="edlvl:">Salin ke level lain</button></div></div>
  <div class="acts">${L.some(q=>q.ed&&!q.ed.box&&!q.ed.src)?'<button class="b" data-a="edreset:">Kembalikan ke asli</button>':''}<button class="b d" data-a="eddel:">Hapus</button></div></fieldset>`}
const goneForm=S=>`${X('ednone:')}<h2>${S.length==1?esc(name(S[0])):nf(S.length)+' elemen'}</h2><p class="edb hapus">Dihapus</p><div class="acts"><button class="b p" data-a="edreset:">Kembalikan ke model</button></div>`;
const size=e=>{const r=e.ed;if(r?.box)return r.box.d;const b=e.model.base?.els.find(x=>x.g==(r?.src||e.g))||e,S=r?.S||[1,1,1];return[0,1,2].map(k=>(b.b[k+3]-b.b[k])*S[k])};
function list(){const u=U(),L=C.models().flatMap(m=>[...m.els.filter(e=>e.ed),...m.gone||[]]).sort((a,b)=>String(b.ed.day).localeCompare(String(a.ed.day)));if(!L.length)return`<div class="sec"><h3>Perubahan</h3><p class="sub">Belum ada. File IFC asli selalu aman, karena perubahan disimpan terpisah.</p></div>`;
  return`<div class="sec"><h3>Perubahan (${nf(L.length)})</h3><label class="chk"><input type="checkbox" data-ed="cmp" ${u.cmp?'checked':''}>Warnai perubahan di model</label><p class="edl"><i class="baru"></i>Baru <i class="ubah"></i>Diubah <i class="hapus"></i>Dihapus</p><ul class="edx">${L.slice(0,u.all?1e4:12).map(e=>{const w=words(e,nf);return`<li><i class="${w.k}"></i><div><button class="lk" data-a="edgo:${esc(e.g)}">${esc(name(e))}</button><small>${esc(w.t)}. ${esc(e.ed.by||'')}, ${C.lc(C.rel(e.ed.day))}</small></div>${can()?`<button class="lk" data-a="edback:${esc(e.g)}">${w.k=='baru'?'Hapus':'Kembalikan'}</button>`:''}</li>`}).join('')}</ul>${L.length>12&&!u.all?`<button class="lk" data-a="edall:">Tampilkan semua ${nf(L.length)} perubahan</button>`:''}${can()&&L.length>1?'<div class="acts"><button class="b" data-a="edclear:">Kembalikan semua</button></div>':''}</div>`}
// tabrakan dengan disiplin lain, memakai aturan yang sama dengan halaman Clash
function hits(){const x=$('#edcl'),v=V(),L=live();if(!x||!v||!L.length||L.length>12)return;const D=['STR','ARS','MEP','INT'],fur=['Furniture','Casework'],H=new Map;let any=0;
  for(const a of L){if(!D.includes(a.d)||a.c=='Floors')continue;any=1;for(const r of clash([a],v.els.filter(b=>b.d!=a.d&&D.includes(b.d)&&b.c!='Floors'&&!b.ed?.del&&!(a.d=='MEP'&&fur.includes(b.c)||b.d=='MEP'&&fur.includes(a.c))),.01))H.set(r.b.g,r.b)}
  if(!any)return;const n=H.size,Q=[...H.values()];x.className='edcl '+(n?'no':'ok');x.innerHTML=n?`Bertabrakan dengan ${Q.slice(0,3).map(e=>`<button class="lk" data-a="edgo:${esc(e.g)}">${esc(name(e))}</button>`).join(', ')}${n>3?`, dan ${n-3} lagi`:''}.`:'Tidak bertabrakan dengan disiplin lain.'}

// ---- tambah elemen
const ADD={dinding:{n:'Dinding',i:'wall',c:'Walls',two:1,t1:'Klik titik awal dinding.',t2:'Klik titik akhir dinding.',f:[['w','Tebal',.15],['h','Tinggi']]},kolom:{n:'Kolom',i:'col',c:'Columns',f:[['l','Panjang',.4],['w','Lebar',.4],['h','Tinggi']]},balok:{n:'Balok',i:'beam',c:'Structural Framing',two:1,t1:'Klik titik awal balok.',t2:'Klik titik akhir balok.',f:[['w','Lebar',.25],['h','Tinggi',.5]]},pelat:{n:'Pelat',i:'slab',c:'Floors',two:1,t1:'Klik satu sudut pelat.',t2:'Klik sudut seberangnya.',f:[['h','Tebal',.12]]},kotak:{n:'Kotak',i:'box',c:'Generic Models',f:[['l','Panjang',1],['w','Lebar',1],['h','Tinggi',1]]}};
function startAdd(k){if(!ok())return;const u=U(),v=V(),a=ADD[k],was=u.add;if(!v||!a)return;u.add={k,lv:was?.lv??Math.min(live()[0]?.s??0,M0().levels.length-1),p:Object.fromEntries(a.f.map(f=>[f[0],f[2]])),bulat:0};if(!u.sv)u.sv={p:v.planes,h:v.hidden};v.sel=new Set;addView();v.refresh();ui()}
// saat menambah, model dipotong setinggi level kerja supaya lantainya terlihat
function addView(){const u=U(),v=V(),a=u.add,m=M0(),z=m.elev[a.lv],H=stor(a.lv);if(a.p.h==null||a.ah==a.p.h)a.p.h=a.ah=ADD[a.k].f.find(f=>f[0]=='h')[2]??H;v.tool='titik';v.anchor=null;v.hv=null;v.flat=z;v.planes={z:{v:z+(a.k=='balok'?H+.02:Math.min(H-.2,2.2))}};v.hidden=new Set([...u.sv.h,...v.els.filter(e=>e.s>a.lv).map(e=>e.g)]);v.build()}
function endAdd(){const u=U(),v=V();if(!u.add)return;u.add=null;if(v&&u.sv){v.planes=u.sv.p;v.hidden=u.sv.h;v.flat=v.anchor=v.hv=null;v.tool='pilih';v.build()}u.sv=null}
function addForm(){const u=U(),a=u.add,q=ADD[a.k],m=M0();return`${X('edesc:')}<h2>Tambah ${q.n.toLowerCase()}</h2><div class="edk s">${Object.entries(ADD).map(([k,x])=>`<button data-a="edadd:${k}" aria-pressed="${k==a.k}">${I(IC[x.i])}${x.n}</button>`).join('')}</div>
  <div class="sec"><label class="ln">Level kerja<select class="sel" data-ed="alv">${opt(Object.fromEntries(m.levels.map((l,i)=>[i,l+', '+nf(m.elev[i],2)+' m'])),a.lv)}</select></label>${q.f.map(f=>`<label class="ln">${a.bulat&&f[0]=='l'?'Diameter':f[1]}, m${inp('a'+f[0],r3(a.p[f[0]]),`class="sel" min="0.01" ${a.bulat&&f[0]=='w'?'disabled':''}`)}</label>`).join('')}${a.k=='kolom'?`<label class="chk"><input type="checkbox" data-ed="abulat" ${a.bulat?'checked':''}>Kolom bulat</label>`:''}</div>
  <p class="sub">${q.two?`${q.t1} Lalu ${q.t2[0].toLowerCase()+q.t2.slice(1)}`:'Klik tempatnya di denah level.'} Kursor menempel ke sudut dan tepi elemen.${a.k=='balok'?' Sisi atas balok mengikuti lantai di atasnya.':''}</p><div class="acts"><button class="b p" data-a="edesc:">Selesai</button></div>`}
function place(p,q){const u=U(),a=u.add,k=a.k,m=M0(),z=m.elev[a.lv],P=a.p;let d,T;
  if(q){const dx=q[0]-p[0],dy=q[1]-p[1],l=Math.hypot(dx,dy),c=[(p[0]+q[0])/2,(p[1]+q[1])/2];if(k=='pelat'?Math.min(Math.abs(dx),Math.abs(dy))<.05:l<.05)return toast('Terlalu pendek. Pilih titik yang lebih jauh.');if(k=='pelat'){d=[Math.abs(dx),Math.abs(dy),P.h];T=[0,...c,z-P.h]}else{d=[l,P.w,P.h];T=[Math.atan2(dy,dx),...c,k=='balok'?z+stor(a.lv)-P.h:z]}}else{d=[P.l,a.bulat?P.l:P.w,P.h];T=[0,p[0],p[1],z]}
  const g=guid(),no=nextNo();commit([{id:enc(g),g,m:m.id,no,box:{k:a.bulat?'bulat':'kotak',d:d.map(r3)},c:ADD[k].c,s:a.lv,T:turnT(T,0,[0,0,0],[0,0,0])}],`${ADD[k].n} B${no} ditambahkan`)}
// titik yang diklik, untuk alat Ke titik dan Tambah
function point(h){const u=U(),v=V();if(!h)return;if(u.add){if(!ADD[u.add.k].two)place(h.pt);else if(!v.anchor)v.anchor=h.pt;else{const a=v.anchor;v.anchor=null;place(a,h.pt)}}else{if(!live().length)return hint();if(!v.anchor)v.anchor=h.pt;else{const d=h.pt.map((x,k)=>x-v.anchor[k]);v.anchor=null;if(Math.hypot(...d)>5e-4)xform(0,d)}}v.oh=null;v.draw();hint()}
function setTool(t){const u=U(),v=V();endAdd();u.tool=t;if(v){v.tool=t=='titik'?'titik':'pilih';v.anchor=v.hv=null;v.oh=null;v.draw()}ui()}

const G=gizmo(V,nf,{center:()=>{const L=U().add?[]:live();return L.length&&can()?mid(L):null},tool:()=>U().add?'':U().tool,step:()=>U().step,ok,big:()=>big(live()),commit:(a,d,c)=>xform(a,d,false,live(),c)});
function picked(h,ev){const v=V(),u=U();if(u.add||u.tool=='titik')return;const g=h?.e.g,m=ev?.ctrlKey||ev?.metaKey||ev?.shiftKey||u.multi;if(!g){if(m)return;v.sel=new Set}else if(m)v.sel.has(g)?v.sel.delete(g):v.sel.add(g);else v.sel=new Set([g]);paint();ui()}
const pickSet=G=>{const v=V();v.sel=new Set(G);paint();ui()};

// ---- tindakan
const F=k=>$(`#edp [data-ed="${k}"]`),fv=k=>num(F(k)?.value);
const acts={
edtool(t){setTool(t)},ednone(){pickSet([])},edundo(){if(ok())step('undo')},edredo(){if(ok())step('redo')},
edesc(){const u=U(),v=V();if(G.cancel())return;if(v?.anchor){v.anchor=v.hv=null;v.oh=null;v.draw();return hint()}if(u.add){endAdd();if(u.tool=='titik')v.tool='titik';paint();return ui()}if(v?.sel.size)return pickSet([])},
edmove(dup){const d=[0,1,2].map(k=>fv('d'+k));if(!d.some(x=>x))return F('d0')?.focus();xform(0,d,!!dup)},
edrot(a){const d=a?+a:fv('deg');if(d)xform(d*PI/180,[0,0,0])},
edcopy(){const n=live().length;if(!n)return;const u=U();xform(0,[1,0,0],true);u.tool='pindah';V().tool='pilih';ui();toast(n>1?`${n} salinan dibuat. Tarik panahnya untuk memindahkan.`:'Salinan dibuat. Tarik panahnya untuk memindahkan.',['edundo:','Urungkan'])},
eddel(){const L=live();if(!L.length||!ok()||big(L))return;commit(L.map(e=>{const r=recOf(e);return r.box||r.src?{id:r.id,g:r.g,m:r.m,_del:1}:{...r,del:1}}),L.length>1?`${L.length} elemen dihapus`:`${name(L[0])} dihapus`,[])},
edreset(){const L=sel().filter(e=>e.ed&&!e.ed.box&&!e.ed.src);if(L.length&&ok())commit(L.map(e=>({id:enc(e.g),g:e.g,m:e.model.id,_del:1})),L.length>1?`${L.length} elemen dikembalikan`:'Dikembalikan ke asli')},
edback(g){const r=R().find(r=>r.g==g);if(r&&ok())commit([{id:r.id,g,m:r.m,_del:1}],r.box||r.src?'Dihapus':'Dikembalikan ke asli')},
edclear(){dlg(`${X()}<h2>Kembalikan semua perubahan?</h2><p>Model kembali persis seperti file IFC asli. ${nf(R().length)} perubahan dari semua anggota ikut hilang. Selama halaman ini belum ditutup, Anda masih bisa mengurungkannya.</p><div class="acts"><button class="b d" data-a="edclear2:">Kembalikan semua</button><button class="b" data-a="close:">Batal</button></div>`)},
edclear2(){$('#dlg').close();if(ok())commit(R().map(r=>({id:r.id,g:r.g,m:r.m,_del:1})),'Model kembali seperti IFC asli',[])},
edall(){U().all=1;panel()},edcol0(){each(r=>{delete r.col},'Warna asli dikembalikan')},
edgo(g){const v=V(),u=U();if(!v)return;let e=v.by.get(g);if(!e){u.cmp=1;C.remodel();e=v.by.get(g);if(!e)return}v.hidden.delete(g);pickSet([g]);v.focus(g)},
edlike(){const e=live()[0];if(e)pickSet(V().els.filter(x=>x.c==e.c&&x.s==e.s&&!x.ed?.del&&!V().hidden.has(x.g)).map(x=>x.g))},
edhide(){const v=V(),L=live();if(!L.length)return;for(const e of L)v.hidden.add(e.g);pickSet([])},ediso(){const v=V(),G=new Set(live().map(e=>e.g));if(!G.size)return;v.hidden=new Set(v.els.filter(e=>!G.has(e.g)).map(e=>e.g));v.build();v.focus([...G]);ui()},
edshow(){const v=V();v.hidden=new Set;v.build();ui()},edfit(){const v=V(),L=live();L.length?v.focus(L.map(e=>e.g)):v.view('iso',v.core())},
edadd(k){const u=U();if(!k&&u.add){endAdd();paint();return ui()}startAdd(k||'dinding')},
edarr(){if(!ok())return;dlg(`${X()}<h2>Salin berjajar</h2><p class="sub">Contoh: 4 salinan berjarak 3 m ke arah X.</p><div class="fld"><label>Jumlah salinan<input type="number" name="n" min="1" max="50" value="3"></label><label>Jarak X, m<input type="number" step="any" name="x" value="1"></label><label>Jarak Y, m<input type="number" step="any" name="y" value="0"></label><label>Jarak Z, m<input type="number" step="any" name="z" value="0"></label></div><button class="b p" data-a="edarr2:">Salin</button>`)},
edarr2(){const L=live(),n=Math.round(num(val('n'))),d=['x','y','z'].map(k=>num(val(k)));if(n<1||n>50)return err('Isi jumlah 1 sampai 50.');if(!d.some(x=>x))return err('Isi jaraknya, paling tidak satu arah.');if(L.length*n>MAX)return err(`Hasilnya ${nf(L.length*n)} elemen. Paling banyak ${MAX} sekali salin.`);let no=nextNo();const out=[];for(let i=1;i<=n;i++)for(const e of L){const r=copyRec(e,no++);const P=e.model.P,q=d.map(x=>x*i);r.T=turnT(r.T||[0,0,0,0],0,[0,0,0],P?spin(-P[0],q):q);out.push(r)}$('#dlg').close();commit(out,`${out.length} salinan dibuat`,out.map(r=>r.g))},
edlvl(){if(!ok())return;const e=live()[0],m=e.model;dlg(`${X()}<h2>Salin ke level lain</h2><p class="sub">Tinggi salinan mengikuti elevasi tiap level.</p><div class="pick">${m.levels.map((l,i)=>i==e.s?'':`<label class="chk"><input type="checkbox" name="lv" value="${i}"><span>${esc(l)}<br><span class="sub">${nf(m.elev[i],2)} m</span></span></label>`).join('')}</div><button class="b p" data-a="edlvl2:">Salin</button>`)},
edlvl2(){const L=live(),W=many('lv').map(Number);if(!W.length)return err('Pilih minimal satu level.');if(L.length*W.length>MAX)return err(`Hasilnya ${nf(L.length*W.length)} elemen. Paling banyak ${MAX} sekali salin.`);let no=nextNo();const out=[];for(const l of W)for(const e of L){const r=copyRec(e,no++);r.T=turnT(r.T||[0,0,0,0],0,[0,0,0],[0,0,e.model.elev[l]-e.model.elev[e.s]]);r.s=l;out.push(r)}$('#dlg').close();commit(out,`${out.length} salinan di ${W.length} level`,out.map(r=>r.g))},
eddl(_,b){pop(b,mitem('edifc:',I(IC.cube),'IFC hasil edit','File .ifc di dalam ZIP. Bentuknya versi ringan untuk web.')+mitem('edcsv:',I(IC.file),'Daftar perubahan','CSV berisi ElementId, untuk dikerjakan ulang di Revit.'),'wide')},
edifc(){const m=C.models(),nm=(m.length>1?'gabungan-'+C.S.project[0].code:m[0].name.replace(/\.ifc$/i,'')+'-edit')+'.ifc';toast('Menyusun IFC…');setTimeout(()=>C.give(nm+'.zip',C.zip([[nm,toIFC(m,{project:C.S.project[0].name,file:nm,author:C.me(),nf})]])),60)},
edcsv(){const L=C.models().flatMap(m=>[...m.els.filter(e=>e.ed),...m.gone||[]]);if(!L.length)return toast('Belum ada perubahan untuk diunduh.');const f=x=>nf(x,3);C.give('perubahan-model.csv',C.csv(['Status','Kategori','ElementId','GlobalId','Level','Perubahan','Geser X (m)','Geser Y (m)','Geser Z (m)','Putar (derajat)','Panjang (m)','Lebar (m)','Tinggi (m)','Oleh','Tanggal'],L.map(e=>{const r=e.ed,w=words(e,nf),b=e.model.base.els.find(x=>x.g==(r.src||r.g)),p=b?org(b):[0,0,0],q=put(r.T,p),D=size(e);return[{baru:'Baru',ubah:'Diubah',hapus:'Dihapus'}[w.k],catName(e.c),e.id,gid(e.g),e.model.levels[e.s],w.t,...[0,1,2].map(k=>f(q[k]-p[k])),nf(r.T[0]*180/PI,1),...D.map(f),r.by||'',C.fd(r.day)]})))}
};
document.addEventListener('change',e=>{const k=e.target.dataset?.ed,t=e.target,u=C.U.ed;if(!k||!u||C.view()!='edit')return;const x=t.value;
  if(k=='step')u.step=num(x);else if(k=='multi')u.multi=t.checked;else if(k=='cmp'){u.cmp=t.checked?1:0;C.remodel();ui()}
  else if(k=='alv'){u.add.lv=+x;addView();ui()}else if(k=='abulat'){u.add.bulat=t.checked?1:0;panel()}else if(k[0]=='a'&&u.add&&k.length==2){const y=num(x);if(y>=.01&&y<=500)u.add.p[k[1]]=y;else t.value=r3(u.add.p[k[1]])}
  else if(/^s[012]$/.test(k)){const i=+k[1],E=live()[0],y=num(x);if(!E||!(y>=.01&&y<=500))return panel();each(r=>{const o=size(E);if(r.box)r.box.d=r.box.d.map((q,j)=>j==i?r3(y):q);else{const S=r.S||[1,1,1];r.S=S.map((q,j)=>j==i&&o[j]>1e-6?+(q*y/o[j]).toFixed(6):q)}})}
  else if(k=='c'&&CAT[x])each(r=>{r.c=x});else if(k=='s'&&x!=='')each(r=>{r.s=+x});else if(k=='n')each(r=>{const y=x.trim().slice(0,80);if(y)r.n=y;else delete r.n});else if(k=='col')each(r=>{r.col=x})});
document.addEventListener('keydown',e=>{if(C.view()!='edit'||$('#dlg').open||$('#pop'))return;const t=e.target;if(t.dataset?.ed){if(e.key=='Enter'&&t.tagName=='INPUT'){e.preventDefault();if(/^d[012]$/.test(t.dataset.ed))acts.edmove();else if(t.dataset.ed=='deg')acts.edrot();else t.blur()}return}if(t.closest('input,textarea,select,[contenteditable]'))return;
  const c=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();if(c&&k=='z'){e.preventDefault();return e.shiftKey?acts.edredo():acts.edundo()}if(c&&k=='y'){e.preventDefault();return acts.edredo()}if(c)return;if(e.key=='Delete'||e.key=='Backspace'){e.preventDefault();return acts.eddel()}if(e.key=='Escape')return acts.edesc();
  const D={ArrowLeft:[-1,0,0],ArrowRight:[1,0,0],ArrowUp:[0,1,0],ArrowDown:[0,-1,0],PageUp:[0,0,1],PageDown:[0,0,-1]}[e.key];if(D&&live().length&&!t.closest('#edp,#nav')){e.preventDefault();const s=U().step||.01;xform(0,D.map(x=>x*s))}});
return{page,acts,bar,leave,picked,vis,count:()=>R().length,after(){if(C.view()!='edit')return;tint();if(U().cmp)V()?.refresh()},refresh(){const v=V();if(v&&C.view()=='edit'){v.sel=new Set([...v.sel].filter(g=>v.by.has(g)));paint()}ui()},busy:()=>!!G.drag}}
