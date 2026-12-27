// Data model: membaca model.bin.json/model.json, mengimpor IFC, memotong denah, menghitung clash dan volume.
export const DISC={ARS:['Arsitektur','#2450d6'],STR:['Struktur','#b8442c'],MEP:['MEP','#0a7d6b'],INT:['Interior','#a8700a'],LAN:['Lanskap','#5d7a1f']};
export const CAT={Walls:'Dinding',Floors:'Lantai',Windows:'Jendela',Doors:'Pintu',Stairs:'Tangga',Railings:'Railing','Curtain Wall Mullions':'Mullion curtain wall','Curtain Panels':'Panel curtain wall',Columns:'Kolom',Components:'Komponen',Furniture:'Furnitur','Plumbing Fixtures':'Alat plambing',Casework:'Kabinet','Generic Models':'Model umum',Ceilings:'Plafon','Structural Framing':'Balok',Planting:'Tanaman',Roofs:'Atap',Pipes:'Pipa',Ducts:'Saluran udara',Equipment:'Peralatan',Foundations:'Pondasi',Coverings:'Pelapis'};
const D={Columns:'STR','Structural Framing':'STR',Floors:'STR',Foundations:'STR','Plumbing Fixtures':'MEP',Pipes:'MEP',Ducts:'MEP',Equipment:'MEP',Furniture:'INT',Casework:'INT',Planting:'LAN'};
export const discOf=c=>D[c]||'ARS';
export const catName=c=>CAT[c]||c;

function finish(m){
  for(const e of m.els){const b=[1e9,1e9,1e9,-1e9,-1e9,-1e9];
    for(const p of e.p)for(let i=p.v0*3,z=(p.v0+p.vc)*3;i<z;i+=3)for(let k=0;k<3;k++){const v=m.pos[i+k];if(v<b[k])b[k]=v;if(v>b[k+3])b[k+3]=v}
    e.b=b;if(e.c=='Planting')e.v=null;e.d=discOf(e.c);e.model=m}
  m.els=m.els.filter(e=>e.b[0]<1e8);return m}

export function decode(j,buf){
  const q=new Uint16Array(buf,0,j.nv*3),i16=new Uint16Array(buf,j.nv*6,j.ni),e16=new Uint16Array(buf,j.nv*6+j.ni*2,j.ne);
  const pos=new Float32Array(j.nv*3);for(let i=0;i<pos.length;i++)pos[i]=j.mn[i%3]+q[i]/65535*(j.mx[i%3]-j.mn[i%3]);
  const idx=new Uint32Array(j.ni),edg=new Uint32Array(j.ne);let v=0,o=0,g=0;
  const els=j.els.map(r=>({g:r[0],c:j.cats[r[1]],t:j.types[r[2]],id:r[3],s:r[4],a:r[5],v:r[6],n:r[8]||'',q:r[9]||null,p:r[7].map(([m,vc,ic,ec])=>{
    const p={m,v0:v,vc,i0:o,ic,e0:g,ec};for(let k=0;k<ic;k++)idx[o+k]=i16[o+k]+v;for(let k=0;k<ec;k++)edg[g+k]=e16[g+k]+v;v+=vc;o+=ic;g+=ec;return p})}));
  return finish({id:j.id||'seed',name:j.name,org:j.org||null,pos,idx,edg,mats:j.mats,levels:j.levels,elev:j.elev,pk:j.pk||null,pv:j.pv||null,els})}

// ---- Impor IFC (web-ifc, berjalan di browser) ----
const T2C={IFCWALL:'Walls',IFCWALLSTANDARDCASE:'Walls',IFCSLAB:'Floors',IFCWINDOW:'Windows',IFCDOOR:'Doors',IFCSTAIR:'Stairs',IFCSTAIRFLIGHT:'Stairs',IFCRAILING:'Railings',IFCMEMBER:'Curtain Wall Mullions',IFCPLATE:'Curtain Panels',IFCCOLUMN:'Columns',IFCBEAM:'Structural Framing',IFCFURNITURE:'Furniture',IFCFURNISHINGELEMENT:'Furniture',IFCSANITARYTERMINAL:'Plumbing Fixtures',IFCCOVERING:'Ceilings',IFCROOF:'Roofs',IFCFOOTING:'Foundations',IFCPILE:'Foundations',IFCPIPESEGMENT:'Pipes',IFCPIPEFITTING:'Pipes',IFCFLOWSEGMENT:'Pipes',IFCFLOWFITTING:'Pipes',IFCDUCTSEGMENT:'Ducts',IFCDUCTFITTING:'Ducts',IFCFLOWTERMINAL:'Plumbing Fixtures',IFCGEOGRAPHICELEMENT:'Planting'};
let api;
async function ifcApi(){if(api)return api;
  if(!self.WebIFC)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='vendor/web-ifc-api-iife.js';s.onload=ok;s.onerror=()=>no(Error('Pembaca IFC gagal dimuat'));document.head.append(s)});
  const a=new self.WebIFC.IfcAPI();await a.Init(f=>new URL('vendor/'+f,document.baseURI).href,true);return api=a}
