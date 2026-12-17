import {canReserveBackingSlot} from './fuc-slot-joint.mjs';

// Single-writer model of the native job dispatcher, not an injected game hook.
// Every competing enqueue/release operation must pass this same arbiter.
export class SlotLease {
 #owner=null;
 #generation=0;
 acquire(snapshot){
  if(this.#owner||!canReserveBackingSlot(4,snapshot))return null;
  return this.#owner=Object.freeze({slot:4,generation:++this.#generation});
 }
 owns(token){return !!token&&token===this.#owner;}
 allowNative(slot,token){return slot!==4||!this.#owner||this.owns(token);}
 release(token,{resourcesReleased,restoreComplete}){
  if(!this.owns(token)||!resourcesReleased||!restoreComplete)return false;
  this.#owner=null;return true;
 }
}
export function multiply(a,b){
 return Array.from({length:16},(_,i)=>{let r=i>>2,c=i%4;return [0,1,2,3].reduce((v,k)=>v+a[r*4+k]*b[k*4+c],0);});
}
export function inverse(matrix){
 if(matrix.length!==16||matrix.some(x=>!Number.isFinite(x)))throw Error('invalid matrix');
 const a=Array.from({length:4},(_,i)=>[...matrix.slice(i*4,i*4+4),...Array.from({length:4},(_,j)=>+(i===j))]);
 for(let i=0;i<4;i++){
  let k=i;for(let j=i+1;j<4;j++)if(Math.abs(a[j][i])>Math.abs(a[k][i]))k=j;
  if(Math.abs(a[k][i])<1e-10)throw Error('singular bind');
  [a[i],a[k]]=[a[k],a[i]];
  const pivot=a[i][i];a[i]=a[i].map(v=>v/pivot);
  for(let j=0;j<4;j++)if(j!==i){const v=a[j][i];a[j]=a[j].map((x,c)=>x-v*a[i][c]);}
 }
 return a.flatMap(r=>r.slice(4));
}
export function retargetBanks(oldBind,newBind,banks){
 if(banks.length!==2)throw Error('need both banks');
 const correction=multiply(newBind,inverse(oldBind));
 return banks.map(bank=>multiply(correction,bank));
}
// Reference convention for offline calculation; engine VFPU order requires proof.
export function candidateBind(scale,rotation,translation){
 const [x,y,z]=rotation,[sx,sy,sz]=scale,[tx,ty,tz]=translation;
 const c=Math.cos,s=Math.sin;
 const rx=[1,0,0,0,0,c(x),-s(x),0,0,s(x),c(x),0,0,0,0,1];
 const ry=[c(y),0,s(y),0,0,1,0,0,-s(y),0,c(y),0,0,0,0,1];
 const rz=[c(z),-s(z),0,0,s(z),c(z),0,0,0,0,1,0,0,0,0,1];
 return multiply([1,0,0,tx,0,1,0,ty,0,0,1,tz,0,0,0,1],multiply(multiply(multiply(rz,ry),rx),[sx,0,0,0,0,sy,0,0,0,0,sz,0,0,0,0,1]));
}
