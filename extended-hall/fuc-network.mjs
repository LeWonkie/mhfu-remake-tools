import fs from 'node:fs';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {readElf} from './fuc-cycle.mjs';
import {decode,literal} from './fuc-gates.mjs';
const hex=n=>'0x'+(n>>>0).toString(16).padStart(8,'0');
const assert=(yes,label)=>{if(!yes)throw Error('Verification failed: '+label);};
export function appearanceSpan(recordBase=0x30,recordSize=140,skip=16){assert(recordSize>=skip&&skip>=0,'record size');return {start:recordBase+skip,length:recordSize-skip,endExclusive:recordBase+recordSize};}
export function byteAt(read,address){const aligned=address&~3;return (read(aligned)>>>((address&3)*8))&255;}
export function dispatchRow(read,hi,lo,type,table,index){
 return {family:(byteAt(read,hi+index)<<8)|byteAt(read,lo+index),type:byteAt(read,type+index),handler:table===null?null:read(table+index*4)};
}
export function directReferences(words,base,targets){
 const out=[];for(let i=0;i<words.length;i++){const pc=base+i*4,d=decode(words[i]>>>0,pc);if([2,3].includes(d.op)&&targets.has(d.target))out.push({site:hex(pc),target:hex(d.target),kind:d.op===3?'call':'jump'});}return out;
}
function elfRanges(buf){
 const sh=buf.readUInt32LE(32),sz=buf.readUInt16LE(46),n=buf.readUInt16LE(48),ranges=[];
 assert(sz>=40&&sh+n*sz<=buf.length,'ELF section bounds');
 for(let i=0;i<n;i++){const p=sh+i*sz;if(buf.readUInt32LE(p+4)!==1||!(buf.readUInt32LE(p+8)&4))continue;let base=buf.readUInt32LE(p+12),off=buf.readUInt32LE(p+16),size=buf.readUInt32LE(p+20);assert(size%4===0&&off+size<=buf.length,'ELF executable section');if(size)ranges.push({base,off,size});}return ranges;
}
function overlayRange(buf){assert(buf.length>=64,'overlay header');const base=buf.readUInt32LE(8)+64,size=buf.readUInt32LE(12);assert(size%4===0&&64+size<=buf.length,'overlay bounds');return {base,off:64,size};}
function words(buf,r){return Array.from({length:r.size/4},(_,i)=>buf.readUInt32LE(r.off+i*4));}
function verifies(read){
 const at=a=>decode(read(a),a);
 return {
 call:(site,dst)=>{const d=at(site);assert(d.op===3&&d.target===dst,hex(site));},
 mem:(site,op,rs,rt,off)=>{const d=at(site);assert(d.op===op&&d.rs===rs&&d.rt===rt&&d.simm===off,hex(site));},
 lit:(site,reg,v)=>assert(literal(read(site),reg)===v,hex(site)),
 imm:(site,op,v)=>{const d=at(site);assert(d.op===op&&d.imm===v,hex(site));},
 branch:(site,op,rs,rt,dst)=>{const d=at(site);assert(d.op===op&&d.rs===rs&&d.rt===rt&&d.target===dst,hex(site));},
 };
}
export function verifyFucNetwork(elfBuf,lobbyBuf,allOverlays=[]){
 assert(crypto.createHash('sha1').update(elfBuf).digest('hex')==='2eeca67c5daa63a7bcfac0d56fc9aa23a090fa5e','ELF identity');
 assert(crypto.createHash('sha256').update(lobbyBuf).digest('hex')==='78bc66d61e1662745f0eff85a2276f4422464cac4fa66ea0f4318bd2cacc406b','lobby overlay identity');
 const e=readElf(elfBuf),r=overlayRange(lobbyBuf),l=a=>{assert(a>=r.base&&a+4<=r.base+r.size,'lobby code bounds');return lobbyBuf.readUInt32LE(a-r.base+64)},E=verifies(e),L=verifies(l);
 // Initial publication: source is first record +0x10 (not the whole 140-byte record).
 L.call(0x09a67dd0,0x0889c7d8);L.lit(0x09a67dc0,7,124);L.mem(0x09a67dd4,9,3,6,0x40);
 L.call(0x09a688ec,0x0885298c);L.call(0x09a6890c,0x0889c7d8);L.lit(0x09a688fc,7,124);L.mem(0x09a68910,9,3,6,0x40);
 E.call(0x0889c854,0x0880cd4c);E.mem(0x0889c858,9,16,4,0x38);E.lit(0x0889c85c,2,160);E.mem(0x0889c860,41,16,2,0xd8);E.call(0x0889c868,0x088b38ac);
 E.imm(0x088b38f8,9,0xbf4c);E.call(0x088b3900,0x0880cd4c);E.lit(0x088b3904,6,164);
 // Explicit publisher copies supplied payload; other native call republishes cached own entry.
 E.call(0x088a0094,0x0880cd4c);E.mem(0x088a0098,9,19,4,0x20);E.call(0x088a009c,0x088b3a24);
 E.call(0x088a062c,0x088b3a24);E.mem(0x088a0630,9,2,4,0x59c);
 E.lit(0x088b3a6c,4,41);E.call(0x088b3a9c,0x088b27c4);E.call(0x088b3aa8,0x088b4324);
 E.call(0x088b4368,0x088b2c28);E.lit(0x088b436c,5,8);E.call(0x088b4374,0x088b3060);
 E.mem(0x088b3074,37,5,16,0xa0);E.call(0x088b3080,0x088b2da8);E.call(0x088b3090,0x088b2e1c);
 E.call(0x088b4384,0x088b2ec4);E.call(0x088b2f34,0x088b07dc);E.call(0x088b1640,0x088b093c);E.call(0x088b09f0,0x088ade28);E.call(0x088ade78,0x0890beb0);
 const tx=dispatchRow(e,0x089afa20,0x089afa48,0x089afac0,null,8),rx=dispatchRow(e,0x089af910,0x089af938,0x089af960,0x089af988,8);
 assert(tx.family===rx.family&&tx.type===rx.type&&tx.family===0x6101&&tx.type===0x10&&rx.handler===0x088b24f4,'wire dispatch row');
 // Receiver physical wrapper, dispatch, length bound, cache update, and callback.
 E.call(0x088addd0,0x0890bec0);E.call(0x088b0674,0x088addac);E.call(0x088b2b04,0x088b0614);E.call(0x088b1674,0x088b29cc);E.call(0x088b1684,0x088b1720);E.call(0x088b18ec,0x088b1918);
 E.imm(0x088b198c,9,0xf988);E.mem(0x088b1994,35,2,2,0);E.call(0x088b2524,0x088b3108);
 E.lit(0x088b3134,5,160);E.call(0x088b3138,0x088b31a4);E.call(0x088b31f0,0x0880cd4c);
 E.call(0x088b2540,0x088b27c4);E.call(0x088b27fc,0x088b32ac);E.lit(0x088b2810,5,41);E.imm(0x088b280c,9,0x20);E.imm(0x088b283c,10,4);E.imm(0x088b2844,9,0xc8);
 E.call(0x088b2560,0x088b4400);E.call(0x088b4484,0x088b98ac);E.lit(0x088b4488,4,0x12);E.lit(0x0889c9a0,4,0x12);E.imm(0x0889c9a4,9,0xf174);E.call(0x0889c9a8,0x088b39d4);
 E.call(0x0889f1b8,0x088b3ac4);E.call(0x0889f2d8,0x0880cd4c);E.mem(0x0889f2d0,9,2,4,0x59c);E.lit(0x0889f2dc,6,164);
 // New peer acquisition and remote materialization. Existing peer branch instead decrements timeout.
 L.call(0x09a69284,0x0889c330);E.imm(0x0889c5dc,10,4);
 L.branch(0x09a692f0,4,2,0,0x09a693d0);L.call(0x09a693c0,0x09a77c28);L.mem(0x09a693b0,9,2,6,0x20);L.call(0x09a693d8,0x088df804);
 L.mem(0x09a693fc,35,2,3,0x10f4);L.mem(0x09a69408,43,2,3,0x10f4);
 L.lit(0x09a77c4c,8,1);L.mem(0x09a77c50,43,7,8,0);L.mem(0x09a77c54,43,7,5,4);
 L.imm(0x09a77cec,9,0x2c);L.lit(0x09a77cf0,8,15);L.call(0x09a77bcc,0x09a78808);
 L.call(0x09a78854,0x088df804);L.call(0x09a7887c,0x088de354);L.mem(0x09a788ac,40,2,5,0x30);
 L.mem(0x09a788e0,40,4,3,0x40);L.imm(0x09a78960,9,0x34);L.imm(0x09a78964,9,0x2c);L.lit(0x09a78968,5,15);L.mem(0x09a78978,41,6,4,0);L.mem(0x09a7897c,41,6,3,2);
 L.call(0x09a78a10,0x088de504);L.call(0x09a78a38,0x088de884);L.call(0x09a78a60,0x088ddf50);L.call(0x09a78a70,0x088df804);L.call(0x09a78aa8,0x088a072c);L.call(0x09a78ab0,0x09a78690);
  const arcade=allOverlays.find(([name])=>name==='arcade_task.ovl');
 let arcadeEvidence=null;
 if(arcade){
  const b=arcade[1];assert(crypto.createHash('sha256').update(b).digest('hex')==='c129f3294b71a133b632ad68d574197648bc557bb66f309cf4a2d302be42ab68','arcade identity');
  const ar=overlayRange(b),rd=a=>{assert(a>=ar.base&&a+4<=ar.base+ar.size,'arcade code bounds');return b.readUInt32LE(a-ar.base+64)},A=verifies(rd);
  A.mem(0x09a667a4,35,2,3,0x7508);A.lit(0x09a667a8,6,124);A.mem(0x09a667b0,35,2,4,0x7284);A.mem(0x09a667b8,9,3,5,0x40);
  const j=decode(rd(0x09a667b4),0x09a667b4);assert(j.op===2&&j.target===0x0889ff64,'arcade fresh publication wrapper');
  arcadeEvidence={overlay:'arcade_task',wrapper:hex(0x09a667a0),tailJump:hex(0x09a667b4),source:'GameSys+0x40',length:124};
 }
 const targets=new Set([0x0889ff64,0x09a77c28,0x088a0570]),refs=[];
 for(const range of elfRanges(elfBuf))for(const q of directReferences(words(elfBuf,range),range.base,targets))refs.push({module:'eboot',...q});
 for(const [name,b] of allOverlays){const range=overlayRange(b);for(const q of directReferences(words(b,range),range.base,targets))refs.push({module:name,...q});}
 return {source:appearanceSpan(),initialPublication:{builder:hex(0x0889c7d8),descriptorPayloadOffset:56,appearanceLength:124,outerPayloadMax:160,localTransportCopy:hex(0x088b38ac)},updatePublisher:{freshCandidate:hex(0x0889ff64),arcadeEvidence,cachedRepublisher:hex(0x088a0570),updateBuilder:hex(0x088b3a24),serializer:hex(0x088b4324),wireFamily:hex(tx.family),wireType:tx.type,send:hex(0x0890beb0)},receive:{physical:hex(0x0890bec0),dispatch:hex(0x088b1918),handler:hex(rx.handler),maxPayload:160,peerCacheUpdate:hex(0x088b27c4),entryStride:200,entries:4,event:18,lobbyCallback:hex(0x0889f174),lobbyCacheOffset:hex(0x59c)},remote:{slotReconcile:hex(0x0889c330),newSlotEnqueue:hex(0x09a77c28),jobType:1,apply:hex(0x09a78808),recordBase:0x30,recordStride:140,equipmentOffsetWithinRecord:48,modelLoad:hex(0x088de504),modelBind:hex(0x088ddf50),existingSlotPath:hex(0x09a693d0),existingSlotEquipmentReloadProven:false},crossReferences:{overlaysScanned:allOverlays.length,refs},limits:'Static dataflow and direct calls only. Fresh advertisement and live same-peer reload are not shown connected to local equipment completion.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const [elf,dir]=process.argv.slice(2),names=fs.readdirSync(dir).filter(n=>n.endsWith('.ovl')),all=names.map(n=>[n,fs.readFileSync(dir+'/'+n)]);console.log(JSON.stringify(verifyFucNetwork(fs.readFileSync(elf),fs.readFileSync(dir+'/lobby_task.ovl'),all),null,2));}