export async function importIFC(bytes,name,id,say=()=>{}){
  say('Memuat pembaca IFC');const a=await ifcApi(),W=self.WebIFC;await new Promise(r=>setTimeout(r,30));
  say('Membaca '+name);await new Promise(r=>setTimeout(r,30));
  const h=a.OpenModel(bytes,{COORDINATE_TO_ORIGIN:false});if(h<0)throw Error('File ini bukan IFC yang bisa dibaca');
  try{
    const val=x=>x&&typeof x=='object'&&'value'in x?x.value:x,ids=t=>{const v=a.GetLineIDsWithType(h,t),o=[];for(let i=0;i<v.size();i++)o.push(v.get(i));return o};
    let u=1;try{const sc=a.GetLine(h,ids(W.IFCSIUNIT).find(i=>val(a.GetLine(h,i).UnitType)=='LENGTHUNIT'));u=val(sc.Prefix)=='MILLI'?.001:val(sc.Prefix)=='CENTI'?.01:1}catch{}
    const st=ids(W.IFCBUILDINGSTOREY).map(i=>{const l=a.GetLine(h,i);return{i,n:val(l.Name)||'Level',e:(+val(l.Elevation)||0)*u}}).sort((x,y)=>x.e-y.e);
    const so=new Map;for(const r of ids(W.IFCRELCONTAINEDINSPATIALSTRUCTURE)){const l=a.GetLine(h,r),k=st.findIndex(s=>s.i==val(l.RelatingStructure));if(k>=0)for(const e of l.RelatedElements)so.set(val(e),k)}
    const pr=await import('./props.js'),sty=pr.styles(a,h,W,ids,val),pos=[],idx=[],mats=[],mk=new Map,els=[];let n=0;
    a.StreamAllMeshes(h,f=>{const el={x:f.expressID,p:[]};
      for(let i=0;i<f.geometries.size();i++){const g=f.geometries.get(i),G=a.GetGeometry(h,g.geometryExpressID),V=a.GetVertexArray(G.GetVertexData(),G.GetVertexDataSize()),I=a.GetIndexArray(G.GetIndexData(),G.GetIndexDataSize()),M=g.flatTransformation,c=g.color;
        const sn=sty.get(g.geometryExpressID)||'IFC',key=[c.x,c.y,c.z,c.w].map(x=>x.toFixed(2)).join()+sn;if(!mk.has(key)){mk.set(key,mats.length);mats.push([sn,Math.round(c.x*255),Math.round(c.y*255),Math.round(c.z*255),c.w])}
        const v0=pos.length/3,i0=idx.length;
        for(let k=0;k<V.length;k+=6){const x=V[k],y=V[k+1],z=V[k+2],X=M[0]*x+M[4]*y+M[8]*z+M[12],Y=M[1]*x+M[5]*y+M[9]*z+M[13],Z=M[2]*x+M[6]*y+M[10]*z+M[14];pos.push(X,-Z,Y)}
        for(const k of I)idx.push(k+v0);el.p.push({m:mk.get(key),v0,vc:V.length/6,i0,ic:I.length,e0:0,ec:0});G.delete()}
      if(el.p.length)els.push(el);if(++n%400==0)say(n+' elemen dibaca')});
    if(!els.length)throw Error('File IFC terbaca, tetapi tidak berisi geometri');
    for(const e of els){const l=a.GetLine(h,e.x),t=a.GetNameFromTypeCode(a.GetLineType(h,e.x)).toUpperCase();e.t=t;e.g=val(l.GlobalId);e.n=val(l.Name)||'';e.id=val(l.Tag)||e.x;const ot=val(l.ObjectType);e.c=ot&&CAT[ot]?ot:T2C[t]||'Generic Models';if(ot&&!CAT[ot])e.ot=ot;e.s=so.get(e.x)??-1}
    say('Membaca properti');await new Promise(r=>setTimeout(r,20));const PR=pr.readProps(a,h,W,ids,val,els);
    // koordinat peta (ratusan kilometer) digeser mendekati nol supaya presisi gambarnya tidak hilang
    let org=null;{const mn=[1e12,1e12],mx=[-1e12,-1e12];for(let i=0;i<pos.length;i+=3)for(let k=0;k<2;k++){if(pos[i+k]<mn[k])mn[k]=pos[i+k];if(pos[i+k]>mx[k])mx[k]=pos[i+k]}const c=[0,1].map(k=>(mn[k]+mx[k])/2);if(Math.hypot(...c)>5000){org=[Math.round(c[0]),Math.round(c[1]),0];for(let i=0;i<pos.length;i+=3){pos[i]-=org[0];pos[i+1]-=org[1]}}}
    say('Merapikan geometri');await new Promise(r=>setTimeout(r,20));
    const F=await import('./fed.js'),m=finish(F.tidy({id,name,org,pos:Float32Array.from(pos),idx:Uint32Array.from(idx),edg:new Uint32Array(0),mats,...PR,levels:st.length?st.map(s=>s.n):['Level 1'],elev:st.length?st.map(s=>s.e):[0],els}));
    for(const e of m.els){if(e.s<0){e.s=0;m.elev.forEach((z,k)=>{if(e.b[2]>=z-.3)e.s=k})}const q=quant(m,e);e.a=q.a;e.v=e.c=='Planting'?null:q.v}
    return F.lite(m)}
  finally{a.CloseModel(h)}}

