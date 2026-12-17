import fs from 'node:fs';
import {readElf} from './fuc-cycle.mjs';
import {decode} from './fuc-gates.mjs';
import crypto from 'node:crypto';
import path from 'node:path';
const [elf,dir]=process.argv.slice(2);
function input(file,alg,hash){const b=fs.readFileSync(file);if(crypto.createHash(alg).update(b).digest('hex')!==hash)throw Error('wrong build');return b;}
const read=readElf(input(elf,'sha1','2eeca67c5daa63a7bcfac0d56fc9aa23a090fa5e'));
const sub=input(path.join(dir,'game_sub.ovl'),'sha256','1bfb15ff106cf572afcadd56b6d68736275f316c8243affdc48d35d97f0ed522');
const hex=n=>'0x'+n.toString(16);
const sr=p=>sub.readUInt32LE(p-sub.readUInt32LE(8));
const children=[0x09c18958,0x09c18b10,0x09c18fe8,0x09c19168,0x09c195e0,0x09c198f0];
const kitchen=[];
for(let i=0;i<5;i++){
 const constants=new Map(),calls=new Set(),stores=[];
 for(let p=children[i];p<children[i+1];p+=4){
 const d=decode(sr(p),p);
 if(d.op===3)calls.add(hex(d.target));
 if(d.op===15)constants.set(d.rt,d.imm*65536);
 else if(d.op===13&&constants.has(d.rs)){
 const v=(constants.get(d.rs)|d.imm)>>>0;constants.set(d.rt,v);
 if(v>=0x68000&&v<0x70000)stores.push({site:hex(p),offset:hex(v)});
 }else if([8,9,12,32,33,35,36,37].includes(d.op))constants.delete(d.rt);
 else if(d.op===0)constants.delete(d.rd);
 }
 kitchen.push({start:hex(children[i]),endExclusive:hex(children[i+1]),directTargets:[...calls],constructedOffsets:stores});
}
const phase=[];
for(let p=0x088637bc;p<0x08863e68;p+=4){
 const d=decode(read(p),p);
 if(d.op===57&&d.rs!==29)phase.push({site:hex(p),baseRegister:d.rs,offset:d.simm,floatRegister:d.rt});
}
function verify(reader,site,fields){
 const instruction=decode(reader(site),site);
 if(!Object.entries(fields).every(([key,v])=>instruction[key]===v))throw Error('anchor '+hex(site));
}
verify(sr,0x09c190f0,{op:35,rt:5,simm:0x7508});
verify(sr,0x09c190fc,{op:15,rt:4,imm:7});
verify(sr,0x09c19108,{op:40,rs:4,rt:6,imm:0x9942});
verify(sr,0x09c19120,{op:40,rs:4,rt:5,simm:0xa9});
verify(sr,0x09c191c4,{op:36,rs:3,imm:0x9942});
verify(read,0x08863884,{op:49,rs:17,rt:1,simm:0x34});
verify(read,0x08863890,{op:57,rs:17,rt:1,simm:0x34});
verify(read,0x088638b0,{op:43,rs:17,rt:2,simm:0x30});
verify(read,0x088638c8,{op:57,rs:17,rt:0,simm:0x10});
const arcade=input(path.join(dir,'arcade_task.ovl'),'sha256','c129f3294b71a133b632ad68d574197648bc557bb66f309cf4a2d302be42ab68');
const ar=p=>arcade.readUInt32LE(p-arcade.readUInt32LE(8));
for(const [site,target] of [[0x09a5ab24,0x088de504],[0x09a5ab44,0x088ddf50]]){
 verify(ar,site,{op:3,target});verify(ar,site+4,{rt:5,rs:0,imm:5});
}
console.log(JSON.stringify({kitchen,phase,arcadeSlot:5,skillWrite:'GameSys+0x69942+i',mirrorWrite:'GameSys+0xa9+i',blendAccumulator:'chain+0x34'},null,2));

