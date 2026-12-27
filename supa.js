// Penghubung ke Supabase: akun, data bersama, dan file. Bentuk db di sini sama dengan yang dipakai app.js di tempat lain.
const load=()=>self.supabase?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src=new URL('vendor/supabase.js',import.meta.url);s.onload=ok;s.onerror=()=>no(Error('supabase.js tidak termuat'));document.head.append(s)});
const wait=ms=>new Promise(r=>setTimeout(r,ms)),B='berkas';
/** galat disamakan: 'unavailable' berarti jaringan dan layak dicoba lagi, 'denied' berarti tidak punya izin */
const bad=(e,st)=>{const c=String(e?.code||e?.error||''),m=typeof e=='string'?e:String(e?.message||e?.details||JSON.stringify(e)),s=+(e?.statusCode||e?.status||st||0);
  const code=/fetch|network|timeout|load failed/i.test(m)||s>=500||s==0&&!c&&/abort/i.test(m)?'unavailable':s==429?'rate':c=='42501'||s==403||/row-level security/i.test(m)?'denied':c=='23505'||s==409||/already exists|duplicate/i.test(m)?'exists':/payload too large|maximum allowed size/i.test(m)||s==413?'besar':c||'gagal';return Object.assign(Error(m),{code})};
const chk=r=>{if(r.error)throw bad(r.error,r.status);return r.data};
const doc=(id,r)=>({id,data:()=>r});
export async function connect({url,key,domain}){
  await load();const sb=self.supabase.createClient(url,key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:'rangka.sesi'}});
  const mail=u=>u+'@'+domain;let me=null;
  // ---------- akun
  const prof=async id=>{for(let k=0;;k++)try{const p=chk(await sb.from('profiles').select('*').eq('id',id).maybeSingle());return p&&{id:p.id,u:p.u,name:p.name,role:p.role,look:p.look||undefined,ttg:p.ttg}}catch(e){if(e.code!='unavailable'||k>3)throw e;await wait(800*(k+1))}};
  const auth={
    async init(){const{data:{session}}=await sb.auth.getSession();if(!session)return null;me=await prof(session.user.id);if(!me)await sb.auth.signOut({scope:'local'});return me},
    async register({u,name,role,pass}){const{data,error}=await sb.auth.signUp({email:mail(u),password:pass,options:{data:{name,role}}});
      if(error){const c=error.code||'';if(/user_already_exists|email_exists/.test(c))return{err:'Username ini sudah dipakai. Pilih yang lain.',at:'username'};if(c=='weak_password')return{err:'Sandi terlalu mudah ditebak. Pakai yang lebih panjang.',at:'pass'};if(/rate_limit/.test(c))return{err:'Terlalu banyak pendaftaran sekaligus. Tunggu beberapa menit.',at:'username'};if(c=='signup_disabled')return{err:'Pendaftaran akun baru sedang ditutup.',at:'username'};console.warn(error);return{err:net(error)||'Akun tidak bisa dibuat. Coba lagi sebentar lagi.',at:'username'}}
      if(!data.session)return{err:'Pendaftaran belum siap: matikan "Confirm email" di pengaturan Authentication Supabase.',at:'username'};me=await prof(data.user.id);return{user:me}},
    async login(u,pass){const{data,error}=await sb.auth.signInWithPassword({email:mail(u),password:pass});
      if(error){if(error.code=='invalid_credentials')return{err:'Username atau sandi salah.',at:'pass'};if(/rate_limit/.test(error.code||''))return{err:'Terlalu sering mencoba. Tunggu sebentar.',at:'pass'};console.warn(error);return{err:net(error)||'Belum bisa masuk. Coba lagi sebentar lagi.',at:'pass'}}
      me=await prof(data.user.id);return me?{user:me}:{err:'Profil akun ini tidak ditemukan.',at:'username'}},
    async logout(){me=null;reset();await sb.auth.signOut({scope:'local'}).catch(()=>{})},
    async patch(o){const f={};for(const k of['name','role','look','ttg'])if(k in o)f[k]=o[k];if(!Object.keys(f).length)return;Object.assign(me,o);chk(await sb.from('profiles').update(f).eq('id',me.id))},
    get me(){return me}};
  const net=e=>bad(e).code=='unavailable'?'Tidak tersambung ke server. Periksa koneksi internet Anda.':'';
  // ---------- daftar proyek dan anggota
  const P=new Map,J=new Map,regCb={projects:new Set,joins:new Set};let regCh=null,regT=0,regOn=false;
  const proj=x=>({...x.data,id:x.id,owner:x.owner,invite:x.invite}),join=x=>({...x.data,id:x.pid+'-'+x.uid,pid:x.pid,uid:x.uid,role:x.role,status:x.status});
  const readReg=async()=>{const[a,b]=await Promise.all([sb.from('projects').select('*'),sb.from('joins').select('*')]);const p=chk(a),j=chk(b),ids=new Set(p.map(x=>x.id));
    for(const k of P.keys())if(!ids.has(k))P.set(k,{id:k,_del:1});for(const x of p)P.set(x.id,proj(x));J.clear();for(const x of j)J.set(x.pid+'-'+x.uid,join(x))};
  const fire=()=>{for(const[c,M]of[['projects',P],['joins',J]]){const s={docs:[...M].map(([k,v])=>doc(k,v))};for(const f of regCb[c])f(s)}};
  const reReg=()=>{clearTimeout(regT);regT=setTimeout(()=>readReg().then(fire,()=>{}),150)};
  const subReg=()=>{if(regCh||!me)return;regCh=sb.channel('daftar-'+me.id);for(const t of['projects','joins'])regCh.on('postgres_changes',{event:'*',schema:'public',table:t},reReg);regCh.subscribe(s=>{regOn=s=='SUBSCRIBED';if(regOn)reReg()})};
  // ---------- isi satu proyek
  const rooms=new Map;
  function room(pid){let R=rooms.get(pid);if(R)return R;const C=new Map,cb=new Map;let last='',ch=null,on=false,done,first=new Promise(r=>done=r),dirty=new Set,t=0,ready=false,stop=false;
    const col=c=>C.get(c)||C.set(c,new Map).get(c),flush=()=>{t=0;const D=[...dirty];dirty.clear();for(const c of D){const s={docs:[...col(c)].map(([k,v])=>doc(k,v))};for(const f of cb.get(c)||[])f(s)}};
    const take=x=>{if(!x.data||typeof x.data!='object')return;col(x.col).set(x.id,x.data);if(x.at>last)last=x.at;dirty.add(x.col);if(ready&&!t)t=setTimeout(flush,60)};
    const read=async(since)=>{for(let i=0;;i+=1000){let q=sb.from('items').select('col,id,data,at').eq('pid',pid);if(since)q=q.gte('at',since);const L=chk(await q.order('at').order('col').order('id').range(i,i+999));L.forEach(take);if(L.length<1000)return}};
    // susulan: mundur 15 detik supaya tulisan yang selesai belakangan tidak terlewat
    const catchUp=()=>!stop&&ready&&read(last?new Date(Date.parse(last)-15e3).toISOString():null).catch(()=>{});
    const start=async()=>{for(let k=0;!stop;k++)try{await read();break}catch(e){if(e.code=='denied')return done();await wait(Math.min(15e3,1500*(k+1)))}if(stop)return done();ready=true;flush();done();
      ch=sb.channel('proyek-'+pid).on('postgres_changes',{event:'*',schema:'public',table:'items',filter:'pid=eq.'+pid},async m=>{if(m.eventType=='DELETE')return;const x=m.new;if(m.errors?.length||!x?.data){const r=await sb.from('items').select('col,id,data,at').eq('pid',pid).eq('col',x?.col||'').eq('id',x?.id||'').maybeSingle();if(r.data)take(r.data);return}take(x)})
        .on('postgres_changes',{event:'DELETE',schema:'public',table:'items'},m=>{if(m.old?.pid!=pid)return;col(m.old.col).delete(m.old.id);clearTimeout(R.w);R.w=setTimeout(()=>db.onwipe?.(pid),400)})
        .subscribe(s=>{const was=on;on=s=='SUBSCRIBED';if(on&&!was)catchUp()})};
    R={first,col,take,catchUp,ready:()=>ready,on:(c,f)=>{(cb.get(c)||cb.set(c,new Set).get(c)).add(f);if(ready)f({docs:[...col(c)].map(([k,v])=>doc(k,v))});else R.go??=start();return()=>cb.get(c)?.delete(f)},live:()=>on,end(){stop=true;clearTimeout(t);if(ch)sb.removeChannel(ch)}};rooms.set(pid,R);return R}
  let n=0;setInterval(()=>{if(!me||document.hidden)return;n++;for(const R of rooms.values())if(!R.live()||n%8==0)R.catchUp();if(regCh&&(!regOn&&n%2==0||n%10==0))reReg()},7000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&me){for(const R of rooms.values())R.catchUp();if(regCh)reReg()}});
  function reset(){for(const R of rooms.values())R.end();rooms.clear();P.clear();J.clear();regCb.projects.clear();regCb.joins.clear();if(regCh)sb.removeChannel(regCh);regCh=null;regOn=false}
  const split=s=>{const i=s.lastIndexOf('_');return i<0?['p',s]:[s.slice(0,i),s.slice(i+1)]},row=(pid,col,r)=>({pid,col,id:String(r.id),data:r});
  async function setReg(c,r){
    if(c=='projects'){if(r._del){await files.clear(r.id);chk(await sb.from('projects').delete().eq('id',r.id));P.delete(r.id);return}
      const{id,owner,invite,...data}=r;if(P.has(id)&&!P.get(id)._del){const L=chk(await sb.from('projects').update({invite,data}).eq('id',id).select('id'));if(!L.length)throw bad({code:'42501'})}else {const L=chk(await sb.from('projects').upsert({id,owner,invite,data},{onConflict:'id',ignoreDuplicates:true}).select('id'));if(!L.length)throw bad({code:'23505'})}P.set(id,r);return}
    const k=r.pid+'-'+r.uid,v={role:r.role,status:r.status,data:{day:r.day}};if(J.has(k)){const L=chk(await sb.from('joins').update(v).eq('pid',r.pid).eq('uid',r.uid).select('pid'));if(!L.length)throw bad({code:'42501'})}else chk(await sb.from('joins').insert({pid:r.pid,uid:r.uid,...v}));J.set(k,r)}
  // ---------- file
  const store=()=>sb.storage.from(B),okPath=p=>/^(p|j[a-z0-9]+)\/[\w~.\/-]{1,120}$/.test(p)&&!p.includes('..');
  const files={
    async put(path,blob,type){const r=await store().upload(path,blob,{contentType:type||blob.type||'application/octet-stream',upsert:false});if(r.error){const e=bad(r.error);if(e.code!='exists')throw e}return path},
    async get(path){if(!okPath(path))return null;const r=await store().download(path);if(r.error){const e=bad(r.error);if(e.code=='unavailable')throw e;return null}return r.data},
    async has(path){const i=path.lastIndexOf('/'),r=await store().list(path.slice(0,i),{search:path.slice(i+1),limit:5});return!r.error&&r.data.some(x=>x.name==path.slice(i+1))},
    async clear(pid){for(const d of[pid+'/pak',pid])for(let k=0;k<50;k++){const r=await store().list(d,{limit:100});const L=(r.data||[]).filter(x=>x.id);if(r.error||!L.length)break;const q=await store().remove(L.map(x=>d+'/'+x.name));if(q.error)break}}};
  const db={files,
    /** selesai setelah isi proyek terbaca, atau setelah 15 detik bila jaringan lambat */
    opened:pid=>Promise.race([room(pid).first,wait(15e3)]),
    collection:c=>({get:async()=>{if(regCb[c]){await readReg();return{docs:[...(c=='projects'?P:J)].map(([k,v])=>doc(k,v))}}throw bad({code:'gagal'})},
      onSnapshot(f){if(regCb[c]){regCb[c].add(f);subReg();return()=>regCb[c].delete(f)}const[pid,col]=split(c);return room(pid).on(col,f)}}),
    doc:k=>({async set(r){const i=k.indexOf('/'),c=k.slice(0,i);if(regCb[c])return setReg(c,r);const[pid,col]=split(c);chk(await sb.from('items').upsert(row(pid,col,r)))}}),
    /** beberapa tulisan sekaligus: [[pid,col,record], …] */
    async many(L){chk(await sb.from('items').upsert(L.map(x=>row(...x))));for(const[p,c,r]of L)rooms.get(p)?.col(c).set(String(r.id),r)},
    /** isi yang tersimpan di server untuk satu dokumen, untuk membatalkan perubahan yang ditolak */
    async one(p,c,id){return chk(await sb.from('items').select('data').eq('pid',p).eq('col',c).eq('id',id).maybeSingle())?.data||null},
    async join(code,role){const r=chk(await sb.rpc('minta_gabung',{kode:code,peran:role}));await readReg();return r},
    async wipe(pid){chk(await sb.from('items').delete().eq('pid',pid));rooms.get(pid)?.end();rooms.delete(pid);await files.clear(pid)}};
  return{auth,db,sb}}
