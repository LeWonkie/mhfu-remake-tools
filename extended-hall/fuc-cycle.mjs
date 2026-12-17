import fs from 'node:fs';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {decode,literal,verifyFucGates} from './fuc-gates.mjs';
const hex=n=>'0x'+(n>>>0).toString(16).padStart(8,'0');
const assert=(pass,label)=>{if(!pass)throw Error('Verification failed: '+label);};
export function readElf(buf){
 assert(buf.length>=52&&buf.readUInt32LE(0)===0x464c457f&&buf[4]===1&&buf[5]===1&&buf.readUInt16LE(18)===8,'ELF32 LE MIPS');
 const sh=buf.readUInt32LE(32),sz=buf.readUInt16LE(46),n=buf.readUInt16LE(48),sections=[];
 assert(sz>=40&&sh+n*sz<=buf.length,'section bounds');
 for(let i=0;i<n;i++){const p=sh+i*sz;if(buf.readUInt32LE(p+4)!==1)continue;const addr=buf.readUInt32LE(p+12),off=buf.readUInt32LE(p+16),size=buf.readUInt32LE(p+20);assert(off+size<=buf.length,'section contents');if(size)sections.push({addr,off,size});}
 return a=>{const s=sections.find(s=>a>=s.addr&&a+4<=s.addr+s.size);assert(s,'ELF address '+hex(a));return buf.readUInt32LE(s.off+a-s.addr);};
}
function overlay(buf,hash){
 assert(crypto.createHash('sha256').update(buf).digest('hex')===hash,'overlay hash');
 const base=buf.readUInt32LE(8),size=buf.readUInt32LE(12);
 assert(64+size<=buf.length,'overlay bounds');
 const off=(a,n)=>{assert(a>=base+64&&a+n<=base+buf.length,'overlay address '+hex(a));return a-base;};
 return {base,size,read:a=>buf.readUInt32LE(off(a,4)),u16:a=>buf.readUInt16LE(off(a,2)),i8:a=>buf.readInt8(off(a,1)),hash};
}
export function returnAddress(read,pc){
 const a=decode(read(pc),pc),j=decode(read(pc+4),pc+4),d=decode(read(pc+8),pc+8);
 assert(a.op===15&&a.rt===2&&j.op===0&&j.fn===8&&j.rs===31&&d.op===9&&d.rs===2&&d.rt===2,'constant-return function');
 return (((a.imm<<16)>>>0)+d.simm)>>>0;
}
export function interactionTypes(get32,get16,get8,defs){
 const table=get32(defs+0x10),count=get8(defs+0x3e);
 assert(count>=0&&count<=64,'interaction count');const types=[];
 for(let i=0;i<count;i++)types.push(get16(table+i*24+2));
 return {table:hex(table),count,types};
}
function verifies(read){
 const at=a=>decode(read(a),a);
 return {
  call:(site,target)=>{const d=at(site);assert(d.op===3&&d.target===target,hex(site));},
  mem:(site,op,rs,rt,off)=>{const d=at(site);assert(d.op===op&&d.rs===rs&&d.rt===rt&&d.simm===off,hex(site));},
  imm:(site,op,value)=>{const d=at(site);assert(d.op===op&&d.imm===value,hex(site));},
  lit:(site,reg,value)=>assert(literal(read(site),reg)===value,hex(site)),
  branch:(site,op,rs,rt,target)=>{const d=at(site);assert(d.op===op&&d.rs===rs&&d.rt===rt&&d.target===target,hex(site));},
 };
}
export function verifyFucCycle(elfBuf,lobbyBuf,houseBuf,hallBuf){
 assert(crypto.createHash('sha1').update(elfBuf).digest('hex')==='2eeca67c5daa63a7bcfac0d56fc9aa23a090fa5e','FUC ELF hash');
 const e=readElf(elfBuf),l=overlay(lobbyBuf,'78bc66d61e1662745f0eff85a2276f4422464cac4fa66ea0f4318bd2cacc406b');
 const h=overlay(houseBuf,'f8bdaf08faa4905d84665092cde3821a8d468b727a828e813e8d3e69746b3232'),g=overlay(hallBuf,'65f2dd2ad6759f977cd6f08ac19bad4e2cfe7acca9830711afa886a2a9442a13');
 const gates=verifyFucGates(lobbyBuf),L=verifies(l.read),E=verifies(e);
 // Stage method and interaction-record access observed in the selected-player path.
 L.mem(0x09aaa16c,35,25,25,0x28);L.mem(0x09aaa178,35,2,17,0x10);L.mem(0x09aaa1a0,32,2,3,0x3e);L.mem(0x09aaa244,43,18,17,0x554);L.imm(0x09aaa258,9,0x18);
 const scenes=[{name:'house',stage:66,vt:0x089bd74c,ov:h,type:6,expectedMethod:0x09d5e1c8},{name:'hall',stage:85,vt:0x089be540,ov:g,type:7,expectedMethod:0x09d5e260}].map(x=>{
  const method=e(x.vt+0x28);assert(method===x.expectedMethod,'stage method '+x.name);const defs=returnAddress(x.ov.read,method),records=interactionTypes(x.ov.read,x.ov.u16,x.ov.i8,defs);
  assert(records.types.filter(v=>v===x.type).length===1&&!records.types.includes(x.type===6?7:6),'distinct item box interaction '+x.name);
  return {name:x.name,stage:x.stage,vtable:hex(x.vt),definitionsMethod:hex(method),definitions:hex(defs),interactionCount:records.count,boxType:x.type,mode:gates.interactionCases.find(y=>y.index===x.type).mode};
 });
 // Individual selection and set confirmation share 0x09a9c3d0.
 L.call(0x09ada9b4,0x09adaac8);L.call(0x09ada9dc,0x09adb1e8);L.call(0x09adac7c,0x0885ca48);
 L.call(0x09adb07c,0x088507ac);L.branch(0x09adb08c,21,2,5,0x09adb120);L.call(0x09adb110,0x09a9c3d0);
 L.imm(0x09adbc00,12,0x2000);L.branch(0x09adbc04,20,2,0,0x09adbd04);L.mem(0x09adbc0c,36,17,2,0x47);L.branch(0x09adbc10,21,2,0,0x09adbcc0);
 L.mem(0x09adbc8c,36,17,3,0x7f);L.call(0x09adbca4,0x09ae6ff0);L.imm(0x09adbca8,9,0x47d4);L.call(0x09adbcb0,0x09a9c3d0);
 // Selected-set routine, exact equipped-box stride and materialization.
 L.mem(0x09ae7010,37,5,5,0);L.call(0x09ae7024,0x088507ac);L.call(0x09ae705c,0x088507ac);L.mem(0x09ae7084,36,7,3,0x548);L.mem(0x09ae7088,40,6,3,0x4cc);L.imm(0x09ae70f0,9,0x0c);L.imm(0x09ae7144,10,5);
 E.mem(0x088507c4,36,3,2,0xa8);E.mem(0x088507cc,36,3,2,0xa9);E.imm(0x088507d8,11,7);
 E.call(0x08850874,0x08850b78);E.call(0x088508dc,0x08850c48);E.call(0x088508f0,0x08850b78);E.call(0x08850970,0x08850b78);E.call(0x088509f0,0x08850b78);E.call(0x08850a70,0x08850b78);E.call(0x08850af0,0x08850b78);E.mem(0x08850ba0,36,3,2,0xa8);
 // Verify actual set traversal in separate leaf function, not nearest prologue.
 L.mem(0x09ae57a4,37,10,3,0x4334);L.imm(0x09ae5818,11,20);L.imm(0x09ae5820,9,32);
 // Copy local record then enqueue job. Exact 72 bytes and no packet conclusion.
 L.call(0x09a9c3dc,0x08850854);
 const copyRows=[];for(const [read,write,base,rt,off] of [[0x09a9c3f4,0x09a9c400,11,2,0x4c0],[0x09a9c440,0x09a9c444,10,7,0x4cc],[0x09a9c47c,0x09a9c480,9,6,0x4d8],[0x09a9c4b8,0x09a9c4bc,8,5,0x4e4],[0x09a9c4f4,0x09a9c4f8,7,4,0x4f0],[0x09a9c530,0x09a9c534,6,3,0x4fc]]){
  L.mem(read,36,base,rt,off);L.mem(write,40,base,rt,off-0x460);copyRows.push({src:hex(off),dst:hex(off-0x460)});
 }
 L.call(0x09a9c568,0x09a78500);L.lit(0x09a78520,5,3);L.mem(0x09a7852c,43,3,5,0);L.imm(0x09a78530,10,8);L.imm(0x09a78538,9,0x84);
 L.lit(0x09a77bac,3,3);L.branch(0x09a77bb0,20,4,3,0x09a77bdc);L.call(0x09a77bdc,0x09a78b70);
 const reload=[[0x09a79254,0x08866f64],[0x09a792ac,0x08868490],[0x09a792bc,0x08868678],[0x09a792d4,0x08867050],[0x09a792e8,0x08867ec0],[0x09a792fc,0x0886822c],[0x09a79314,0x088d903c],[0x09a7931c,0x088db2c4],[0x09a79360,0x08851e4c],[0x09a793c0,0x088d63cc],[0x09a79408,0x0885298c],[0x09a79410,0x088dcc0c],[0x09a79418,0x09a78690]];
 for(const [site,dst] of reload)L.call(site,dst);
 // Six record storage established separately from network human-player limit.
 E.imm(0x0885297c,9,0x30);E.imm(0x08852988,9,0x348);E.imm(0x08856d40,10,6);E.imm(0x08856d48,9,0x8c);
 E.mem(0x088db300,40,4,0,0x676);E.mem(0x088d9370,36,2,2,0x676);E.mem(0x088529e0,36,4,10,0x4c0);E.mem(0x088529e4,40,4,10,0x60);E.imm(0x08852a7c,9,12);E.imm(0x08852a94,10,5);E.mem(0x08852a84,40,5,13,0x15);
 return {scenes,individual:{handler:hex(0x09adaac8),candidateCompatibility:hex(0x09adac7c),indexApply:hex(0x088507ac),copyCall:hex(0x09adb110)},sets:{handler:hex(0x09adb1e8),recordBase:'GameSys+0x47d4',count:20,stride:32,apply:hex(0x09ae6ff0),copyCall:hex(0x09adbcb0),correctedLeaf:hex(0x09ae5780)},materialize:hex(0x08850854),presenceTypeCheck:hex(0x08850b78),compatibility:hex(0x08850c48),localAppearance:{copy:hex(0x09a9c3d0),copyRows,enqueue:hex(0x09a78500),jobType:3,queueEntries:8,queueStride:132,dispatch:hex(0x09a77b38),reload:hex(0x09a78b70),reloadCalls:reload.map(([site,target])=>({site:hex(site),target:hex(target)})),finalRecordRefresh:hex(0x0885298c),recordBase:'GameSys+0x30',recordStride:140,storageRecords:6,equipmentOffsetWithinRecord:48,transport:'not established; storage capacity is not human-player capacity'}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const [elf,dir]=process.argv.slice(2);console.log(JSON.stringify(verifyFucCycle(fs.readFileSync(elf),fs.readFileSync(dir+'/lobby_task.ovl'),fs.readFileSync(dir+'/stage066.ovl'),fs.readFileSync(dir+'/stage085.ovl')),null,2));}

