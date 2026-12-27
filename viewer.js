// Penampil 3D: satu kanvas, dirender hanya saat ada perubahan.
import * as T from './vendor/three.module.min.js';
import {OrbitControls} from './vendor/OrbitControls.js';
import {DISC,spot} from './model.js';
import {cut} from './section.js';
import {MC} from './fed.js';
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const LV=['#7a2f28','#b8442c','#d98236','#c9a227','#5d8f4e','#2f7f93','#2450d6','#5b3fa0','#8c3b7a'];
const lin=c=>Math.pow(c,2.2);
// kubus pandang: tiap sisi punya sumbu kanan, bawah, dan arah hadap
const FACE={depan:[[1,0,0],[0,0,-1],[0,-1,0]],belakang:[[-1,0,0],[0,0,-1],[0,1,0]],kanan:[[0,1,0],[0,0,-1],[1,0,0]],kiri:[[0,-1,0],[0,0,-1],[-1,0,0]],atas:[[1,0,0],[0,-1,0],[0,0,1]],bawah:[[1,0,0],[0,1,0],[0,0,-1]]},HALF=30;
const zone=d=>[['','depan','belakang'].at(d[1]<0?1:d[1]>0?2:0),['','kiri','kanan'].at(d[0]<0?1:d[0]>0?2:0),['','atas','bawah'].at(d[2]>0?1:d[2]<0?2:0)].filter(Boolean).join(' ');
const polar=o=>{const r=o.length()||1,h=Math.hypot(o.x,o.y);return[r,Math.acos(Math.max(-1,Math.min(1,o.z/r))),h<1e-9?-Math.PI/2:Math.atan2(o.y,o.x)]},unpolar=(r,p,t)=>new T.Vector3(r*Math.sin(p)*Math.cos(t),r*Math.sin(p)*Math.sin(t),r*Math.cos(p));
export class Viewer{
  constructor(box){this.box=box;box.replaceChildren();const r=this.r=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});r.setPixelRatio(Math.min(devicePixelRatio,2));r.localClippingEnabled=true;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.shadowMap.autoUpdate=false;
    box.append(r.domElement);r.domElement.tabIndex=0;r.domElement.setAttribute('aria-label','Model 3D. Seret untuk memutar, gulir untuk memperbesar.');
    this.ov=document.createElement('div');this.ov.className='ov';box.append(this.ov);this.ov.addEventListener('pointerdown',e=>{const h=e.target.closest('[data-sb]');h?this.sbDrag(e,h.dataset.sb):this.onov?.(e)});this.sbox=null;this.fill=true;this.caps=[];this.anchor=this.flat=this.extra=null;
    this.sc=new T.Scene;this.cam=new T.PerspectiveCamera(42,1,.1,900);this.cam.up.set(0,0,1);
    this.ctl=new OrbitControls(this.cam,r.domElement);this.ctl.addEventListener('change',()=>this.draw());this.ctl.maxDistance=400;
    this.sc.add(new T.HemisphereLight(0xf2f6ff,0x8a7a70,1.9));const fill=new T.DirectionalLight(0xbcd0ff,.75);fill.position.set(60,40,25);this.sc.add(fill);const s=this.sun=new T.DirectionalLight(0xffeeda,2.7);s.castShadow=true;s.shadow.mapSize.set(2048,2048);s.shadow.bias=-.0012;this.sc.add(s,s.target);
    this.planes={};this.hidden=new Set;this.sel=new Set;this.tint=new Map;this.mode='bahan';this.xray=false;this.pins=[];this.meas=[];this.tool='pilih';this.models=[];
    r.domElement.addEventListener('pointermove',e=>this.hover(e));r.domElement.addEventListener('pointerleave',()=>{if(this.hv){this.hv=null;this.draw()}});
    let d;r.domElement.addEventListener('pointerdown',e=>{d=[e.clientX,e.clientY,e.button];this.spinning=false;cancelAnimationFrame(this.tw)});r.domElement.addEventListener('wheel',()=>{this.spinning=false;cancelAnimationFrame(this.tw)},{passive:true});
    r.domElement.addEventListener('pointerup',e=>{if(d&&!d[2]&&Math.hypot(e.clientX-d[0],e.clientY-d[1])<5)this.tap(e)});
    this.ro=new ResizeObserver(()=>this.size());this.ro.observe(box)}
  film(on){this.fix=on?[1280,720]:null;this.r.setPixelRatio(on?1.5:Math.min(devicePixelRatio,2));this.box.classList.toggle('film',!!on);this.size();if(on)this.r.render(this.sc,this.cam)}
  size(){const[w,h]=this.fix||[this.box.clientWidth,this.box.clientHeight];if(!w||!h)return;this.r.setSize(w,h,false);this.cam.aspect=w/h;this.cam.updateProjectionMatrix();this.draw()}
  bg(c){this.bgc=c;this.draw()}
  // tanah: bayangan kontak dan grid survei, supaya gedung terasa berdiri
  ground(){const b=this.bb;if(this.gnd){this.sc.remove(this.gnd);this.gnd.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})}if(b[0]>b[3])return;const g=this.gnd=new T.Group,w=Math.ceil(Math.max(b[3]-b[0],b[4]-b[1])*1.9/5)*5,cx=(b[0]+b[3])/2,cy=(b[1]+b[4])/2,z=b[2]-.15;
    const sh=new T.Mesh(new T.PlaneGeometry(w,w),new T.ShadowMaterial({opacity:.34}));sh.position.set(cx,cy,z);sh.receiveShadow=true;g.add(sh);
    const gr=new T.GridHelper(w,w/5,0x8d9ac0,0x8d9ac0);gr.rotation.x=Math.PI/2;gr.position.set(cx,cy,z-.02);gr.material.transparent=true;gr.material.opacity=.2;gr.material.depthWrite=false;g.add(gr);this.sc.add(g)}
  // kotak batas gedungnya saja, tanpa tapak dan tanaman
  core(){const b=[1e9,1e9,1e9,-1e9,-1e9,-1e9];for(const e of this.els){if(e.c=='Planting'||e.c=='Floors')continue;for(let k=0;k<3;k++){b[k]=Math.min(b[k],e.b[k]);b[k+3]=Math.max(b[k+3],e.b[k+3])}}return b[0]>b[3]?this.bb:b}
  still(){return matchMedia('(prefers-reduced-motion:reduce)').matches}
  spin(){if(this.spinning||this.still())return;this.spinning=true;let t=performance.now();const step=now=>{if(!this.spinning)return;const dt=Math.min(.1,(now-t)/1000);t=now;if(this.box.isConnected&&!document.hidden){const o=this.cam.position.clone().sub(this.ctl.target).applyAxisAngle(new T.Vector3(0,0,1),dt*.07);this.cam.position.copy(this.ctl.target).add(o);this.ctl.update();this.draw()}requestAnimationFrame(step)};requestAnimationFrame(step)}
  stop(){this.spinning=false;clearInterval(this.rv);this.rv=0}
  // gedung terbangun lantai demi lantai
  rise(done){clearInterval(this.rv);if(this.still())return done?.();const n=Math.max(...this.els.map(e=>e.s))+1;let k=0;const show=()=>{this.hidden=new Set(this.els.filter(e=>e.s>k&&e.c!='Planting').map(e=>e.g));this.build();k++};show();
    this.rv=setInterval(()=>{if(k>=n){clearInterval(this.rv);this.rv=0;this.hidden=new Set;this.build();done?.();return}show()},260)}
  setModels(ms){this.models=ms;this.els=ms.flatMap(m=>m.vis||m.els);this.by=new Map(this.els.map(e=>[e.g,e]));
    for(const o of this.parts||[]){this.sc.remove(o);o.geometry.dispose();o.material.dispose()}
    let nv=0;for(const m of ms){m.off=nv;nv+=m.pos.length/3}const pos=new Float32Array(nv*3),col=this.col=new Uint8Array(nv*3);for(const m of ms)pos.set(m.pos,m.off*3);
    const P=new T.BufferAttribute(pos,3),C=this.ca=new T.BufferAttribute(col,3,true);const geo=()=>{const g=new T.BufferGeometry;g.setAttribute('position',P);g.setAttribute('color',C);return g};
    const mat=o=>new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.85,metalness:0,side:T.DoubleSide,...o});
    this.op=new T.Mesh(geo(),mat({polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1}));this.op.castShadow=this.op.receiveShadow=true;
    this.gl=new T.Mesh(geo(),mat({transparent:true,opacity:.34,depthWrite:false,roughness:.15}));
    this.ln=new T.LineSegments(geo(),new T.LineBasicMaterial({color:0x221a18,transparent:true,opacity:.42}));
    this.hi=new T.Mesh(geo(),mat({polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));this.hi.renderOrder=3;
    // bayangan elemen terpilih yang tembus dinding, hanya di Edit model
    this.hx=new T.Mesh(geo(),new T.MeshBasicMaterial({color:0xff8a1f,transparent:true,opacity:.3,depthTest:false,depthWrite:false}));this.hx.renderOrder=4;
    this.parts=[this.op,this.gl,this.ln,this.hi,this.hx];for(const o of this.parts){o.frustumCulled=false;this.sc.add(o)}
    const b=this.bb=[1e9,1e9,1e9,-1e9,-1e9,-1e9];queueMicrotask(()=>{this.ground();this.draw(1)});for(const e of this.els){if(e.c=='Planting')continue;for(let k=0;k<3;k++){b[k]=Math.min(b[k],e.b[k]);b[k+3]=Math.max(b[k+3],e.b[k+3])}}
    this.hidden=new Set([...this.hidden].filter(g=>this.by.has(g)));this.paint();this.build();const c=this.ctr(),R=this.rad();this.sun.position.set(c[0]-R*.9,c[1]-R*1.3,c[2]+R*1.5);this.sun.target.position.set(...c);const s=this.sun.shadow.camera;s.left=s.bottom=-R*1.15;s.right=s.top=R*1.15;s.far=R*5;s.updateProjectionMatrix();if(!this.placed)this.view('iso')}
  ctr(b=this.bb){return[0,1,2].map(k=>(b[k]+b[k+3])/2)}
  rad(b=this.bb){return Math.hypot(b[3]-b[0],b[4]-b[1],b[5]-b[2])/2||1}
  colorOf(e,p){const t=this.tint.get(e.g);if(t)return hex(t);if(this.sel.has(e.g)&&!this.keep)return hex('#ff8a1f');
    if(this.mode=='disiplin')return hex(DISC[e.d][1]);if(this.mode=='level')return hex(LV[e.s%LV.length]);const m=e.model.mats[p.m],k=[m[1]/255,m[2]/255,m[3]/255];if(this.mode=='model'&&(this.order||[]).length>1){const h=hex(MC[this.mix(e.model.id)%MC.length]),g=.3*k[0]+.59*k[1]+.11*k[2];return h.map((x,i)=>x*(.55+.6*g)+(k[i]-g)*.12).map(x=>Math.max(0,Math.min(1,x)))}return k}
  simulate(h,t,a){const L=this.els.filter(e=>(this.tint.get(e.g)||'')!=(t.get(e.g)||'')||this.sel0);this.hidden=h;this.tint=t;this.simA=a;this.sel0=false;this.paint(L);this.build()}
  paint(L=this.els){if(this.sel.size)this.sel0=true;for(const e of L)for(const p of e.p){const c=this.colorOf(e,p).map(x=>Math.round(lin(x)*255)),o=(p.v0+e.model.off)*3;for(let i=0;i<p.vc*3;i++)this.col[o+i]=c[i%3]}this.ca.needsUpdate=true}
  build(){const op=[],gl=[],ln=[],hi=[];let no=0,ng=0,nl=0,nh=0;const strong=e=>this.sel.has(e.g)||this.tint.has(e.g);
    for(const e of this.els){if(this.hidden.has(e.g))continue;for(const p of e.p){const r=[e.model,p];if(strong(e)){hi.push(r);nh+=p.ic}else if(e.model.mats[p.m][4]<.6){gl.push(r);ng+=p.ic}else{op.push(r);no+=p.ic}ln.push(r);nl+=p.ec}}
    const pack=(L,n,a,i0,ic)=>{const o=new Uint32Array(n);let k=0;for(const[m,p]of L){const s=m[a],f=m.off;for(let i=p[i0],z=i+p[ic];i<z;i++)o[k++]=s[i]+f}return new T.BufferAttribute(o,1)};
    this.op.geometry.setIndex(pack(op,no,'idx','i0','ic'));this.gl.geometry.setIndex(pack(gl,ng,'idx','i0','ic'));this.hi.geometry.setIndex(pack(hi,nh,'idx','i0','ic'));this.ln.geometry.setIndex(pack(ln,nl,'edg','e0','ec'));
    const tr=this.through?this.els.filter(e=>this.sel.has(e.g)&&!this.hidden.has(e.g)).flatMap(e=>e.p.map(p=>[e.model,p])):[];this.hx.geometry.setIndex(pack(tr,tr.reduce((s,q)=>s+q[1].ic,0),'idx','i0','ic'));this.hx.visible=tr.length>0;
    const m=this.op.material;m.transparent=this.xray;m.opacity=this.xray?.07:1;m.depthWrite=!this.xray;m.needsUpdate=true;const h=this.hi.material;h.transparent=this.glassy||this.xray||this.simA>0&&this.simA<1;h.opacity=this.glassy?.5:this.simA||1;h.depthWrite=!this.glassy;h.needsUpdate=true;this.gl.material.opacity=this.xray?.04:.34;this.ln.material.opacity=this.xray?.07:.42;this.op.castShadow=!this.xray;
    this.clip();this.draw(1)}
  refresh(){this.paint();this.build()}
  clip(){const L=[];for(const a of'xyz'){const p=this.planes[a];if(!p)continue;const n=new T.Vector3;n[a]=p.flip?1:-1;L.push(new T.Plane(n,p.flip?-p.v:p.v))}
    if(this.sbox)for(let k=0;k<3;k++)for(const s of[1,-1]){const{n,w}=this.side(k,s);L.push(new T.Plane(new T.Vector3(...n).negate(),w))}
    this.cl=L;for(const o of this.parts||[]){o.material.clippingPlanes=L;o.material.clipShadows=true}this.capOld=true}
  // ---- section box: pusat c, setengah ukuran h, diputar sebesar a pada sumbu tegak
  axis(k,a=this.sbox.a){return k==0?[Math.cos(a),Math.sin(a),0]:k==1?[-Math.sin(a),Math.cos(a),0]:[0,0,1]}
  side(k,s){const b=this.sbox,n=this.axis(k).map(x=>x*s);return{n,w:n.reduce((q,x,i)=>q+x*b.c[i],0)+b.h[k]}}
  // urutan model di gabungan, menentukan warnanya
  mix(id){return Math.max(0,(this.order||[]).indexOf(id))}
  setBox(b){this.sbox=b;this.clip();this.draw(1)}
  // sisi k (0 X, 1 Y, 2 Z) ke arah s dipindah ke jarak t sepanjang sumbunya
  range(k){const b=this.sbox,q=this.axis(k).reduce((s,x,i)=>s+x*b.c[i],0);return[q-b.h[k],q+b.h[k]]}
  setSide(k,s,t){const b=this.sbox,r=this.range(k),x=this.axis(k);if(s>0)r[1]=Math.max(t,r[0]+.1);else r[0]=Math.min(t,r[1]-.1);const m=(r[0]+r[1])/2,q=x.reduce((z,y,i)=>z+y*b.c[i],0);b.h[k]=(r[1]-r[0])/2;b.c=b.c.map((c,i)=>c+x[i]*(m-q))}
  // rentang seluruh model di sepanjang sumbu kotak
  span(k){const b=this.bb,x=this.axis(k),L=[];for(let i=0;i<8;i++)L.push(x[0]*b[i&1?3:0]+x[1]*b[i&2?4:1]+x[2]*b[i&4?5:2]);return[Math.min(...L)-.3,Math.max(...L)+.3]}
  sbb(){const b=this.sbox,o=[1e9,1e9,1e9,-1e9,-1e9,-1e9];for(const p of this.corners())for(let k=0;k<3;k++){o[k]=Math.min(o[k],p[k]);o[k+3]=Math.max(o[k+3],p[k])}const m=this.bb;for(let k=0;k<3;k++){o[k]=Math.max(o[k],m[k]);o[k+3]=Math.min(o[k+3],m[k+3])}return o[0]<o[3]&&o[1]<o[4]&&o[2]<o[5]?o:m}
  corners(){const b=this.sbox,x=[0,1,2].map(k=>this.axis(k));return[...Array(8)].map((_,i)=>[0,1,2].map(q=>b.c[q]+[0,1,2].reduce((s,k)=>s+x[k][q]*b.h[k]*(i>>k&1?1:-1),0)))}
  sbView(){const b=this.sbox,C=this.corners().map(p=>this.scr(p)),eye=this.cam.position.toArray(),AX=['#d92d20','#15803d','#2563eb'],d=this.sbd;let g='',t='';const face=(k,s)=>{const{n,w}=this.side(k,s);return n.reduce((q,x,i)=>q+x*eye[i],0)>w};
    for(let k=0;k<3;k++)for(let i=0;i<8;i++){if(i>>k&1)continue;const p=C[i],q=C[i|1<<k];if(p[2]>1||q[2]>1)continue;const o=[0,1,2].filter(x=>x!=k),f=o.some(x=>face(x,i>>x&1?1:-1));g+=`<path class="bx ${f?'':'bk'}" d="M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${q[0].toFixed(1)} ${q[1].toFixed(1)}"/>`}
    const arrow=(id,c,n,col,dim)=>{const s=this.scr(c);if(s[2]>1)return;const e=this.scr(c.map((x,i)=>x+n[i]*this.wpx(c)*52)),x=e[0]-s[0],y=e[1]-s[1],l=Math.hypot(x,y);if(l<9&&!d)return;const a=x/(l||1),u=y/(l||1),X=e[0],Y=e[1];g+=`<g data-sb="${id}" class="${dim?'dim':''}" style="--c:${col}"><path class="t" d="M${s[0]} ${s[1]}L${X+a*8} ${Y+u*8}"/><circle class="a" cx="${s[0]}" cy="${s[1]}" r="4.5"/><path class="w" d="M${s[0]} ${s[1]}L${X} ${Y}"/><path class="l" d="M${s[0]} ${s[1]}L${X} ${Y}"/><path class="a" d="M${X+a*10} ${Y+u*10}L${X-u*7} ${Y+a*7}L${X+u*7} ${Y-a*7}Z"/></g>`};
    if(b.move)for(let k=0;k<3;k++){if(!d||d.id=='m'+k)arrow('m'+k,b.c,this.axis(k),AX[k])}else for(let k=0;k<3;k++)for(const s of[1,-1]){const id=k+(s>0?'+':'-');if(d&&d.id!=id)continue;const n=this.axis(k).map(x=>x*s);arrow(id,b.c.map((x,i)=>x+n[i]*b.h[k]),n,AX[k],!face(k,s))}
    if(d?.txt){const s=this.scr(d.at());t=`<span class="ms" style="left:${s[0].toFixed(1)}px;top:${(s[1]+34).toFixed(1)}px;background:${AX[d.k]}">${d.txt}</span>`}
    return`<svg class="giz sbx" width="100%" height="100%">${g}</svg>${t}`}
  sbDrag(e,id){if(e.button||this.sbd)return;e.preventDefault();e.stopPropagation();const b=this.sbox,mv=id[0]=='m',k=+(mv?id[1]:id[0]),s=id[1]=='-'?-1:1,n=this.axis(k),c0=b.c.slice(),r0=this.range(k),at=()=>mv?b.c.slice():b.c.map((x,i)=>x+n[i]*b.h[k]*s),c=at(),along=e=>{const{o,d}=this.line(e),w=o.map((x,i)=>x-c[i]),q=d[0]*n[0]+d[1]*n[1]+d[2]*n[2],z=1-q*q;if(z<1e-4)return null;return(w[0]*n[0]+w[1]*n[1]+w[2]*n[2]-q*(d[0]*w[0]+d[1]*w[1]+d[2]*w[2]))/z},p0=along(e);if(p0==null)return;
    this.stop();cancelAnimationFrame(this.tw);this.ctl.enabled=false;try{this.ov.setPointerCapture(e.pointerId)}catch{}const D=this.sbd={id,k,at,txt:''},fm=x=>x.toLocaleString('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2})+' m';
    const go=e=>{const p=along(e);if(p==null)return;const q=Math.round((p-p0)*20)/20;if(mv){b.c=c0.map((x,i)=>x+n[i]*q);D.txt='Geser '+'XYZ'[k]+' '+(q>0?'+':'')+fm(q)}else{const S=this.span(k),t=Math.max(S[0],Math.min(S[1],r0[s>0?1:0]+q));this.setSide(k,s,t);D.txt=k==2?'Elevasi '+fm(this.range(2)[s>0?1:0]):['Panjang ','Lebar '][k]+fm(b.h[k]*2)}this.clip();this.draw();this.onsb?.()};
    const end=()=>{for(const[t,f]of[['pointermove',go],['pointerup',end],['pointercancel',end]])removeEventListener(t,f);this.sbd=null;this.ctl.enabled=true;this.capOld=true;this.oh=null;this.draw(1);this.onsb?.(1)};addEventListener('pointermove',go);addEventListener('pointerup',end);addEventListener('pointercancel',end)}
  // isi bidang potong. Saat ditarik, isi dilewati bila perangkatnya tidak sanggup mengikuti
  capDraw(){this.capOld=false;const cl=this.cl||[];for(const o of this.caps){this.sc.remove(o);o.geometry.dispose();o.material.dispose()}this.caps=[];if(!cl.length||!this.fill||this.xray||!this.els)return;if(this.sbd&&this.capMs>45){this.capOld=true;return}
    const t=performance.now(),L=this.els.filter(e=>e.c!='Planting'&&!this.hidden.has(e.g)),pre=h=>hex(h).map(x=>Math.round(lin(x)*255)),STR=pre('#3a4049'),ANY=pre('#747c87'),SEL=pre('#c2540a');cut(L,cl.map(p=>({n:p.normal.toArray(),w:p.constant})),e=>this.sel.has(e.g)?SEL:e.d=='STR'?STR:ANY).forEach((r,i)=>{if(!r.P.length)return;const o=cl.filter((_,j)=>j!=i),g=new T.BufferGeometry,q=new T.BufferGeometry;g.setAttribute('position',new T.BufferAttribute(r.P,3));g.setAttribute('color',new T.BufferAttribute(r.C,3,true));q.setAttribute('position',new T.BufferAttribute(r.G,3));
      const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,clippingPlanes:o,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})),l=new T.LineSegments(q,new T.LineBasicMaterial({color:0x14171b,clippingPlanes:o}));for(const x of[m,l]){x.frustumCulled=false;this.sc.add(x);this.caps.push(x)}});this.capMs=performance.now()-t}
  setSel(g){this.sel=new Set([].concat(g||[]));this.refresh()}
  draw(shadow){if(shadow)this.r.shadowMap.needsUpdate=true;if(this.q)return;this.q=requestAnimationFrame(()=>{this.q=0;if(this.els&&this.box.isConnected&&this.box.clientWidth){if(this.capOld)this.capDraw();this.r.render(this.sc,this.cam);this.over()}})}
  view(n,b=this.vis()){const sb=this.sbox;if(sb)b=this.sbb();const c=this.ctr(b),R=this.rad(b),v=new T.Vector3(-.75,-1,.62).normalize().multiplyScalar(R/Math.sin(this.cam.fov/2*Math.PI/180)*(this.cam.aspect<1?.92/this.cam.aspect:Math.max(.68,.86/Math.min(1.25,this.cam.aspect||1))));if(sb)v.setLength(this.fit(v,b,c)*1.12);this.placed=true;this.whole={c,b,D:v.length()};this.go(v.add(new T.Vector3(...c)),c)}
  // jarak supaya seluruh kotak b terlihat dari arah d
  fit(d,b,c){const f=d.clone().normalize(),r=Math.hypot(f.x,f.y)<2e-3?new T.Vector3(1,0,0):new T.Vector3(-f.y,f.x,0).normalize(),u=f.clone().cross(r),ty=Math.tan(this.cam.fov*Math.PI/360)*.84,tx=ty*this.cam.aspect;let D=1;for(let i=0;i<8;i++){const q=new T.Vector3(b[i&1?3:0]-c[0],b[i&2?4:1]-c[1],b[i&4?5:2]-c[2]),z=q.dot(f);D=Math.max(D,z+Math.abs(q.dot(r))/tx,z+Math.abs(q.dot(u))/ty)}return D}
  vis(){if(!this.hidden.size)return this.bb;const b=[1e9,1e9,1e9,-1e9,-1e9,-1e9];let n=0;for(const e of this.els){if(this.hidden.has(e.g)||e.c=='Planting'||(e.c=='Floors'&&e.b[3]-e.b[0]>45))continue;n++;for(let k=0;k<3;k++){b[k]=Math.min(b[k],e.b[k]);b[k+3]=Math.max(b[k+3],e.b[k+3])}}return n?b:this.bb}
  // kamera bergerak memutar di sekeliling sasaran, tidak menembus gedung
  go(p,t){cancelAnimationFrame(this.tw);this.spinning=false;const T1=new T.Vector3(...t);if(!this.moved||this.still()){this.moved=true;this.cam.position.copy(p);this.ctl.target.copy(T1);this.ctl.update();return this.draw()}
    const t0=this.ctl.target.clone(),a=polar(this.cam.position.clone().sub(t0)),b=polar(p.clone().sub(T1));if(b[1]<2e-3||b[1]>Math.PI-2e-3)b[2]=-Math.PI/2;const turn=((b[2]-a[2]+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI,s=performance.now(),ms=480+260*Math.min(1,(Math.abs(turn)+Math.abs(b[1]-a[1]))/Math.PI);
    const step=now=>{const k=Math.max(0,Math.min(1,(now-s)/ms)),e=k<.5?4*k**3:1-(2-2*k)**3/2,m=i=>a[i]+(b[i]-a[i])*e;this.ctl.target.lerpVectors(t0,T1,e);this.cam.position.copy(unpolar(m(0),Math.max(1e-4,Math.min(Math.PI-1e-4,m(1))),a[2]+turn*e)).add(this.ctl.target);this.ctl.update();this.draw();if(k<1)this.tw=requestAnimationFrame(step)};this.tw=requestAnimationFrame(step)}
  turn(d){const t=this.ctl.target,v=new T.Vector3(...d).normalize(),w=this.whole;let D=this.cam.position.distanceTo(t);if(w&&Math.abs(D/w.D-1)<.03&&Math.hypot(...w.c.map((x,k)=>x-t.toArray()[k]))<.05)D=w.D=this.fit(v,w.b,w.c);this.go(v.multiplyScalar(D).add(t),t.toArray())}
  orbit(a,b){cancelAnimationFrame(this.tw);this.spinning=false;const t=this.ctl.target,o=polar(this.cam.position.clone().sub(t));this.cam.position.copy(unpolar(o[0],Math.max(1e-3,Math.min(Math.PI-1e-3,o[1]+b)),o[2]+a)).add(t);this.ctl.update();this.draw()}
  focus(gs,pt,far=1,out){const L=[].concat(gs).map(g=>this.by.get(g)).filter(Boolean);let c=pt,R=2.2;if(L.length){const b=[0,1,2].map(k=>Math.min(...L.map(e=>e.b[k]))).concat([3,4,5].map(k=>Math.max(...L.map(e=>e.b[k]))));c=pt||this.ctr(b);R=pt?2.2:Math.max(1.5,this.rad(b))}if(!c)return;
    const v=this.cam.position.clone().sub(this.ctl.target);v.z=Math.max(v.z,Math.hypot(v.x,v.y)*.45);v.normalize();let d=Math.min(R,14)*3.2*far;
    // kamera tidak boleh jatuh di dalam elemen yang ingin dilihat
    if(out)for(let k=0;k<9;k++){const p=[v.x,v.y,v.z].map((x,i)=>c[i]+x*d);if(!out.some(e=>[0,1,2].every(i=>p[i]>e.b[i]-.6&&p[i]<e.b[i+3]+.6)))break;d*=1.35}
    v.multiplyScalar(d);this.go(v.add(new T.Vector3(...c)),c)}
  camState(){return{p:this.cam.position.toArray().map(x=>+x.toFixed(3)),t:this.ctl.target.toArray().map(x=>+x.toFixed(3))}}
  // ---- pemilihan & pengukuran
  ray(e){const q=this.r.domElement.getBoundingClientRect(),n=new T.Vector2((e.clientX-q.left)/q.width*2-1,1-(e.clientY-q.top)/q.height*2),R=new T.Raycaster;R.setFromCamera(n,this.cam);return{R,x:e.clientX-q.left,y:e.clientY-q.top}}
  shown(el,all){return!this.hidden.has(el.g)&&(all||!this.xray||this.sel.has(el.g)||this.tint.has(el.g))}
  inBox(el,o,d,m,max){let t0=0,t1=max;for(let k=0;k<3&&t0<=t1;k++){const i=1/d[k];let a=(el.b[k]-m-o[k])*i,b=(el.b[k+3]+m-o[k])*i;if(a>b)[a,b]=[b,a];t0=Math.max(t0,a);t1=Math.min(t1,b)}return t0<=t1?t0:null}
  kept(p){return this.cl.every(c=>c.distanceToPoint(p)>=-1e-4)}
  cast(R,all,max=1e9){const o=R.ray.origin,O=[o.x,o.y,o.z],d=R.ray.direction,D=[d.x,d.y,d.z];let best=null,bt=max;const A=new T.Vector3,B=new T.Vector3,C=new T.Vector3,H=new T.Vector3;
    for(const el of this.els){if(!this.shown(el,all)||this.inBox(el,O,D,0,bt)===null)continue;const P=el.model.pos,I=el.model.idx;for(const p of el.p)for(let i=p.i0;i<p.i0+p.ic;i+=3){A.fromArray(P,I[i]*3);B.fromArray(P,I[i+1]*3);C.fromArray(P,I[i+2]*3);if(R.ray.intersectTriangle(A,B,C,false,H)){const t=H.distanceTo(o);if(t<bt&&this.kept(H)){bt=t;best={e:el,pt:H.toArray(),t}}}}}
    return best}
  pick(e){return this.cast(this.ray(e).R,false)}
  // sudut dan tepi asli elemen: tepi yang kedua bidangnya membentuk sudut, bukan garis bantu segitiga
  feats(el){if(el.ft)return el.ft;const P=el.model.pos,I=el.model.idx,id=new Map,V=[],E=new Map;
    const at=i=>{const p=[P[i*3],P[i*3+1],P[i*3+2]],k=p.map(x=>Math.round(x*1000)).join();let n=id.get(k);if(n===undefined){n=V.push(p)-1;id.set(k,n)}return n};
    for(const q of el.p)for(let i=q.i0;i<q.i0+q.ic;i+=3){const t=[at(I[i]),at(I[i+1]),at(I[i+2])],[a,b,c]=t.map(n=>new T.Vector3(...V[n])),N=b.sub(a).cross(c.sub(a));if(N.lengthSq()<1e-12)continue;N.normalize();
      for(let k=0;k<3;k++){const x=t[k],y=t[(k+1)%3],key=x<y?x+'_'+y:y+'_'+x,r=E.get(key);if(!r)E.set(key,{x,y,N,n:1,hard:false});else{r.n++;if(Math.abs(r.N.dot(N))<.94)r.hard=true}}}
    const edges=[],adj=new Map;for(const r of E.values())if(r.hard||r.n==1){edges.push([V[r.x],V[r.y]]);for(const[a,b]of[[r.x,r.y],[r.y,r.x]])(adj.get(a)||adj.set(a,[]).get(a)).push(b)}
    const corners=[];for(const[a,L]of adj){if(L.length==2){const u=new T.Vector3(...V[L[0]]).sub(new T.Vector3(...V[a])).normalize(),w=new T.Vector3(...V[L[1]]).sub(new T.Vector3(...V[a])).normalize();if(u.dot(w)<-.9)continue}corners.push(V[a])}
    return el.ft={corners,edges}}
  snap0(e){const{R,x,y}=this.ray(e),o=R.ray.origin,d=R.ray.direction,O=[o.x,o.y,o.z],D=[d.x,d.y,d.z],touch=e.pointerType=='touch',RC=touch?24:14,RE=touch?16:9,hit=this.cast(R,true),px=t=>2*t*Math.tan(this.cam.fov*Math.PI/360)/this.box.clientHeight;
    const C=[],M=[],L=[],far=hit?hit.t:1e9,a=new T.Vector3,b=new T.Vector3,on=new T.Vector3,near=p=>{const s=this.scr(p);return s[2]<1?Math.hypot(s[0]-x,s[1]-y):1e9};
    for(const el of this.els){if(el.c=='Planting'||!this.shown(el,true))continue;const mid=Math.hypot(...[0,1,2].map(k=>(el.b[k]+el.b[k+3])/2-O[k])),m=px(mid)*RC*1.5,t=this.inBox(el,O,D,m,1e9);if(t===null||t>far+m*4)continue;const F=this.feats(el);
      for(const p of F.corners){const s=near(p);if(s<RC)C.push({s,pt:p,type:'Sudut'})}
      for(const[p,q]of F.edges){const h=[(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2],s=near(h);if(s<RE)M.push({s,pt:h,type:'Titik tengah'});R.ray.distanceSqToSegment(a.fromArray(p),b.fromArray(q),null,on);const z=near(on.toArray());if(z<RE)L.push({s:z,pt:on.toArray(),type:'Tepi',seg:[p,q]})}}
    const seen=p=>{const v=new T.Vector3(...p);if(!this.kept(v))return false;const dir=v.clone().sub(o),t=dir.length(),r=new T.Raycaster(o.clone(),dir.normalize());return!this.cast(r,true,t-Math.max(.03,px(t)*4))};
    for(const list of[C,M,L])for(const c of list.sort((p,q)=>p.s-q.s).slice(0,6))if(seen(c.pt))return c;
    if(!hit)return null;const h={pt:hit.pt,type:'Permukaan'},l=this.tool=='titik'?this.anchor&&{a:this.anchor}:this.meas.at(-1);
    if(l&&!l.b){const df=h.pt.map((v,k)=>Math.abs(v-l.a[k])),k=df.indexOf(Math.max(...df)),off=Math.hypot(...df.filter((_,i)=>i!=k));if(df[k]>.05&&off<px(hit.t)*10){h.pt=l.a.map((v,i)=>i==k?hit.pt[i]:v);h.type='Sumbu '+'XYZ'[k]}}
    return h}
  // alat yang memakai titik menempel: Ukur, Ke titik, dan Tambah
  get sn(){return this.tool=='ukur'||this.tool=='titik'}
  line(e){const r=this.ray(e).R.ray;return{o:r.origin.toArray(),d:r.direction.toArray()}}
  wpx(p){return 2*this.cam.position.distanceTo(new T.Vector3(...p))*Math.tan(this.cam.fov*Math.PI/360)/(this.box.clientHeight||1)}
  // pratinjau elemen terpilih yang sedang digeser: [putar, x, y, z]
  ghost(m){for(const h of[this.hi,this.hx]){if(!h)return;h.matrixAutoUpdate=false;if(m)h.matrix.makeRotationZ(m[0]).setPosition(m[1],m[2],m[3]);else h.matrix.identity();h.matrixWorldNeedsUpdate=true}this.draw(1)}
  // titik pada bidang level kerja, dipakai saat menambah elemen
  snap(e){const h=this.snap0(e),z=this.flat;if(this.tool!='titik'||z==null)return h;if(h&&['Sudut','Titik tengah','Tepi'].includes(h.type))return{...h,pt:[h.pt[0],h.pt[1],z]};
    const{o,d}=this.line(e);if(Math.abs(d[2])<1e-4)return null;const t=(z-o[2])/d[2];if(t<=0||t>900)return null;const p=[o[0]+d[0]*t,o[1]+d[1]*t,z].map(x=>+x.toFixed(2)),a=this.anchor;p[2]=z;let type='Level';if(a){const x=Math.abs(p[0]-a[0]),y=Math.abs(p[1]-a[1]),k=this.wpx(p)*10;if(y<k&&x>k){p[1]=a[1];type='Sumbu X'}else if(x<k&&y>k){p[0]=a[0];type='Sumbu Y'}}return{pt:p,type}}
  hover(e){if(!this.sn||!this.box.closest('#cv')||e.buttons){if(this.hv){this.hv=null;this.draw()}return}this.he=e;if(this.hq)return;this.hq=requestAnimationFrame(()=>{this.hq=0;if(!this.sn)return;this.hv=this.snap(this.he);this.draw()})}
  cancelMeasure(){const l=this.meas.at(-1);if(l&&!l.b){this.meas.pop();this.hv=null;this.draw();return true}}
  clearMeasure(){this.meas=[];this.hv=null;this.draw()}
  tap(e){if(this.tool=='titik'){const h=this.snap(e);if(e.pointerType=='touch')this.hv=null;this.onpoint?.(h);return}if(this.tool=='ukur'){const h=this.snap(e);if(!h)return;const l=this.meas.at(-1);if(l&&!l.b){l.b=h.pt;l.tb=h.type}else this.meas.push({a:h.pt,ta:h.type});this.hv=e.pointerType=='touch'?null:h;this.draw();return}this.onpick?.(this.pick(e),this.tool,e)}
  scr(p){const v=new T.Vector3(...p).project(this.cam);return[(v.x+1)/2*this.box.clientWidth,(1-v.y)/2*this.box.clientHeight,v.z]}
  cube(el){if(!el.firstChild)this.cubeInit(el);this.cam.updateMatrixWorld();const R=this.cam.matrixWorldInverse,F=a=>{const v=new T.Vector3(...a).transformDirection(R);return[v.x,-v.y,v.z]};let top=0;
    for(const b of el.children){if(!b.dataset.face)continue;const[u,w,n]=FACE[b.dataset.face].map(F);top=Math.max(top,n[2]);b.hidden=n[2]<.03;b.style.transform=`matrix(${u[0]},${u[1]},${w[0]},${w[1]},${n[0]*HALF},${n[1]*HALF})`}
    el.classList.toggle('flat',top>.985)}
  cubeInit(el){el.innerHTML=Object.entries(FACE).map(([f,[u,w,n]])=>`<div class="vf" data-face="${f}">${[-1,0,1].flatMap(j=>[-1,0,1].map(i=>{const d=n.map((x,k)=>x+i*u[k]+j*w[k]),c=!i&&!j;return`<button data-d="${d}" ${c?'':'tabindex="-1"'} title="Lihat dari ${zone(d)}" aria-label="Lihat dari ${zone(d)}">${c?f[0].toUpperCase()+f.slice(1):''}</button>`})).join('')}</div>`).join('')+[['u','atas'],['d','bawah'],['l','kiri'],['r','kanan']].map(a=>`<button class="va ${a[0]}" data-r="${a[0]}" title="Putar ke ${a[1]}" aria-label="Putar ke ${a[1]}"></button>`).join('');
    const act=b=>{if(b.dataset.d)return this.turn(b.dataset.d.split(',').map(Number));const e=this.cam.matrixWorld.elements,k=b.dataset.r,s=k=='u'||k=='r'?1:-1,q=k=='l'||k=='r'?0:4,d=[0,1,2].map(i=>e[q+i]*s),m=d.map(Math.abs).indexOf(Math.max(...d.map(Math.abs)));this.turn(d.map((x,i)=>i==m?Math.sign(x):0))};let s=null;
    el.addEventListener('pointerdown',e=>{if(e.button)return;s={x:e.clientX,y:e.clientY,b:e.target.closest('button'),m:0};el.setPointerCapture(e.pointerId)});
    el.addEventListener('pointermove',e=>{if(!s){const d=e.target.closest('button')?.dataset.d;for(const b of el.querySelectorAll('[data-d]'))b.classList.toggle('h',b.dataset.d===d);return}const x=e.clientX-s.x,y=e.clientY-s.y;if(!s.m&&Math.hypot(x,y)<4)return;s.m=1;s.x=e.clientX;s.y=e.clientY;this.orbit(-x*.013,-y*.013)});
    el.addEventListener('pointerup',()=>{const q=s;s=null;if(q&&!q.m&&q.b)act(q.b)});el.addEventListener('pointercancel',()=>s=null);el.addEventListener('pointerleave',()=>{for(const b of el.querySelectorAll('.h'))b.classList.remove('h')});
    el.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&!e.detail)act(b)})}
  over(){const vc=this.box.parentElement?.querySelector('#vc'),cv=this.box.closest('#cv');if(vc)this.cube(vc);let h='';const W=this.box.clientWidth,H=this.box.clientHeight,uk=this.tool=='ukur'&&this.box.closest('#cv'),sn=this.sn&&this.box.closest('#cv'),tk=this.tool=='titik',l=this.meas.at(-1),live=sn&&this.hv&&(tk?this.anchor&&{a:this.anchor,b:this.hv.pt}:l&&!l.b&&{a:l.a,b:this.hv.pt})||null;
    const AX=['#d92d20','#15803d','#2563eb'],N=v=>v.toLocaleString('id-ID',{minimumFractionDigits:3,maximumFractionDigits:3});
    if(cv&&this.meas.length||sn&&(this.hv||tk&&this.anchor)){let g='',t='';const B=this.pins.map(p=>this.scr(p.pt)).filter(s=>s[2]<1).map(s=>[s[0]-15,s[1]-28,s[0]+15,s[1]]),leg=[],main=[];
      const line=(p,q,c,w,dash)=>`<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" style="stroke:#fff;stroke-width:${w+3};opacity:.85"/><line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" style="stroke:${c};stroke-width:${w}${dash?';stroke-dasharray:7 5':''}"/>`;
      const dot=(p,c)=>`<circle cx="${p[0]}" cy="${p[1]}" r="4.5" style="fill:${c};stroke:#fff;stroke-width:1.5"/>`,label=(L,p,q,txt,c,i)=>L.push({x:(p[0]+q[0])/2,y:(p[1]+q[1])/2,txt,c,i});
      for(const[i,m]of(tk?live?[live]:this.anchor?[{a:this.anchor}]:[]:live?[...this.meas.slice(0,-1),live]:this.meas).entries()){const a=this.scr(m.a);if(a[2]>1)continue;if(!m.b){g+=dot(a,'#1d1614');continue}const b=this.scr(m.b);if(b[2]>1)continue;
        const d=m.b.map((v,k)=>Math.abs(v-m.a[k])),len=Math.hypot(...d),ax=[0,1,2].filter(k=>d[k]>.002),one=ax.length==1?ax[0]:-1;
        if(one<0){let p=m.a;const legs=ax.map(k=>{const q=p.map((v,i)=>i==k?m.b[i]:v),s=this.scr(p),u=this.scr(q);p=q;return{k,s,u,n:Math.hypot(s[0]-u[0],s[1]-u[1])}});
          for(const x of legs){g+=line(x.s,x.u,AX[x.k],2.5);if(x.n>=44)label(leg,x.s,x.u,'XYZ'[x.k]+' '+N(d[x.k]),AX[x.k])}}
        const c=one<0?'#1d1614':AX[one];g+=line(a,b,c,one<0?2:3.5,one<0)+dot(a,c)+dot(b,c);label(main,a,b,(one<0?'':'XYZ'[one]+' ')+N(len)+' m',c,m==live?null:i)}
      for(const L of[main,leg])for(const o of L){const w=o.txt.length*7.6+16+(o.i!=null?24:0),s=spot(B,o.x,o.y,w,26)||(L==main?[o.x,o.y]:0);if(s)t+=`<span class="ms" style="left:${s[0].toFixed(1)}px;top:${s[1].toFixed(1)}px;background:${o.c}">${o.txt}${o.i!=null?`<button data-a="mrm:${o.i}" title="Hapus ukuran ini" aria-label="Hapus ukuran ${o.txt}"></button>`:''}</span>`}
      if(sn&&this.hv){const s=this.scr(this.hv.pt),k=this.hv.type,c=k.startsWith('Sumbu')?AX['XYZ'.indexOf(k.at(-1))]:'#c2410c',[x,y]=s,
        shape=k=='Sudut'?`<rect x="${x-7}" y="${y-7}" width="14" height="14"`:k=='Titik tengah'?`<path d="M${x} ${y-9}L${x+8} ${y+6}H${x-8}Z"`:k=='Tepi'?`<path d="M${x-7} ${y-7}L${x+7} ${y+7}M${x+7} ${y-7}L${x-7} ${y+7}"`:`<circle cx="${x}" cy="${y}" r="7"`;
        g+=shape+` style="fill:none;stroke:#fff;stroke-width:5"/>`+shape+` style="fill:none;stroke:${c};stroke-width:2.5"/>`;t+=`<span class="snp" style="left:${x+12}px;top:${y+10}px">${k}</span>`}
      h+=`<svg width="${W}" height="${H}">${g}</svg>`+t}
    const nm=this.meas.filter(m=>m.b).length;if(uk||cv&&nm)h+=`<div class="axes">${['X','Y','Z'].map((n,k)=>`<span><i style="background:${AX[k]}"></i>${n} ${['barat–timur','selatan–utara','tinggi'][k]}</span>`).join('')}${l&&!l.b?'<button data-a="mesc:">Batal</button>':''}${nm?`<button data-a="mlast:" title="Tombol Delete">Hapus terakhir</button>${nm>1?`<button data-a="mclear:">Hapus semua (${nm})</button>`:''}`:''}</div>`;
    if(this.mark&&this.box.closest('#cst')){const s=this.scr(this.mark);if(s[2]<1)h+=`<i class="cmk" style="left:${s[0].toFixed(1)}px;top:${s[1].toFixed(1)}px"></i>`}
    const cl=this.cl||[];for(const p of this.pins){if(cl.length&&cv){const q=new T.Vector3(...p.pt);if(cl.some(c=>c.distanceToPoint(q)<-.15))continue}const s=this.scr(p.pt);if(s[2]>1||s[0]<0||s[1]<0||s[0]>W||s[1]>H)continue;h+=`<button class="pin ${p.cls}" style="left:${s[0].toFixed(1)}px;top:${s[1].toFixed(1)}px" data-a="issue:${p.id}" aria-label="Isu ${p.num}">${p.num}</button>`}
    if(cv&&this.sbox&&!this.sbox.bare)h+=this.sbView();
    if(cv&&this.extra)h+=this.extra();
    if(h!=this.oh){this.ov.innerHTML=h;this.oh=h}}
  shot(){this.sc.background=new T.Color().setStyle(this.bgc||'#1b2030');this.r.render(this.sc,this.cam);const u=this.r.domElement.toDataURL('image/png');this.sc.background=null;this.draw();return u}
}
