// Gabungan beberapa model: merapikan hasil impor, mengemas untuk dibagikan, dan menempatkan model terhadap model utama.
import {decode} from './model.js';
let VER=0;
// ---------- rapikan: titik kembar disatukan, garis tepi dihitung dari sudut antar bidang
// Perabot dan alat yang sangat rinci diringankan (titik yang berdekatan disatukan), supaya model cepat dibuka dan kecil saat dibagikan. Volume sudah dihitung sebelumnya.
const HEAVY=['Furniture','Plumbing Fixtures','Components','Casework','Planting','Generic Models','Equipment','Railings'];
export const lite=m=>tidy(m,e=>HEAVY.includes(e.c)&&e.p.reduce((s,p)=>s+p.ic,0)>2700?1/Math.max(.008,Math.min(.04,Math.hypot(e.b[3]-e.b[0],e.b[4]-e.b[1],e.b[5]-e.b[2])/60)):1e4);
export function tidy(m,grid){const P=m.pos,I=m.idx,NP=new Float32Array(P.length),NI=new Uint32Array(I.length);let v=0,o=0,NE=new Uint32Array(1<<16),g=0;const edge=(a,b)=>{if(g+2>NE.length){const n=new Uint32Array(NE.length*2);n.set(NE);NE=n}NE[g++]=a;NE[g++]=b};
  let hs=1<<12,H=new Int32Array(hs),es=1<<13,EK=new Float64Array(es),EV=new Int32Array(es);
  for(const e of m.els){const Q=grid?grid(e):1e4;for(const p of e.p){const v0=v,i0=o,e0=g;while(hs<p.vc*2)hs*=2;if(H.length!=hs)H=new Int32Array(hs);H.fill(0);const map=new Int32Array(p.vc);
    for(let k=0;k<p.vc;k++){const s=(p.v0+k)*3,x=P[s],y=P[s+1],z=P[s+2],a=Math.round(x*Q)|0,b=Math.round(y*Q)|0,c=Math.round(z*Q)|0;let h=(Math.imul(a,73856093)^Math.imul(b,19349663)^Math.imul(c,83492791))>>>0&hs-1;for(;;){const n=H[h];if(!n){H[h]=v-v0+1;map[k]=v-v0;NP[v*3]=x;NP[v*3+1]=y;NP[v*3+2]=z;v++;break}const t=(v0+n-1)*3;if((Math.round(NP[t]*Q)|0)==a&&(Math.round(NP[t+1]*Q)|0)==b&&(Math.round(NP[t+2]*Q)|0)==c){map[k]=n-1;break}h=h+1&hs-1}}
    for(let i=p.i0;i<p.i0+p.ic;i+=3){const a=map[I[i]-p.v0],b=map[I[i+1]-p.v0],c=map[I[i+2]-p.v0];if(a==b||b==c||a==c)continue;NI[o++]=v0+a;NI[o++]=v0+b;NI[o++]=v0+c}
    const n=(o-i0)/3,vc=v-v0;while(es<n*6)es*=2;if(EK.length!=es){EK=new Float64Array(es);EV=new Int32Array(es)}EK.fill(0,0,es);EV.fill(0,0,es);const N=new Float32Array(n*3);
    for(let t=0;t<n;t++){const A=NI[i0+t*3]*3,B=NI[i0+t*3+1]*3,C=NI[i0+t*3+2]*3,ux=NP[B]-NP[A],uy=NP[B+1]-NP[A+1],uz=NP[B+2]-NP[A+2],wx=NP[C]-NP[A],wy=NP[C+1]-NP[A+1],wz=NP[C+2]-NP[A+2],nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx,l=Math.hypot(nx,ny,nz)||1;N[t*3]=nx/l;N[t*3+1]=ny/l;N[t*3+2]=nz/l}
    const slot=k=>{let h=(k*2654435761>>>0^k%4294967291)>>>0&es-1;while(EK[h]&&EK[h]!=k)h=h+1&es-1;return h};
    // nilai: nomor segitiga + 1 bila baru satu, -1 datar, -2 tajam
    for(let t=0;t<n;t++)for(let k=0;k<3;k++){const a=NI[i0+t*3+k]-v0,b=NI[i0+t*3+(k+1)%3]-v0,key=(a<b?a*vc+b:b*vc+a)+1,h=slot(key);if(!EK[h]){EK[h]=key;EV[h]=t+1}else if(EV[h]>0){const q=EV[h]-1;EV[h]=Math.abs(N[t*3]*N[q*3]+N[t*3+1]*N[q*3+1]+N[t*3+2]*N[q*3+2])>.906?-1:-2}}
    for(let h=0;h<es;h++)if(EK[h]&&EV[h]!=-1){const k=EK[h]-1;edge(v0+Math.floor(k/vc),v0+k%vc)}
    Object.assign(p,{v0,vc,i0,ic:o-i0,e0,ec:g-e0})}}
  for(const e of m.els)e.p=e.p.filter(p=>p.ic);m.els=m.els.filter(e=>e.p.length);m.pos=NP.slice(0,v*3);m.idx=NI.slice(0,o);m.edg=NE.slice(0,g);return m}

