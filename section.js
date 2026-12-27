// Isi bidang potong: tiap elemen yang terbelah bidang diiris, garis irisannya dirangkai menjadi bentuk tertutup, lalu diisi.
import {ShapeUtils,Vector2} from './vendor/three.module.min.js';
import {rings,nest,ringOf} from './model.js';
/** planes: [{n:[x,y,z],w}] dengan sisi yang dipertahankan n·p + w >= 0. Hasil per bidang: segitiga isi dan garis tepi. */
export function cut(els,planes,color){return planes.map((pl,pi)=>{const n=pl.n,w=pl.w,U=Math.abs(n[2])>.9?[1,0,0]:[-n[1],n[0],0],V=[n[1]*U[2]-n[2]*U[1],n[2]*U[0]-n[0]*U[2],n[0]*U[1]-n[1]*U[0]],O=n.map(x=>-x*(w+.002)),P=[],C=[],G=[];let ar=0;
  const at=(u,v)=>[0,1,2].map(k=>O[k]+U[k]*u+V[k]*v);
  for(const e of els){const b=e.b;let ok=1;for(let j=0;j<planes.length&&ok;j++){const q=planes[j],c=q.n[0]*(b[0]+b[3])/2+q.n[1]*(b[1]+b[4])/2+q.n[2]*(b[2]+b[5])/2+q.w,h=Math.abs(q.n[0])*(b[3]-b[0])/2+Math.abs(q.n[1])*(b[4]-b[1])/2+Math.abs(q.n[2])*(b[5]-b[2])/2;if(c+h<0||j==pi&&c-h>=0)ok=0}if(!ok)continue;
    const m=e.model,X=m.pos,I=m.idx,pool=[];for(const p of e.p){if(m.mats[p.m][4]<.6)continue;const S=[],cr=(a,b,da,db)=>{if(X[a]>X[b]||X[a]==X[b]&&(X[a+1]>X[b+1]||X[a+1]==X[b+1]&&X[a+2]>X[b+2])){[a,b,da,db]=[b,a,db,da]}const t=da/(da-db),x=X[a]+t*(X[b]-X[a]),y=X[a+1]+t*(X[b+1]-X[a+1]),z=X[a+2]+t*(X[b+2]-X[a+2]);return[x*U[0]+y*U[1]+z*U[2],x*V[0]+y*V[1]+z*V[2]]};
      for(let i=p.i0,z=p.i0+p.ic;i<z;i+=3){const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3,A=n[0]*X[a]+n[1]*X[a+1]+n[2]*X[a+2]+w,B=n[0]*X[b]+n[1]*X[b+1]+n[2]*X[b+2]+w,D=n[0]*X[c]+n[1]*X[c+1]+n[2]*X[c+2]+w,sa=A>=0,sb=B>=0,sc=D>=0;if(sa==sb&&sb==sc)continue;const s=[];if(sa!=sb)s.push(cr(a,b,A,B));if(sb!=sc)s.push(cr(b,c,B,D));if(sc!=sa)s.push(cr(c,a,D,A));if(Math.abs(s[0][0]-s[1][0])+Math.abs(s[0][1]-s[1][1])>1e-5)S.push(s)}
      if(!S.length)continue;const R=rings(S);if(R.open){pool.push([S,R.L]);continue}draw(e,R.L)}
    // bagian yang terbuka dirangkai bersama, misalnya pelat yang sisi atasnya bermaterial lain
    if(pool.length){const R=pool.length>1?rings(pool.flatMap(q=>q[0])):null;draw(e,R&&!R.open?R.L:pool.flatMap(q=>q[1]))}}
  function draw(e,Q){const L=nest(Q);if(!L.length)return;const c=color(e),V2=q=>q.map(p=>new Vector2(p[0],p[1]));
      for(const l of L){if(l.d%2)continue;const q=V2(l.q),h=l.h.map(V2),A=[q,...h].flat();let F;try{F=ShapeUtils.triangulateShape(q,h)}catch{continue}for(const f of F)for(const k of f){P.push(...at(A[k].x,A[k].y));C.push(...c)}ar+=l.a-l.h.reduce((s,x)=>s+Math.abs(ringOf(x)),0)}
      for(const l of L)for(let i=0,j=l.q.length-1;i<l.q.length;j=i++)G.push(...at(...l.q[j]),...at(...l.q[i]))}
  return{P:new Float32Array(P),C:new Uint8Array(C),G:new Float32Array(G),area:ar}})}
