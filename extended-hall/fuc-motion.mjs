import fs from 'node:fs';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {readElf} from './fuc-cycle.mjs';
import {decode} from './fuc-gates.mjs';
const check=(condition,label)=>{if(!condition)throw Error(label);};
export function tableOffset(slot){check(Number.isInteger(slot)&&slot>=0&&slot<6,'invalid backing slot');return 12*(slot+1);}
export function verifyMotion(elf){
 check(crypto.createHash('sha1').update(elf).digest('hex')==='2eeca67c5daa63a7bcfac0d56fc9aa23a090fa5e','FUC ELF identity');
 const read=readElf(elf), at=p=>decode(read(p),p);
 const expected=(p,fields)=>{const d=at(p);check(Object.entries(fields).every(([k,v])=>d[k]===v),'anchor '+p.toString(16));};
 expected(0x088de22c,{op:15,rt:2,imm:0x09a5});
 expected(0x088de230,{op:35,rs:2,rt:3,simm:-20964});
 expected(0x088de234,{op:9,rs:17,rt:4,simm:1});
 for(const [p,rt,rd,shift] of [[0x088de238,4,2,1],[0x088de240,2,2,2]]){expected(p,{op:0,rs:0,rt,rd,fn:0});check(((read(p)>>>6)&31)===shift,'index shift');}
 expected(0x088de23c,{op:0,rs:2,rt:4,rd:2,fn:33});
 expected(0x088de244,{op:0,rs:3,rt:2,rd:3,fn:33});
 expected(0x088de248,{op:37,rs:3,rt:2,simm:0});
 expected(0x088de24c,{op:12,rs:2,rt:2,imm:2});
 expected(0x088de250,{op:20,rs:2,rt:0,target:0x088de264});
 expected(0x088de25c,{op:35,rs:3,rt:2,simm:4});
 expected(0x088de26c,{op:43,rs:16,rt:2,simm:0x1ac});
 expected(0x0885fb70,{op:3,target:0x0885f920});
 expected(0x0885fb7c,{op:20,rs:4,rt:0,target:0x0885fb98});
 expected(0x0885fb8c,{op:3,target:0x0885fa04});
 expected(0x0885fa24,{op:12,rs:17,rt:3,imm:255});
 expected(0x0885fa3c,{op:9,rs:19,rt:16,simm:0x150});
 expected(0x0885fa40,{op:9,rs:19,rt:16,simm:0x1d0});
 for(const [p,off] of [[0x0885fa74,0x40],[0x0885fa7c,0x44],[0x0885fa84,0x48]])expected(p,{op:57,rs:3,rt:0,simm:off});
 for(const [p,target] of [[0x0885fadc,0x08863190],[0x0885faec,0x088632d0],[0x0885fb08,0x0885fa04],[0x0885fb24,0x0885fa04]])expected(p,{op:3,target});
 return {table:{globalPointerAddress:'0x09a4ae1c',slotStride:12,indexBias:1,flagMask:2,pointerOffset:4,playerPointerOffset:0x1ac,ownership:'not proven',slotOffsets:Array.from({length:6},(_,i)=>tableOffset(i))},pose:{wrapper:'0x0885fb4c',lookup:'0x0885f920',recursiveApply:'0x0885fa04',nodeBranches:[0x148,0x14c],nodeBuffers:[0x150,0x1d0],calls:['0x08863190','0x088632d0'],safeFractionalRestore:false},limitations:['No proof of ownership or generation lifetime','Pose recursion changes node-local buffers; no complete transitive side-effect audit','No staging slot or safe commit boundary proven']};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(verifyMotion(fs.readFileSync(process.argv[2])),null,2));
