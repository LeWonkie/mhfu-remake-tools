import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import {readElf} from './fuc-cycle.mjs';
function load(file,algo,hash){
  const b=fs.readFileSync(file);
  if(crypto.createHash(algo).update(b).digest('hex')!==hash)throw Error('Build mismatch');
  return b;
}
const [elfPath,dir]=process.argv.slice(2);
const elf=load(elfPath,'sha1','2eeca67c5daa63a7bcfac0d56fc9aa23a090fa5e');
const lobby=load(path.join(dir,'lobby_task.ovl'),'sha256','78bc66d61e1662745f0eff85a2276f4422464cac4fa66ea0f4318bd2cacc406b');
const sub=load(path.join(dir,'game_sub.ovl'),'sha256','1bfb15ff106cf572afcadd56b6d68736275f316c8243affdc48d35d97f0ed522');
const hex=n=>'0x'+n.toString(16);
const base=sub.readUInt32LE(8), edges=[];
for(let i=64;i<64+lobby.readUInt32LE(12);i+=4){
 const word=lobby.readUInt32LE(i), target=(word&0x3ffffff)*4;
 if(word>>>26===3 && target>=base+0x1cb8 && target<base+0x6540)
 edges.push({site:hex(lobby.readUInt32LE(8)+i),target:hex(target),insideJpPlayerKitchen:i>=0x52470&&i<0x52b48});
}
const read=readElf(elf), refs=[],sh=elf.readUInt32LE(32);
for(let s=0;s<elf.readUInt16LE(48);s++){
 const h=sh+s*elf.readUInt16LE(46);
 if(elf.readUInt32LE(h+4)!==1||!(elf.readUInt32LE(h+8)&4))continue;
 const start=elf.readUInt32LE(h+12),end=start+elf.readUInt32LE(h+20);
 for(let p=start;p<end;p+=4){
 const w=read(p);
 if(w>>>26!==15||(w&65535)!==0x9a5)continue;
 const reg=(w>>>16)&31;
 for(let q=p+4;q<Math.min(end,p+20);q+=4){
 const x=read(q),op=x>>>26;
 if((op===35||op===43)&&((x>>>21)&31)===reg&&(x&65535)===0xae1c)
 refs.push({upper:hex(p),site:hex(q),access:op===35?'load':'store'});
 }
 }
}
console.log(JSON.stringify({descriptorCandidates:refs,lobbyCallsIntoJpKitchenRange:edges},null,2));
