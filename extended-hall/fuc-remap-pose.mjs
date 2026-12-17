import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import {readElf} from './fuc-cycle.mjs';
import {decode} from './fuc-gates.mjs';
const [elf,dir]=process.argv.slice(2);
function load(file,algorithm,hash){
 const b=fs.readFileSync(file);
 if(crypto.createHash(algorithm).update(b).digest('hex')!==hash)throw Error('build mismatch');
 return b;
}
const read=readElf(load(elf,'sha1','2eeca67c5daa63a7bcfac0d56fc9aa23a090fa5e'));
const lobby=load(path.join(dir,'lobby_task.ovl'),'sha256','78bc66d61e1662745f0eff85a2276f4422464cac4fa66ea0f4318bd2cacc406b');
const sub=load(path.join(dir,'game_sub.ovl'),'sha256','1bfb15ff106cf572afcadd56b6d68736275f316c8243affdc48d35d97f0ed522');
const lr=p=>lobby.readUInt32LE(p-lobby.readUInt32LE(8));
function verify(reader,p,expected){
 const d=decode(reader(p),p);
 if(!Object.entries(expected).every(([k,v])=>d[k]===v))throw Error('anchor failed '+p.toString(16));
}
verify(lr,0x09a746a0,{op:43,rs:3,rt:11,simm:16});
verify(lr,0x09a746b8,{op:0,rs:11,rt:7,fn:42});
verify(lr,0x09a746d0,{op:35,rs:18,rt:6,simm:0});
verify(lr,0x09a746f4,{op:3,target:0x08867050});
verify(lr,0x09a7470c,{op:35,rs:4,rt:3,simm:0});
verify(lr,0x09a74714,{op:43,rs:4,rt:5,simm:0});
verify(lr,0x09a7471c,{op:10,rs:16,simm:4});
verify(read,0x0885fc18,{op:9,rs:17,rt:4,simm:0x150});
verify(read,0x0885fc1c,{op:9,rs:17,rt:3,simm:0x1d0});
for(let i=0;i<4;i++){verify(read,0x0885fc20+i*4,{op:54,rs:4,simm:i*16});verify(read,0x0885fc30+i*4,{op:62,rs:3,simm:i*16});}
for(let i=0;i<3;i++){verify(read,0x0885fc40+i*8,{op:49,rs:17,simm:0x190+i*4});verify(read,0x0885fc44+i*8,{op:57,rs:17,simm:0x210+i*4});}
verify(read,0x08863f4c,{op:3,target:0x0885fbac});
const targets=new Set([0x0885aff0,0x0885b9d8,0x0885baf8,0x0885aec8,0x0885c334]);
function scan(b){let result=[];const base=b.readUInt32LE(8);for(let i=64;i<64+b.readUInt32LE(12);i+=4){const d=decode(b.readUInt32LE(i),base+i);if([2,3].includes(d.op)&&targets.has(d.target))result.push({site:'0x'+(base+i).toString(16),target:'0x'+d.target.toString(16)});}return result;}
console.log(JSON.stringify({remap:{mappingEntries:4,sourceCounterOffset:0xbdd,indexUsedForMappingArray:true,slot4Exclusive:false},pose:{snapshot:'0x0885fbec',call:'0x08863f4c',matrixBytes:64,vectorBytes:12,from:0x150,to:0x1d0},itemApiCalls:{lobby:scan(lobby),gameSub:scan(sub)}},null,2));