// Luas permukaan dan volume. Arah hadap segitiga di file IFC sering tidak seragam, jadi volume tidak boleh dihitung dari tanda segitiga apa adanya:
// arah tiap segitiga diseragamkan dulu lewat rusuk yang dipakai bersama. Bila rusuknya rumit, volumenya dijumlahkan dari luas irisan mendatar.
export function quant(m,e){let a=0,v=0,ok=true;const P=m.pos,I=m.idx;
  for(const p of e.p)for(let i=p.i0;i<p.i0+p.ic;i+=3){const A=I[i]*3,B=I[i+1]*3,C=I[i+2]*3,ux=P[B]-P[A],uy=P[B+1]-P[A+1],uz=P[B+2]-P[A+2],wx=P[C]-P[A],wy=P[C+1]-P[A+1],wz=P[C+2]-P[A+2];a+=Math.hypot(uy*wz-uz*wy,uz*wx-ux*wz,ux*wy-uy*wx)/2}
  // bagian yang terbuka dicoba digabung, misalnya kotak yang satu sisinya bermaterial lain; permukaan datar (cat, pelapis) tidak bervolume
  const op=[];let cl=0;for(const p of e.p){if(!p.ic)continue;const q=solid(P,I,[p]);if(q==null)op.push(p);else{v+=q;cl++}}
  if(op.length){const q=op.length>1?solid(P,I,op):null;if(q!=null)v+=q;else if(!cl||!op.every(p=>flat(P,I,p)))ok=false}
  const o=e.b,box=(o[3]-o[0])*(o[4]-o[1])*(o[5]-o[2]);return{a,v:ok&&v>1e-6&&v<=box*1.01*Math.max(1,e.p.length)?v:null}}
