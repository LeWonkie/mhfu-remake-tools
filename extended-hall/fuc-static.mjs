import fs from 'node:fs';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';
const hex=n=>'0x'+(n>>>0).toString(16).padStart(8,'0');
export function executableSections(buf){
 if(buf.length<52||buf.readUInt32LE(0)!==0x464c457f||buf[4]!==1||buf[5]!==1||buf.readUInt16LE(18)!==8)throw Error('Expected ELF32 little-endian MIPS');
 const shoff=buf.readUInt32LE(32), entsz=buf.readUInt16LE(46), n=buf.readUInt16LE(48);
 if(entsz<40||shoff+n*entsz>buf.length)throw Error('Invalid section table');
 const out=[];for(let i=0;i<n;i++){
  const p=shoff+i*entsz,type=buf.readUInt32LE(p+4),flags=buf.readUInt32LE(p+8),va=buf.readUInt32LE(p+12),off=buf.readUInt32LE(p+16),size=buf.readUInt32LE(p+20);
  if(type===1&&(flags&4)&&size>0) {if(off+size>buf.length||size%4)throw Error('Invalid executable section');out.push({va,off,size});}
 }if(!out.length)throw Error('No executable section');return out;
}
export function scanWords(words,base,singleton,targets,fields){
 const hits=[], calls=[],anchors=[], unprovenActiveStores=[]; let start=null;const reg=new Map();
 for(let i=0;i<words.length;i++){
  const pc=base+i*4,w=words[i]>>>0,op=w>>>26,rs=(w>>>21)&31,rt=(w>>>16)&31,rd=(w>>>11)&31,fn=w&63,imm=(w<<16)>>16;
  if([40,41,43,57].includes(op)&&imm>=0x4c0&&imm<0x508)unprovenActiveStores.push({pc:hex(pc),offset:hex(imm),candidateEntry:start===null?null:hex(start)}); if(op===9&&rs===29&&rt===29&&imm<0){start=pc;reg.clear();}
  const v=reg.get(rs);
  if(op===15)reg.set(rt,{kind:'constant',value:(w&65535)<<16>>>0});
  else if(op===35&&v?.kind==='constant'&&((v.value+imm)>>>0)===singleton){reg.set(rt,{kind:'gameSys',value:0});anchors.push({pc:hex(pc),candidateEntry:start===null?null:hex(start)});}
  else if((op===9||op===8)&&v){reg.set(rt,{kind:v.kind,value:v.value+imm});if(v.kind==='gameSys'&&fields.some(f=>v.value+imm>=f.from&&v.value+imm<f.to))hits.push({pc:hex(pc),candidateEntry:start===null?null:hex(start),kind:'address',offset:hex(v.value+imm)});}
  else if(op===0&&[0x21,0x25].includes(fn)&&(rs===0||rt===0)){const a=reg.get(rs||rt);if(a)reg.set(rd,a);else reg.delete(rd);}
  else {
   if(v?.kind==='gameSys'&&[32,33,35,36,37,40,41,43,49,57].includes(op)){
    const offset=v.value+imm;if(fields.some(f=>offset>=f.from&&offset<f.to))hits.push({pc:hex(pc),candidateEntry:start===null?null:hex(start),kind:[40,41,43,57].includes(op)?'store':'load',offset:hex(offset)});
   }
   if(op===3){const target=((pc+4)&0xf0000000)|((w&0x03ffffff)<<2);if(targets.has(target>>>0))calls.push({pc:hex(pc),candidateEntry:start===null?null:hex(start),target:hex(target),label:targets.get(target>>>0)});for(const r of [2,3,4,5,6,7,8,9,10,11,12,13,14,15,24,25,31])reg.delete(r);}
   else if(op===0){if(rd)reg.delete(rd);if(fn===8||fn===9)reg.clear();}
   else if(![2,4,5,6,7,1,40,41,43,49,57].includes(op)){reg.delete(rt);}
  }
  // No control-flow proof: discard inferred pointer state at branch/jump boundaries.
  if([1,2,4,5,6,7,20,21,22,23].includes(op))reg.clear();
 }
 return {hits,calls,anchors,unprovenActiveStores};
}
export function analyze(buf,expected,targets){
 const hash=crypto.createHash('sha1').update(buf).digest('hex');if(hash!==expected.toLowerCase())throw Error('Executable hash mismatch');
 const fields=[{from:0x4c0,to:0x508},{from:0x30,to:0x260},{from:0x548,to:0x3428}];
 const sections=executableSections(buf);return {sha1:hash,sections:sections.map(({va,size})=>({base:hex(va),size})),results:sections.map(s=>scanWords(Array.from({length:s.size/4},(_,i)=>buf.readUInt32LE(s.off+i*4)),s.va,0x089c7508,targets,fields))};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const targets=new Map([[0x0880cd4c,"JP local decomp memcpy"],[0x088517a8,'JP candidate body model'],[0x08851b68,'JP candidate has armor'],[0x08851e4c,'JP candidate weapon model'],[0x08851f18,'JP candidate skin'],[0x0885dd94,'JP candidate eligibility'],[0x08866aa4,'JP candidate reserve memory'],[0x08866f64,'JP candidate acquire weapon'],[0x08867ec0,'JP candidate bind models'],[0x0886822c,'JP candidate bind weapon'],[0x08868490,'JP candidate clear model'],[0x08868678,'JP candidate clear weapon'],[0x088d63cc,'JP candidate equipment colors'],[0x088d939c,'JP candidate plate skill'],[0x088df804,'JP local decomp getPlayerPtr']]);
 for(const v of [0x09ae5598,0x09adb1e8,0x09ad79e0,0x09ad8008,0x09ad8850,0x09a9c3d0,0x09aa1668,0x09a78b70,0x088d903c,0x088ddf50,0x088de354,0x088de504])targets.set(v,"discovered candidate"); const out=analyze(fs.readFileSync(process.argv[2]),'2eeca67c5daa63a7bcfac0d56fc9aa23a090fa5e',targets);
  if(process.argv[3]){
  const manifest=fs.readFileSync(process.argv[3]+'/overlays.toml','utf8');
  out.overlays=[];
  for(const match of manifest.matchAll(/\[\[overlay\]\]\s+name = "([^"]+)"\s+file_id = (\d+)\s+load_address = (0x[0-9A-F]+)\s+text_size = (0x[0-9A-F]+)/gi)){
   const [_,name,id,base,text]=match;if(!['lobby_task.ovl','game_task.ovl','game_sub.ovl'].includes(name))continue;
   const bytes=fs.readFileSync(process.argv[3]+'/'+name), n=Number(text);
   if(n%4||64+n>bytes.length||bytes.readUInt32LE(8)!==Number(base)||bytes.readUInt32LE(12)!==n)throw Error('bad overlay metadata');
   const result=scanWords(Array.from({length:n/4},(_,i)=>bytes.readUInt32LE(64+i*4)),Number(base)+64,0x089c7508,targets,[{from:0x4c0,to:0x508},{from:0x30,to:0x260},{from:0x548,to:0x3428},{from:0x4300,to:0x4a80}]);
   out.overlays.push({name,id:Number(id),base,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),...result});
  }
 }
 console.log(JSON.stringify(out,null,2));
}