// ---------- kemas: format yang sama dengan model bawaan, posisi 16 bit
export function pack(m){const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9],P=m.pos;for(let i=0;i<P.length;i++){const k=i%3;if(P[i]<mn[k])mn[k]=P[i];if(P[i]>mx[k])mx[k]=P[i]}
  const cats=[],types=[],ix=(L,x)=>{const i=L.indexOf(x);return i<0?L.push(x)-1:i},big=m.els.some(e=>e.p.some(p=>p.vc>65535)),src=big?split(m):m,j={id:m.id,name:m.name,org:m.org||null,mn,mx,nv:src.pos.length/3,ni:src.idx.length,ne:src.edg.length,mats:m.mats,levels:m.levels,elev:m.elev,cats,types,pk:m.pk||null,pv:m.pv||null,els:[]},buf=new ArrayBuffer(j.nv*6+j.ni*2+j.ne*2),q=new Uint16Array(buf,0,j.nv*3),i16=new Uint16Array(buf,j.nv*6,j.ni),e16=new Uint16Array(buf,j.nv*6+j.ni*2,j.ne);let v=0,o=0,g=0;
  for(const e of src.els){j.els.push([e.g,ix(cats,e.c),ix(types,e.t),e.id,e.s,+e.a.toFixed(3),e.v==null?null:+e.v.toFixed(4),e.p.map(p=>[p.m,p.vc,p.ic,p.ec]),e.n||0,e.q?.length?e.q:0]);for(const p of e.p){for(let k=0;k<p.vc*3;k++){const c=k%3;q[v*3+k]=Math.round((src.pos[p.v0*3+k]-mn[c])/((mx[c]-mn[c])||1)*65535)}for(let k=0;k<p.ic;k++)i16[o+k]=src.idx[p.i0+k]-p.v0;for(let k=0;k<p.ec;k++)e16[g+k]=src.edg[p.e0+k]-p.v0;v+=p.vc;o+=p.ic;g+=p.ec}}
  return{j,buf}}
// bagian yang titiknya lebih dari 65 ribu dibelah supaya muat di indeks 16 bit
function split(m){const pos=[],idx=[],els=[];const edg=[];for(const e of m.els){const L=[];for(const p of e.p){let mp=new Map,v0=pos.length/3,i0=idx.length,e0=edg.length;const end=()=>{if(idx.length>i0)L.push({m:p.m,v0,vc:pos.length/3-v0,i0,ic:idx.length-i0,e0,ec:edg.length-e0});mp=new Map;v0=pos.length/3;i0=idx.length;e0=edg.length},at=k=>{let n=mp.get(k);if(n==null){n=v0+mp.size;mp.set(k,n);pos.push(m.pos[k*3],m.pos[k*3+1],m.pos[k*3+2])}return n};
    for(let i=p.i0;i<p.i0+p.ic;i+=3){if(mp.size>65000)end();idx.push(at(m.idx[i]),at(m.idx[i+1]),at(m.idx[i+2]))}if(p.vc<=65535)for(let k=p.e0;k<p.e0+p.ec;k++)edg.push(at(m.edg[k]));end()}els.push({...e,p:L})}return{pos,idx,edg,els}}
const zipd=async(b,C)=>new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new C('deflate-raw'))).arrayBuffer());
// satu berkas: panjang kepala (4 byte), kepala JSON, lalu data biner; semuanya dimampatkan
export async function seal(m){const{j,buf}=pack(m),h=new TextEncoder().encode(JSON.stringify(j)),pad=(4-h.length%4)%4,u=new Uint8Array(4+h.length+pad+buf.byteLength);new DataView(u.buffer).setUint32(0,h.length+pad,true);u.set(h,4);u.fill(32,4+h.length,4+h.length+pad);u.set(new Uint8Array(buf),4+h.length+pad);return zipd(u,CompressionStream)}
export async function unseal(z){const u=await zipd(z,DecompressionStream),n=new DataView(u.buffer).getUint32(0,true);if(!(n>0&&n<u.length))throw Error('Paket model rusak');const j=JSON.parse(new TextDecoder().decode(u.subarray(4,4+n)));return decode(j,u.buffer.slice(4+n))}
export const b64=u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)},unb64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u};