const flat=(P,I,p)=>[0,1,2].some(k=>{let a=1e9,b=-1e9;for(let i=p.i0;i<p.i0+p.ic;i++){const x=P[I[i]*3+k];if(x<a)a=x;if(x>b)b=x}return b-a<2e-3});
export function solid(P,I,R,way){const id=new Map,X=[],T=[];
  for(const{i0,ic}of R)for(let i=i0;i<i0+ic;i+=3){const t=[0,1,2].map(k=>{const s=I[i+k]*3,q=Math.round(P[s]*5e3)+','+Math.round(P[s+1]*5e3)+','+Math.round(P[s+2]*5e3);let n=id.get(q);if(n==null){n=X.length;id.set(q,n);X.push([P[s],P[s+1],P[s+2]])}return n});if(t[0]!=t[1]&&t[1]!=t[2]&&t[0]!=t[2])T.push(t)}
  if(T.length<4)return null;const N=X.length,E=new Map;T.forEach((t,i)=>{for(let k=0;k<3;k++){const a=t[k],b=t[(k+1)%3],q=a<b?a*N+b:b*N+a;(E.get(q)||E.set(q,[]).get(q)).push(i*2+(a<b?0:1))}});
  let two=true;for(const L of E.values()){if(L.length!=2){two=false;break}}
  if(two&&way!=2){const f=new Int8Array(T.length),o=X[T[0][0]],vol=t=>{const[a,b,c]=t.map(n=>X[n].map((x,k)=>x-o[k]));return(a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6},C=[];let good=true;
    for(let s=0;s<T.length&&good;s++){if(f[s])continue;f[s]=1;const Q=[s],b=[1e9,1e9,1e9,-1e9,-1e9,-1e9];let v=0;while(Q.length&&good){const i=Q.pop(),t=T[i];v+=f[i]*vol(t);for(const n of t)for(let k=0;k<3;k++){b[k]=Math.min(b[k],X[n][k]);b[k+3]=Math.max(b[k+3],X[n][k])}
        for(let k=0;k<3;k++){const x=t[k],y=t[(k+1)%3],L=E.get(x<y?x*N+y:y*N+x),me=L.find(q=>q>>1==i),ot=L.find(q=>q!=me);const j=ot>>1,w=(me&1)==(ot&1)?-f[i]:f[i];if(!f[j]){f[j]=w;Q.push(j)}else if(f[j]!=w)good=false}}C.push({v:Math.abs(v),b})}
    if(good&&!C.some(a=>C.some(b=>a!=b&&[0,1,2].every(k=>a.b[k]>b.b[k]-1e-4&&a.b[k+3]<b.b[k+3]+1e-4))))return C.reduce((s,c)=>s+c.v,0)}
  // cadangan: jumlah luas irisan, dua sampel per lapis (tepat untuk badan bersisi datar)
  const Z=[...new Set(X.map(p=>+p[2].toFixed(4)))].sort((a,b)=>a-b);if(Z.length>300||Z.length*T.length>4e5)return null;let v=0;const h=.5/Math.sqrt(3);
  for(let i=1;i<Z.length;i++){const d=Z[i]-Z[i-1];if(d<4e-4)continue;for(const u of[.5-h,.5+h]){const s=sliceArea(X,T,Z[i-1]+d*u);if(s==null)return null;v+=s*d/2}}return v}
function sliceArea(X,T,z){const S=[];for(const t of T){const q=[];for(let k=0;k<3;k++){let a=X[t[k]],b=X[t[(k+1)%3]];if(a[2]>=z==b[2]>=z)continue;if(a[2]>b[2])[a,b]=[b,a];const u=(z-a[2])/(b[2]-a[2]);q.push([a[0]+u*(b[0]-a[0]),a[1]+u*(b[1]-a[1])])}if(q.length==2)S.push(q)}
  const R=rings(S);if(R.open)return null;return ringArea(R.L)}
// rangkai ruas menjadi lingkaran tertutup
export function rings(S){const C=new Map,M=[],L=[],eps=6e-4;let open=0;
  // ujung yang berjarak di bawah 0,6 mm dianggap satu titik
  const id=p=>{const x=Math.floor(p[0]/eps),y=Math.floor(p[1]/eps);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const n of C.get((x+a)+','+(y+b))||[])if(Math.hypot(M[n].p[0]-p[0],M[n].p[1]-p[1])<eps)return n;const k=x+','+y;(C.get(k)||C.set(k,[]).get(k)).push(M.length);M.push({p,e:[]});return M.length-1};
  const G=[];for(const s of S){const a=id(s[0]),b=id(s[1]);if(a!=b){M[a].e.push(G.length);M[b].e.push(G.length);G.push([a,b])}}const used=new Uint8Array(G.length);
  for(let i=0;i<G.length;i++){if(used[i])continue;used[i]=1;const st=G[i][0],q=[M[st].p];let at=G[i][1];for(;;){if(at==st){if(q.length>2)L.push(q);break}q.push(M[at].p);const j=M[at].e.find(x=>!used[x]);if(j==null){open++;break}used[j]=1;at=G[j][0]==at?G[j][1]:G[j][0]}}
  return{L,open}}
