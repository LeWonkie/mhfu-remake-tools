import fs from 'node:fs';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';
const H=n=>'0x'+(n>>>0).toString(16).padStart(8,'0');
export function decode(w,pc){
 const op=w>>>26,rs=(w>>>21)&31,rt=(w>>>16)&31,rd=(w>>>11)&31,fn=w&63,imm=w&65535,simm=(w<<16)>>16;
 const target=[2,3].includes(op)?(((pc+4)&0xf0000000)|((w&0x3ffffff)<<2))>>>0:[1,4,5,6,7,20,21,22,23].includes(op)?(pc+4+simm*4)>>>0:null;
 return {op,rs,rt,rd,fn,imm,simm,target};
}
export function literal(w,reg){
 const d=decode(w,0);
 if(d.rt===reg&&d.rs===0&&[8,9,13].includes(d.op))return d.op===13?d.imm:d.simm;
 if(d.op===0&&d.rd===reg&&d.rs===0&&d.rt===0&&[0x21,0x25].includes(d.fn))return 0;
 return null;
}
export function confirmationAllowed(mode,selection,blockedIndex){return mode===0||selection!==blockedIndex;}
export function verifyFucGates(buf){
 const hash=crypto.createHash('sha256').update(buf).digest('hex');
 if(hash!=='78bc66d61e1662745f0eff85a2276f4422464cac4fa66ea0f4318bd2cacc406b')throw Error('Wrong overlay hash');
 const base=buf.readUInt32LE(8),size=buf.readUInt32LE(12);
 if(base!==0x09a5a580||64+size>buf.length)throw Error('Wrong overlay layout');
 const word=a=>{if(a<base+64||a+4>base+64+size||a%4)throw Error('PC outside text');return buf.readUInt32LE(a-base)};
 const data32=a=>{if(a<base+64+size||a+4>base+buf.length||a%4)throw Error('Address outside overlay data');return buf.readUInt32LE(a-base)};
 const data16=a=>{if(a<base+64+size||a+2>base+buf.length||a%2)throw Error('Address outside overlay data');return buf.readUInt16LE(a-base)};
 const at=a=>decode(word(a),a);
 const assert=(yes,label)=>{if(!yes)throw Error('Verification failed: '+label)};
 const branch=(pc,op,rs,rt,to)=>{const d=at(pc);assert(d.op===op&&d.rs===rs&&d.rt===rt&&d.target===to,H(pc));};
 const mem=(pc,op,rs,rt,off)=>{const d=at(pc);assert(d.op===op&&d.rs===rs&&d.rt===rt&&d.simm===off,H(pc));};
 const call=(pc,to)=>{const d=at(pc);assert(d.op===3&&d.target===to,H(pc));};
 const lit=(pc,reg,val)=>assert(literal(word(pc),reg)===val,H(pc));
 const table=0x09b09e80, menuTable=0x09b0a778;
 // Interaction-selector dispatch reads a u16 at +2, bounds 22, then enters its jump table.
 mem(0x09aa88ec,37,18,3,2);
 assert(at(0x09aa88f0).op===11&&at(0x09aa88f0).imm===22,'interaction range');
 assert(data32(table+6*4)===0x09aa8dc4&&data32(table+7*4)===0x09aa8de8,'interaction cases 6/7');
 call(0x09aa8dcc,0x09ad7930);lit(0x09aa8dd0,5,0);
 call(0x09aa8df0,0x09ad7930);lit(0x09aa8df4,5,1);
 const saveArg=at(0x09ad794c),saveObj=at(0x09ad7944);
 assert(saveArg.op===0&&saveArg.fn===0x21&&saveArg.rd===16&&saveArg.rs===5&&saveArg.rt===0,'mode provenance');
 assert(saveObj.op===0&&saveObj.fn===0x21&&saveObj.rd===17&&saveObj.rs===4&&saveObj.rt===0,'object provenance');
 mem(0x09ad7974,40,17,16,0x34);
 // Menu input mask: non-zero context clears bit 3, independent from the explicit confirmation rejection.
 mem(0x09ad7b90,36,18,2,0x34);branch(0x09ad7b94,20,2,0,0x09ad7ba8);
 assert(at(0x09ad7b9c).op===12&&at(0x09ad7b9c).imm===0xfff7,'mask bit 3');
 // Explicit main selection rejection.
 mem(0x09ad7cb8,36,18,2,0x34);branch(0x09ad7cbc,4,2,0,0x09ad7d08);
 mem(0x09ad7cc4,36,18,3,0x36);lit(0x09ad7cc8,2,3);
 branch(0x09ad7ccc,21,3,2,0x09ad7d0c);
 lit(0x09ad7ce4,6,0x15);call(0x09ad7cf8,0x0888368c);
 branch(0x09ad7d00,4,0,0,0x09ad7f20);
 assert(data32(menuTable+3*4)===0x09ad7e64,'menu index3 dispatch');call(0x09ad7e68,0x09ada5e8);call(0x09ada9dc,0x09adb1e8);
 // Second selection rejection in menu index 4's handler.
 assert(data32(menuTable+4*4)===0x09ad7e78,'menu index4 dispatch');call(0x09ad7e7c,0x09addb98);
 mem(0x09addc04,36,17,2,0x34);branch(0x09addc08,20,2,0,0x09addc70);
 mem(0x09addc10,36,17,3,0x37);lit(0x09addc14,2,1);
 branch(0x09addc18,5,3,2,0x09addc6c);
 lit(0x09addc38,6,0x15);call(0x09addc5c,0x0888368c);branch(0x09addc64,4,0,0,0x09addf70);
 // Both render functions read context and conditionally substitute pointer in the descriptor.
 mem(0x09ae1438,36,4,2,0x34);branch(0x09ae1440,5,2,0,0x09ae1450);call(0x09ae1448,0x09ae14d0);
 mem(0x09ae1484,36,16,2,0x34);branch(0x09ae1488,4,2,0,0x09ae149c);
 mem(0x09ae18b0,36,4,2,0x34);branch(0x09ae18b4,20,2,0,0x09ae18cc);
 const d=0x09b05c78,n=data16(d+10),p=data32(d+12),q=0x09affda8;
 assert(n===6,'descriptor option count');
 const changed=Array.from({length:n},(_,i)=>i).filter(i=>data16(p+2*i)!==data16(q+2*i));
 return {overlay:'lobby_task',sha256:hash,interactionSelectorOffset:'0x02',interactionCases:[{index:6,call:H(0x09aa8dcc),mode:0},{index:7,call:H(0x09aa8df0),mode:1}],modeStore:{site:H(0x09ad7974),offset:'0x34'},mainGate:{site:H(0x09ad7cbc),indexOffset:'0x36',blockedIndex:3,mode:'nonzero',rejectionExit:H(0x09ad7f20),normalHandler:H(0x09ada5e8),downstreamCandidate:H(0x09adb1e8)},submenuGate:{site:H(0x09addc08),indexOffset:'0x37',blockedIndex:1,mode:'nonzero',parentIndex:4,rejectionExit:H(0x09addf70),handler:H(0x09addb98)},render:{mainOptionCount:n,alternativeTable:true,changedIndices:changed,labelsNotExtracted:true},contextInputMask:{site:H(0x09ad7b9c),clearedBit:3},confidence:'Static predicates and call targets verified against FUC hash; scene ID binding and user-facing option labels not proved.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(verifyFucGates(fs.readFileSync(process.argv[2])),null,2));