// ---------- penempatan: P = [putar, x, y, z]
export const P0=[0,0,0,0],fwd=(P,p)=>{const c=Math.cos(P[0]),s=Math.sin(P[0]);return[c*p[0]-s*p[1]+P[1],s*p[0]+c*p[1]+P[2],p[2]+P[3]]},inv=(P,p)=>{const c=Math.cos(P[0]),s=Math.sin(P[0]),x=p[0]-P[1],y=p[1]-P[2];return[c*x+s*y,-s*x+c*y,p[2]-P[3]]},spin=(a,d)=>{const c=Math.cos(a),s=Math.sin(a);return[c*d[0]-s*d[1],s*d[0]+c*d[1],d[2]]};
export const okP=T=>Array.isArray(T)&&T.length==4&&T.every(Number.isFinite)?T.map((v,i)=>Math.max(-1e6,Math.min(1e6,v))):P0;
export function rebase(b,id,name){const m={...b,id,name:name||b.name,els:null};m.els=b.els.map(e=>({...e,model:m}));return m}
const near=(E,z)=>{let k=0,d=1e9;E.forEach((e,i)=>{const q=Math.abs(e-z);if(q<d){d=q;k=i}});return k};
function place(m,P,lev){const[a,x,y,z]=P,c=Math.cos(a),s=Math.sin(a),S=m.pos,pos=new Float32Array(S.length);for(let i=0;i<S.length;i+=3){pos[i]=c*S[i]-s*S[i+1]+x;pos[i+1]=s*S[i]+c*S[i+1]+y;pos[i+2]=S[i+2]+z}
  const M={...m,base:m.base||m,pos,P,own:{levels:m.levels,elev:m.elev},levels:lev.levels,elev:lev.elev,ver:'g'+(++VER)};delete M.vis;const mp=m.elev.map(e=>near(lev.elev,e+z));
  const put=e=>{const n={...e,model:M,ft:null,s0:e.s,s:e.ed?.s!=null&&e.ed.s<lev.elev.length?e.ed.s:mp[e.s]??0};if(!a)n.b=[e.b[0]+x,e.b[1]+y,e.b[2]+z,e.b[3]+x,e.b[4]+y,e.b[5]+z];else{const b=[1e9,1e9,e.b[2]+z,-1e9,-1e9,e.b[5]+z];for(const p of e.p)for(let i=p.v0*3,q=(p.v0+p.vc)*3;i<q;i+=3){if(pos[i]<b[0])b[0]=pos[i];if(pos[i]>b[3])b[3]=pos[i];if(pos[i+1]<b[1])b[1]=pos[i+1];if(pos[i+1]>b[4])b[4]=pos[i+1]}n.b=b}return n};
  M.els=m.els.map(put);M.gone=(m.gone||[]).map(put);return M}
// Level bersama memakai level model utama. Level model lain yang lebih tinggi dari puncaknya ditambahkan di atas, jadi nomor level yang sudah dipakai isu dan markup tidak bergeser.
const memo=new Map;
export function federate(L,getP){if(L.length<2)return L;const h=L[0],top=Math.max(...h.elev),add=[];for(const m of L.slice(1)){const P=okP(getP(m.id));m.elev.forEach((e,i)=>{const z=+(e+P[3]).toFixed(3);if(z>top+1.5&&!add.some(q=>Math.abs(q.z-z)<=1.5))add.push({z,n:`${m.levels[i]} (${m.name.replace(/\.ifc$/i,'')})`})})}add.sort((a,b)=>a.z-b.z);
  const lev={levels:[...h.levels,...add.map(q=>q.n)],elev:[...h.elev,...add.map(q=>q.z)]},lk=JSON.stringify(lev),keep=(id,src,key,f)=>{const o=memo.get(id);if(o&&o.src==src&&o.key==key)return o.out;const out=f();memo.set(id,{src,key,out});return out};
  return[add.length?keep(h.id,h,lk,()=>{const M={...h,...lev,own:{levels:h.levels,elev:h.elev},base:h.base||h,ver:'g'+(++VER)};delete M.vis;M.els=h.els.map(e=>({...e,s0:e.s,model:M}));M.gone=(h.gone||[]).map(e=>({...e,s0:e.s,model:M}));return M}):h,...L.slice(1).map(m=>{const P=okP(getP(m.id));return keep(m.id,m,lk+P,()=>place(m,P,lev))})]}
// GlobalId kembar antar model (misalnya file yang sama dipakai dua kali) diberi akhiran supaya tiap elemen tetap unik
export function unique(L){const seen=new Set;return L.map((m,i)=>{if(i&&m.els.some(e=>seen.has(e.g))){const k=i+':'+seen.size;if(m.uq?.k!=k){const M={...m,uq:null,els:null};M.els=m.els.map(e=>({...e,model:M,g:seen.has(e.g)?e.g+'~'+m.id:e.g}));m.uq={k,M}}m=m.uq.M}for(const e of m.els)seen.add(e.g);return m})}
// warna pembeda tiap model
export const MC=['#4a7fd6','#e08a3c','#2f9e78','#a35fc4','#c7a42b','#cf5270'];
export const gid=g=>String(g).split('~')[0];
