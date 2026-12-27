// Akun username dan sandi. Prototipe: tersimpan di browser ini, sandi disimpan sebagai hash PBKDF2.
const K='rangka.';
const mem={};
const get=(k,d)=>{if(k in mem)return mem[k];try{return JSON.parse(localStorage.getItem(K+k))??d}catch{return d}};
const set=(k,v)=>{mem[k]=v;try{localStorage.setItem(K+k,JSON.stringify(v))}catch{}};
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
async function hash(pass,salt){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode(salt),iterations:150000},k,256))}
import {figure} from './figures.js';
let R=null;/** akun lintas perangkat lewat Supabase */export const remote=x=>{R=x};
export const users=()=>{if(R)return R.me?[R.me]:[];const L=get('users',[]);if(L.some(x=>!x.id)){for(const x of L)x.id??=hex(crypto.getRandomValues(new Uint8Array(8)));set('users',L)}return L};
export const current=()=>R?R.me:users().find(x=>x.u==get('session',''))||null;
export const patch=(id,o)=>R?R.patch(o):set('users',users().map(x=>x.id==id?{...x,...o}:x));
export const logout=()=>R?R.logout():set('session','');
export async function register({name,username,role,pass,pass2}){
  const u=username.trim().toLowerCase(),n=name.trim().replace(/\s+/g,' ');
  if(!/^[\p{L}][\p{L} .'-]{1,39}$/u.test(n))return{err:'Isi nama lengkap 2 sampai 40 huruf.',at:'name'};
  if(!/^[a-z0-9_.]{3,20}$/.test(u))return{err:'Username 3 sampai 20 karakter: huruf, angka, titik, atau garis bawah.',at:'username'};
  if(R&&/^\.|\.$|\.\./.test(u))return{err:'Titik tidak boleh di awal, di akhir, atau berurutan.',at:'username'};
  if(users().some(x=>x.u==u))return{err:'Username ini sudah dipakai. Pilih yang lain.',at:'username'};
  if(pass.length<8)return{err:'Sandi minimal 8 karakter.',at:'pass'};
  if(pass!=pass2)return{err:'Kedua sandi belum sama.',at:'pass2'};
  if(R)return R.register({u,name:n,role,pass});
  const salt=hex(crypto.getRandomValues(new Uint8Array(16))),user={id:hex(crypto.getRandomValues(new Uint8Array(8))),u,name:n,role,salt,hash:await hash(pass,salt)};
  set('users',[...users(),user]);set('session',u);return{user}}
export async function login(username,pass){
  const u=username.trim().toLowerCase();if(!u||!pass)return{err:'Isi username dan sandi.',at:u?'pass':'username'};
  if(R)return R.login(u,pass);
  const x=users().find(x=>x.u==u),h=await hash(pass,x?.salt||'0');
  if(!x||x.hash!=h)return{err:'Username atau sandi salah. Kalau belum punya akun di browser ini, daftar dulu.',at:'pass'};
  set('session',u);return{user:x}}

const fld=(n,label,type,ac,extra='')=>`<label>${label}<input name="${n}" type="${type}" autocomplete="${ac}" autocapitalize="off" spellcheck="false" ${extra}></label>`;
export function screen(mode,roles){const d=mode=='daftar';
  return`<div class="au"><canvas id="bg" aria-hidden="true"></canvas><div class="aw"><div class="peek">${figure('Rangka','mk','')}${figure('Selamat datang','str','siap')}${figure('Proyek','mep','')}</div><div class="card" id="auth" data-mode="${mode}"><div class="bl"><span class="mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 21V4h13v8H4M10 12l8 9"/></svg></span><b>Rangka</b></div><h1>${d?'Daftar akun':'Masuk'}</h1><p>${d?'Cukup satu menit. Sudah punya akun?':'Senang bertemu lagi. Belum punya akun?'} <button class="lk" data-a="authmode:${d?'masuk':'daftar'}">${d?'Masuk':'Daftar akun'}</button></p>
  ${d?fld('name','Nama lengkap','text','name','maxlength="40"'):''}
  ${fld('username','Username','text','username','maxlength="20"')}
  ${d?`<label>Peran<select name="role">${Object.entries(roles).map(([k,r])=>`<option value="${k}">${r[1]}</option>`).join('')}</select></label>`:''}
  ${fld('pass','Sandi','password',d?'new-password':'current-password',d?'placeholder="Minimal 8 karakter"':'')}
  ${d?fld('pass2','Ulangi sandi','password','new-password'):''}
  <label class="see"><input type="checkbox" id="showpw">Tampilkan sandi</label>
  <p class="err" role="alert" id="aerr"></p>
  <button class="go" data-a="authgo:">${d?'Buat akun':'Masuk'}</button>
  <p class="note">${R?'Akun ini bisa dipakai di perangkat mana pun. Catat sandinya, karena belum ada menu lupa sandi.':'Akun tersimpan di browser ini. Ini prototipe lomba, jadi jangan pakai sandi yang Anda gunakan di tempat lain.'}</p></div></div><p class="slogan">Model, jadwal, dan orang-orangnya dalam satu tempat.</p></div>`}

// Gambar isometri rangka gedung dari Test.ifc. Di halaman masuk ia terbangun dari bawah ke atas.
export function backdrop(c,m,still){
  const els=m.els.filter(e=>['Columns','Floors','Structural Framing','Walls','Stairs','Curtain Wall Mullions'].includes(e.c)&&!(e.c=='Floors'&&e.b[3]-e.b[0]>45));
  const P=(x,y,z)=>[(x-y)*.866,(x+y)*.5-z],b=[1e9,1e9,-1e9,-1e9];let z0=1e9,z1=-1e9;
  for(const e of els){const q=e.b;z0=Math.min(z0,q[2]);z1=Math.max(z1,q[2]);for(const x of[q[0],q[3]])for(const y of[q[1],q[4]])for(const z of[q[2],q[5]]){const[u,v]=P(x,y,z);b[0]=Math.min(b[0],u);b[1]=Math.min(b[1],v);b[2]=Math.max(b[2],u);b[3]=Math.max(b[3],v)}}
  let h=still||matchMedia('(prefers-reduced-motion:reduce)').matches?1:0,start=0;
  const draw=()=>{const W=c.clientWidth,H=c.clientHeight,d=Math.min(devicePixelRatio||1,2);if(!W)return;c.width=W*d;c.height=H*d;const g=c.getContext('2d');
    const k=Math.min(W*.92/(b[2]-b[0]),H*(still?.86:.74)/(b[3]-b[1])),ox=W/2-(b[0]+b[2])/2*k,oy=H*(still?.5:.45)-(b[1]+b[3])/2*k,top=z0+(z1-z0)*h;
    g.setTransform(d,0,0,d,0,0);g.lineWidth=1;
    for(const e of els){const q=e.b;if(q[2]>top+.01)continue;const s=e.c=='Columns'||e.c=='Structural Framing',fresh=h<1&&q[2]>top-2.5;g.strokeStyle=fresh?'rgba(255,190,150,.95)':s?'rgba(255,128,84,.72)':still?'rgba(180,196,240,.3)':'rgba(255,214,200,.16)';g.beginPath();
      const C=[0,1,2,3,4,5,6,7].map(i=>{const[u,v]=P(q[i&1?3:0],q[i&2?4:1],q[i&4?5:2]);return[u*k+ox,v*k+oy]});
      for(const[i,j]of[[0,1],[0,2],[1,3],[2,3],[4,5],[4,6],[5,7],[6,7],[0,4],[1,5],[2,6],[3,7]]){g.moveTo(...C[i]);g.lineTo(...C[j])}g.stroke()}};
  const ro=new ResizeObserver(()=>{if(!c.isConnected)return ro.disconnect();draw()});ro.observe(c);
  if(h<1){const step=t=>{if(!c.isConnected)return;start||=t;h=Math.min(1,(t-start)/2600);draw();if(h<1)requestAnimationFrame(step)};requestAnimationFrame(step)}}