export const ringOf=L=>{let s=0;for(let i=0,j=L.length-1;i<L.length;j=i++)s+=L[j][0]*L[i][1]-L[i][0]*L[j][1];return s/2};
const inRing=(p,L)=>{let c=false;for(let i=0,j=L.length-1;i<L.length;j=i++){const a=L[i],b=L[j];if(a[1]>p[1]!=b[1]>p[1]&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
// kedalaman tiap lingkaran: genap berarti isi, ganjil berarti lubang di dalam lingkaran induknya
export function nest(L){const R=L.map(q=>({q,a:Math.abs(ringOf(q)),d:0,h:[]})).filter(r=>r.a>2e-6).sort((a,b)=>b.a-a.a);R.forEach((r,i)=>{const p=r.q[0],n=r.q[1],t=[(p[0]+n[0])/2,(p[1]+n[1])/2];for(let j=i-1;j>=0;j--)if(inRing(t,R[j].q)){r.up=R[j];r.d=R[j].d+1;break}if(r.d%2)r.up.h.push(r.q)});return R}
const ringArea=L=>nest(L).reduce((s,r)=>s+(r.d%2?-r.a:r.a),0);

// ---- Potongan denah: garis tempat bidang z memotong segitiga ----
export function slice(m,e,z){const out=[],P=m.pos;if(e.b[2]>z||e.b[5]<z)return out;
  for(const p of e.p)for(let i=p.i0;i<p.i0+p.ic;i+=3){let q=[];for(let k=0;k<3;k++){const a=m.idx[i+k]*3,b=m.idx[i+(k+1)%3]*3,za=P[a+2]-z,zb=P[b+2]-z;if(za>0!=zb>0){const t=za/(za-zb);q.push(P[a]+t*(P[b]-P[a]),P[a+1]+t*(P[b+1]-P[a+1]))}}if(q.length==4)out.push(q)}
  return out}

// ---- Clash: kotak batas dulu, lalu uji segitiga lawan segitiga ----
const sub=(P,a,b)=>[P[a]-P[b],P[a+1]-P[b+1],P[a+2]-P[b+2]],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function segTri(P,s,t,Q,T,eps){const a=T[0],u=sub(Q,T[1],a),w=sub(Q,T[2],a),d=[P[t]-P[s],P[t+1]-P[s+1],P[t+2]-P[s+2]],h=cross(d,w),f=dot(u,h);if(Math.abs(f)<1e-9)return null;
  const o=[P[s]-Q[a],P[s+1]-Q[a+1],P[s+2]-Q[a+2]],U=dot(o,h)/f;if(U<0||U>1)return null;const q=cross(o,u),V=dot(d,q)/f;if(V<0||U+V>1)return null;const L=Math.hypot(...d),k=dot(w,q)/f;if(k*L<eps||(1-k)*L<eps)return null;return[P[s]+k*d[0],P[s+1]+k*d[1],P[s+2]+k*d[2]]}
function tris(m,e,b){const o=[],P=m.pos;for(const p of e.p)for(let i=p.i0;i<p.i0+p.ic;i+=3){const t=[m.idx[i]*3,m.idx[i+1]*3,m.idx[i+2]*3];let ok=1;for(let k=0;k<3&&ok;k++){const x=P[t[0]+k],y=P[t[1]+k],z=P[t[2]+k];if(Math.min(x,y,z)>b[k+3]||Math.max(x,y,z)<b[k])ok=0}if(ok)o.push(t)}return o}
export function clash(A,B,tol=.01,max=1e9){const out=[],seen=new Set;
  for(const a of A)for(const b of B){if(a===b)continue;if(out.length>=max)return out.sort((p,q)=>q.d-p.d);const x=a.b,y=b.b;if(x[0]>y[3]-tol||y[0]>x[3]-tol||x[1]>y[4]-tol||y[1]>x[4]-tol||x[2]>y[5]-tol||y[2]>x[5]-tol)continue;
    const key=a.g<b.g?a.g+b.g:b.g+a.g;if(seen.has(key))continue;seen.add(key);
    const o=[0,1,2].map(k=>Math.max(x[k],y[k])).concat([3,4,5].map(k=>Math.min(x[k],y[k])));const S=tris(a.model,a,o),T=tris(b.model,b,o);if(!S.length||!T.length)continue;
    let hit=0,c=[0,0,0];const add=q=>{if(q){hit++;c=c.map((v,k)=>v+q[k])}};const pa=a.model.pos,pb=b.model.pos;
    loop:for(const s of S)for(const t of T){for(let k=0;k<3;k++){add(segTri(pa,s[k],s[(k+1)%3],pb,t,tol));add(segTri(pb,t[k],t[(k+1)%3],pa,s,tol))}if(hit>60)break loop}
    if(hit>1)out.push({a,b,pt:c.map(v=>v/hit),d:Math.min(o[3]-o[0],o[4]-o[1],o[5]-o[2])})}
  return out.sort((p,q)=>q.d-p.d)}

// cari tempat kosong untuk label w x h di sekitar (x, y); B berisi kotak yang sudah terpakai
export function spot(B,x,y,w,h){const s=h+3;for(const[a,b]of[[0,0],[0,-s],[0,s],[0,-2*s],[0,2*s],[w/2+18,-s],[-w/2-18,-s],[w/2+18,s],[-w/2-18,s],[0,-3*s],[0,3*s]]){const l=x+a-w/2,t=y+b-h/2;if(B.every(q=>l>=q[2]||l+w<=q[0]||t>=q[3]||t+h<=q[1])){B.push([l,t,l+w,t+h]);return[x+a,y+b]}}return null}
