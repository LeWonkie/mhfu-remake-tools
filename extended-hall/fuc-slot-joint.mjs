import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {readElf} from './fuc-cycle.mjs';
import {decode} from './fuc-gates.mjs';

export function matchPoseNodes(oldNodes,newNodes){
 // Synthetic metadata only. Keys are qualified by model part and ancestry.
 // Equal keys alone cannot establish equivalent local coordinate systems.
 const index=nodes=>{
  const byKey=new Map();
  for(const node of nodes){
   const key=JSON.stringify([node.part,node.ancestry,node.key]);
   if(byKey.has(key))return null;
   byKey.set(key,node);
  }
  return byKey;
 };
 const old=index(oldNodes),fresh=index(newNodes);
 if(!old||!fresh||old.size!==fresh.size)return {compatible:false};
 for(const [key,prior] of old){
  const next=fresh.get(key);
  if(!next||typeof prior.bindSignature!=='string'||!prior.bindSignature||
      prior.bindSignature!==next.bindSignature)return {compatible:false};
 }
 return {compatible:true,count:old.size};
}
export function canReserveBackingSlot(slot,state){
 // Necessary gate, not a runtime reservation or proof of atomicity.
 return Number.isInteger(slot)&&slot>=4&&slot<6&&
  ['entities','records','resourceOwners','queuedJobs','reserved'].every(
   field=>Array.isArray(state[field])&&!state[field].includes(slot));
}
function verify(elf,overlay){
 const hash=(b,a)=>crypto.createHash(a).update(b).digest('hex');
 if(hash(elf,'sha1')!=='2eeca67c5daa63a7bcfac0d56fc9aa23a090fa5e'||hash(overlay,'sha256')!=='1bfb15ff106cf572afcadd56b6d68736275f316c8243affdc48d35d97f0ed522')throw Error('build mismatch');
 const read=readElf(elf);
 const check=(p,expected)=>{const d=decode(read(p),p);if(!Object.entries(expected).every(([k,v])=>d[k]===v))throw Error('anchor '+p.toString(16));};
 check(0x088de314,{op:36,rs:3,simm:0x30});
 check(0x088de328,{op:3,target:0x088ddf50});
 check(0x088de32c,{op:0,rs:16,rd:5,fn:33});
 check(0x088de334,{op:10,rs:16,simm:6});
 check(0x0885f928,{op:37,rs:5,simm:0x114});
 check(0x0885f92c,{op:20,rs:2,rt:6});
 check(0x0885f938,{op:35,rs:5,simm:0x14c});
 check(0x0885f94c,{op:35,rs:5,simm:0x148});
 check(0x0885f978,{op:35,rs:5,simm:0x144});
 const base=overlay.readUInt32LE(8),indirect=[],singletonLoads=[];
 for(let i=0x1cb8;i<0x6540;i+=4){
  const d=decode(overlay.readUInt32LE(i),base+i);
  if(d.op===0&&d.fn===9)indirect.push(base+i);
  if(d.op===35&&d.simm===-8928)singletonLoads.push(base+i);
 }
 return {slot4:{nativeConditionalCreation:true,loopCount:6,actualHallOccupancy:'runtime unverified'},joint:{keyOffset:0x114,parent:0x144,sibling:0x148,child:0x14c,assetEquivalenceProven:false},kitchenCandidateRange:{indirectJalr:indirect,itemManagerLowHalfLoads:singletonLoads}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(verify(fs.readFileSync(process.argv[2]),fs.readFileSync(path.join(process.argv[3],'game_sub.ovl'))),null,2));
