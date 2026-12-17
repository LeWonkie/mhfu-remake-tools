import fs from 'node:fs';
import crypto from 'node:crypto';
import {decode} from './fuc-gates.mjs';
const b=fs.readFileSync(process.argv[2]);
if(crypto.createHash('sha1').update(b).digest('hex')!=='2eeca67c5daa63a7bcfac0d56fc9aa23a090fa5e') throw Error('build mismatch');
const sh=b.readUInt32LE(32),size=b.readUInt16LE(46),n=b.readUInt16LE(48),idx=b.readUInt16LE(50);
const names=b.readUInt32LE(sh+idx*size+16), str=(o)=>b.subarray(o,b.indexOf(0,o)).toString();
const sections=Array.from({length:n},(_,i)=>{const p=sh+i*size;return {name:str(names+b.readUInt32LE(p)),type:b.readUInt32LE(p+4),flags:b.readUInt32LE(p+8),addr:b.readUInt32LE(p+12),off:b.readUInt32LE(p+16),size:b.readUInt32LE(p+20)}});
const fileOffset=(a,len)=>{const s=sections.find(s=>s.type===1&&a>=s.addr&&a+len<=s.addr+s.size);if(!s)throw Error('unmapped');return s.off+a-s.addr};
const u=(a)=>b.readUInt32LE(fileOffset(a,4)), bytes=(a)=>b[fileOffset(a,1)], half=(a)=>b.readUInt16LE(fileOffset(a,2));
const code=a=>sections.some(s=>s.type===1&&(s.flags&4)&&a>=s.addr&&a+4<=s.addr+s.size&&a%4===0);
const mod=sections.find(x=>['.rodata.sceModuleInfo','.sceModuleInfo'].includes(x.name));
const importTable=new Map();
const nids=new Map(fs.readFileSync(process.argv[3],'utf8').split(/\r?\n/).filter(l=>l&&!l.startsWith('#')).map(l=>{const [lib,nid,name]=l.split(',');return [lib+':'+Number(nid),name]}));
for(let p=u(mod.addr+44),end=u(mod.addr+48);p<end;){const lib=str(fileOffset(u(p),1)),count=half(p+10),nid=u(p+12),stub=u(p+16);for(let i=0;i<count;i++)importTable.set(stub+8*i,{library:lib,name:nids.get(lib+':'+u(nid+4*i))??'unknown'});p+=Math.max(20,bytes(p+8)*4);}
const resolved = new Map([
 [0x08864174,[u(0x089b5bd4+12)]], [0x088604dc,[u(0x089b5bd4+12)]], [0x08860508,[u(0x089b5bd4+12)]], [0x0884eeb8,[u(0x089b5c78+24)]],
 [0x08867468,[u(0x089b5c78+24)]],
 [0x08867530,[u(0x089b5c78+52)]],
 [0x08867558,[u(0x089b5c78+56)]],
 [0x088517e4,Array.from({length:6},(_,i)=>u(0x0892eac4+i*4))],
 [0x088d8cf4,Array.from({length:6},(_,i)=>u(0x0892fb4c+i*4))],
]);
function scan(entry,limit=30000){
 const seen=new Set(),queue=[entry], imports=new Map(),indirect=new Set(),unmapped=new Set(),syscall=new Set();
 while(queue.length&&seen.size<limit){const pc=queue.pop();if(seen.has(pc))continue;const imp=importTable.get(pc);if(imp){imports.set(pc,imp);continue;}if(!code(pc)){unmapped.add(pc);continue;}seen.add(pc);const d=decode(u(pc),pc);
 const delay=()=>{const a=pc+4;if(!code(a)){unmapped.add(a);return;}const x=decode(u(a),a);if(x.op===0&&x.fn===12)syscall.add(a);if(x.op===0&&[8,9].includes(x.fn))indirect.add(a);};
 if(d.op===0&&d.fn===8){delay();if(pc===0x088de584){const table=0x0892fba4;for(let i=0;i<8;i++)queue.push(u(table+4*i));}else if(resolved.has(pc))queue.push(...resolved.get(pc));else if(d.rs!==31)indirect.add(pc);continue;}
 if(d.op===0&&d.fn===9){delay();if(resolved.has(pc))queue.push(...resolved.get(pc));else indirect.add(pc);queue.push(pc+8);continue;}
 if(d.op===0&&d.fn===12){syscall.add(pc);queue.push(pc+4);continue;}
 if(d.op===2||d.op===3){delay();queue.push(d.target);if(d.op===3)queue.push(pc+8);continue;}
 if([1,4,5,6,7,20,21,22,23].includes(d.op)&&d.target!==null){delay();queue.push(d.target);if(!(d.op===4&&d.rs===0&&d.rt===0))queue.push(pc+8);continue;}
 if([16,17,18].includes(d.op)&&d.rs===8){delay();queue.push((pc+4+d.simm*4)>>>0,pc+8);continue;}
 queue.push(pc+4);
 }
 return {visited:seen.size,limitReached:queue.length>0,indirect:indirect.size,indirectSites:[...indirect].map(x=>x.toString(16)),unmapped:unmapped.size,syscalls:syscall.size,imports:[...imports.values()].map(x=>x.library+'.'+x.name).sort()};
}
const probes={clearBody:0x08868490,clearWeapon:0x08868678,exchangeResources:0x08867050,bindBody:0x08867ec0,bindWeapon:0x0886822c,loadSlot:0x088de504,releaseSlot:0x088dde7c,restoreIntegerMotion:0x08863e68};
console.log(JSON.stringify(Object.fromEntries(Object.entries(probes).map(([name,entry])=>[name,scan(entry)])),null,2));




