// Properti elemen: nama, tipe, material, dan property set dari file IFC. Dipakai untuk menautkan tugas di Timeliner.
import {catName,DISC} from './model.js';
export const PK={nama:'Nama elemen',tipe:'Tipe',material:'Material',disiplin:'Disiplin',kelas:'Kelas IFC',id:'ElementId'},OPS={'~':'berisi','=':'sama dengan','^':'diawali','!':'tidak berisi'};
const idx=new WeakMap,pos=(m,k)=>{const L=m.pk;if(!L)return-1;let M=idx.get(L);if(!M)idx.set(L,M=new Map(L.map((x,i)=>[x,i])));return M.get(k)??-1};
const raw=(e,k)=>{const i=pos(e.model,k),o=[];if(i<0||!e.q)return o;for(let j=0;j<e.q.length;j+=2)if(e.q[j]==i)o.push(String(e.model.pv[e.q[j+1]]??''));return o};
/** nama bawaan berupa kategori dan nomor ditulis sama untuk semua model */
export const nameOf=e=>e.n&&e.n!=`${e.c} ${e.id}`?e.n:`${catName(e.c)} ${e.id}`;
/** kelompok dari sebuah nama: tanpa nomor di belakang, lalu nama keluarganya. "Furniture 2227468" menjadi "Furniture" */
export function groupsOf(n){const o=[],a=n.replace(/[\s:#]+\d+$/,'').trim();if(a&&a!=n&&!/(^|\s)x$/i.test(a))o.push(a);const i=n.indexOf(':');if(i>1){const f=n.slice(0,i).trim();if(!o.includes(f))o.push(f)}return o}
/** nilai satu properti pada elemen, selalu berupa daftar */
export function vals(e,k){if(k=='nama'){const L=[e.n,`${catName(e.c)} ${e.id}`,`${e.c} ${e.id}`].filter(Boolean);return[...new Set([...L,...groupsOf(nameOf(e))])]}
  if(k=='tipe'){const t=raw(e,'@tipe');if(t.length)return t;return/^[^:]+:.+:\d+$/.test(e.n||'')?[e.n.replace(/:\d+$/,'')]:[]}
  if(k=='material')return[...new Set([...e.p.map(p=>e.model.mats[p.m]?.[0]),...raw(e,'@mat')])].filter(x=>x&&x!='IFC'&&!/^Warna #/.test(x));
  if(k=='disiplin')return[DISC[e.d]?.[0]||e.d];if(k=='kelas')return[e.t||''];if(k=='id')return[String(e.id)];return k.startsWith('p:')?raw(e,k.slice(2)):[]}
/** titik koma memisahkan beberapa nilai, jadi di dalam nama diganti koma */
export const plain=s=>String(s).replace(/;/g,','),toks=v=>String(v).split(';').map(x=>x.trim()).filter(Boolean);
export const okCond=c=>c&&typeof c=='object'&&typeof c.k=='string'&&OPS[c.o]&&typeof c.v=='string'&&c.v.trim()!='';
/** aturan menjadi fungsi uji. Beberapa nilai dipisah titik koma, cukup salah satu yang cocok */
export function tester(L){const C=(Array.isArray(L)?L:[]).filter(okCond).map(c=>({...c,w:toks(c.v.toLowerCase())})).filter(c=>c.w.length);
  return e=>C.every(({k,o,w})=>{const V=vals(e,k).map(x=>plain(x).toLowerCase()),hit=f=>w.some(a=>V.some(v=>f(v,a)));return o=='='?hit((v,a)=>v==a):o=='^'?hit((v,a)=>v.startsWith(a)):o=='!'?!hit((v,a)=>v.includes(a)):hit((v,a)=>v.includes(a))})}
export const label=k=>PK[k]||(k.startsWith('p:')?k.slice(2).split('›').at(-1):k);
/** properti yang benar-benar ada di model yang sedang dibuka */
export function keys(ms){const base=Object.keys(PK).filter(k=>k!='tipe'&&k!='material'||ms.some(m=>m.els.some(e=>vals(e,k).length))),P=new Set;for(const m of ms)for(const k of m.pk||[])if(k[0]!='@')P.add(k);return{base,more:[...P].sort((a,b)=>a.localeCompare(b,'id'))}}
/** semua property set satu elemen, dikelompokkan */
export function sets(e){const G=new Map,m=e.model;for(let j=0;j<(e.q?.length||0);j+=2){const k=m.pk[e.q[j]];if(!k||k[0]=='@')continue;const[s,n]=k.split('›');(G.get(s)||G.set(s,[]).get(s)).push([n??s,m.pv[e.q[j+1]]])}return G}

// ---------- baca dari web-ifc
/** nama material dari gaya tampilan, dikunci menurut id bentuk */
export function styles(a,h,W,ids,val){const M=new Map,N=new Map,nm=i=>{if(N.has(i))return N.get(i);let r='';try{const l=a.GetLine(h,i);r=l.Styles&&!l.Side?[].concat(l.Styles).map(s=>nm(val(s))).find(Boolean)||'':String(val(l.Name)||'')}catch{}N.set(i,r);return r};
  for(const i of ids(W.IFCSTYLEDITEM))try{const l=a.GetLine(h,i),t=val(l.Item);if(t==null||M.has(t))continue;const s=[].concat(l.Styles||[]).map(x=>nm(val(x))).find(Boolean);if(s)M.set(t,s)}catch{}return M}
const SKIP=/^(category|elementid|ifcguid|globalid|id)$/i,KEEP=/mark|tag|nomor|number|kode|code|nama|name|no\b/i;
export function readProps(a,h,W,ids,val,els){const pk=[],pv=[],K=new Map,Vx=new Map,B=new Map(els.map(e=>[e.x,e])),S=new Map,ix=(M,L,x)=>{let i=M.get(x);if(i==null){i=L.push(x)-1;M.set(x,i)}return i};let n=0;
  const add=(e,k,v)=>{if(!e||n>6e5)return;const s=typeof v=='number'?String(+v.toFixed(3)):v===true||v=='T'?'Ya':v===false||v=='F'?'Tidak':String(v??'').trim().slice(0,120);if(!s)return;const i=ix(K,pk,k),j=ix(Vx,pv,s),q=e.q??=[];if(q.length>=240)return;for(let t=0;t<q.length;t+=2)if(q[t]==i&&(q[t+1]==j||k[0]!='@'))return;q.push(i,j);n++};
  const line=i=>{try{return a.GetLine(h,i)}catch{return null}},obj=l=>[].concat(l?.RelatedObjects||[]).map(val);
  // isi satu property set, dibaca sekali saja
  const pset=i=>{if(S.has(i))return S.get(i);const o=[],l=line(i);S.set(i,o);if(!l)return o;const nm=String(val(l.Name)||'Properti');for(const p of[].concat(l.HasProperties||l.Quantities||[])){const q=line(val(p));if(!q)continue;const k=String(val(q.Name)||'');if(!k||SKIP.test(k))continue;let v=val(q.NominalValue);if(v==null)for(const f of['LengthValue','AreaValue','VolumeValue','CountValue','WeightValue'])if(q[f]!=null){v=val(q[f]);break}if(v==null&&q.EnumerationValues)v=[].concat(q.EnumerationValues).map(val).join(', ');if(v!=null&&typeof v!='object')o.push([nm+'›'+k,v])}return o};
  for(const i of ids(W.IFCRELDEFINESBYPROPERTIES)){const l=line(i);if(!l)continue;const O=obj(l).map(x=>B.get(x)).filter(Boolean);if(!O.length)continue;for(const d of[].concat(l.RelatingPropertyDefinition||[]).map(val))for(const[k,v]of pset(d))for(const e of O)add(e,k,v)}
  const T=new Map;for(const i of ids(W.IFCRELDEFINESBYTYPE)){const l=line(i),t=val(l?.RelatingType),y=t!=null&&line(t);if(!y)continue;const O=obj(l).map(x=>B.get(x)).filter(Boolean),nm=val(y.Name);T.set(t,O);const P=[].concat(y.HasPropertySets||[]).map(val).flatMap(pset);for(const e of O){if(nm)add(e,'@tipe',nm);for(const[k,v]of P)add(e,k,v)}}
  for(const e of els)if(e.ot)add(e,'@tipe',e.ot);
  const MN=new Map,mat=(i,d=0)=>{if(i==null||d>5)return[];if(MN.has(i))return MN.get(i);MN.set(i,[]);const l=line(i);let o=[];if(l){const sub=[l.ForLayerSet,l.ForProfileSet,l.MaterialLayers,l.MaterialProfiles,l.MaterialConstituents,l.Materials,l.Material].filter(x=>x!=null).flatMap(x=>[].concat(x));o=sub.length?sub.flatMap(x=>mat(val(x),d+1)):[String(val(l.Name)||'')].filter(Boolean)}MN.set(i,o);return o};
  for(const i of ids(W.IFCRELASSOCIATESMATERIAL)){const l=line(i);if(!l)continue;const N=[...new Set(mat(val(l.RelatingMaterial)))];for(const o of obj(l))for(const e of B.has(o)?[B.get(o)]:T.get(o)||[])for(const x of N)add(e,'@mat',x)}
  // angka yang berbeda di hampir tiap elemen (luas, panjang) tidak berguna sebagai filter
  const cnt=pk.map(()=>0),dis=pk.map(()=>new Set);for(const e of els)for(let j=0;j<(e.q?.length||0);j+=2){cnt[e.q[j]]++;dis[e.q[j]].add(e.q[j+1])}const drop=new Set(pk.map((k,i)=>k[0]!='@'&&!KEEP.test(k.split('›').at(-1))&&dis[i].size>200&&dis[i].size>cnt[i]*.5&&[...dis[i]].every(j=>pv[j]!==''&&isFinite(pv[j]))?i:-1));if(drop.size>1)for(const e of els)if(e.q){const q=[];for(let j=0;j<e.q.length;j+=2)if(!drop.has(e.q[j]))q.push(e.q[j],e.q[j+1]);e.q=q}
  return{pk,pv}}
