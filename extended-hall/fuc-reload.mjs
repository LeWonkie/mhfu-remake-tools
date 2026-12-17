import fs from 'node:fs';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {readElf} from './fuc-cycle.mjs';
import {decode,literal} from './fuc-gates.mjs';
import {directReferences} from './fuc-network.mjs';

const assert=(pass,label)=>{if(!pass)throw Error('Verification failed: '+label);};
const hex=n=>'0x'+(n>>>0).toString(16).padStart(8,'0');
export function resourceIndex(slot,part){
 assert(Number.isInteger(slot)&&slot>=0&&slot<6,'backing resource slot');
 assert(Number.isInteger(part)&&part>=0&&part<8,'resource part');
 return slot*8+part;
}
export function intersects(a,b){return a.start<b.start+b.length&&b.start<a.start+a.length;}
export function clearRanges(){
 const R=(start,length)=>({start,length});
 const body=[R(0x50,0x20),R(0x70,0x10),R(0x80,0x140)];
 for(let i=0;i<5;i++)body.push(R(0x830+i*0x20,0x20),R(0x8d0+i*0x140,0x140),R(0xf10+i*0x10,0x10));
 return {body,weapon:[R(0xf60,0x20),R(0xf80,0x140),R(0x10c0,0x10),R(0x1ac,4)]};
}
export const protectedRanges=[
 {name:'list links',start:0x1c4,length:8},{name:'player slot',start:0x1e6,length:2},
 {name:'rotation and positions',start:0x1f0,length:0x30},
 {name:'action type/id',start:0x298,length:2},{name:'logical motion',start:0x324,length:4},
 {name:'received position and interpolation',start:0x650,length:0x22}
];
// Pure metadata check; never game memory or a vanilla call. No guessed free staging slot.
export function canStage(slot,target,occupied,reserved){ // only a necessary occupancy gate; input ownership must be verified
 return Number.isInteger(slot)&&slot>=0&&slot<6&&Number.isInteger(target)&&target>=0&&target<4&&slot!==target&&
  !occupied.includes(slot)&&!reserved.includes(slot);
}
export function motionRestoreDecision({frame,duration,compatible,transitionActive,tableReady}){
 if(!compatible||!tableReady||transitionActive||!Number.isFinite(frame)||!Number.isFinite(duration)||frame<0||frame>=duration||!Number.isInteger(frame)||frame>65535)return 'defer';
 return 'integer-frame-candidate'; // not a promise of visual or runtime continuity
}
function check(read){
 const at=p=>decode(read(p),p), A=(yes,p)=>assert(yes,hex(p));
 return {
  call:(p,t)=>{const d=at(p);A(d.op===3&&d.target===t,p);},
  mem:(p,op,rs,rt,off)=>{const d=at(p);A(d.op===op&&d.rs===rs&&d.rt===rt&&d.simm===off,p);},
  lit:(p,r,v)=>A(literal(read(p),r)===v,p),
  b:(p,op,rs,rt,t)=>{const d=at(p);A(d.op===op&&d.rs===rs&&d.rt===rt&&d.target===t,p);},
  word:(p,v)=>A(read(p)===v,p), cop:(p,rs,rt,rd,fn)=>{const d=at(p);A(d.op===17&&d.rs===rs&&d.rt===rt&&d.rd===rd&&(fn===null||d.fn===fn),p);}
 };
}
function ranges(b){
 const sh=b.readUInt32LE(32),sz=b.readUInt16LE(46),n=b.readUInt16LE(48);
 assert(sz>=40&&sh+n*sz<=b.length,'ELF sections');
 const r=[];for(let i=0;i<n;i++){const p=sh+i*sz;if(b.readUInt32LE(p+4)===1&&(b.readUInt32LE(p+8)&4))r.push({base:b.readUInt32LE(p+12),offset:b.readUInt32LE(p+16),size:b.readUInt32LE(p+20)});}return r;
}
function ovl(b){assert(b.length>=64,'ovl header');return {base:b.readUInt32LE(8)+64,offset:64,size:b.readUInt32LE(12)};}
export function verifyFucReload(elf,lobby,all=[]){
 assert(crypto.createHash('sha1').update(elf).digest('hex')==='2eeca67c5daa63a7bcfac0d56fc9aa23a090fa5e','FUC ELF identity');
 assert(crypto.createHash('sha256').update(lobby).digest('hex')==='78bc66d61e1662745f0eff85a2276f4422464cac4fa66ea0f4318bd2cacc406b','FUC lobby identity');
 const e=readElf(elf),r=ovl(lobby),l=p=>{assert(p>=r.base&&p+4<=r.base+r.size,'lobby text bounds');return lobby.readUInt32LE(p-r.base+64);},E=check(e),L=check(l);
 // Real entity creation and destruction.
 E.lit(0x088ddfc8,5,0x1120);E.call(0x088ddfd0,0x08859a64);E.call(0x088ddfec,0x0880d1c0);E.call(0x088de00c,0x09aa41b0);
 E.call(0x088de210,0x08867ec0);E.call(0x088de224,0x0886822c);E.mem(0x088de26c,43,16,2,0x1ac);E.mem(0x088de270,41,16,17,0x1e6);E.call(0x088de2ac,0x088dddd0);
 E.mem(0x088de36c,35,2,16,0xc);E.mem(0x088de37c,43,17,0,0);E.call(0x088de388,0x08868490);E.call(0x088de398,0x08868678);E.call(0x088de488,0x08859b60);
 L.call(0x09a7887c,0x088de354);L.call(0x09a78a60,0x088ddf50);
 // Existing native local reload is hardwired to actor slot 0 and staging slot 1.
 L.lit(0x09a78ba4,5,0);L.call(0x09a78bb0,0x088df804);L.lit(0x09a790d4,5,1);L.call(0x09a790d8,0x088dde10);L.call(0x09a79254,0x08866f64);L.lit(0x09a79258,5,1);
 L.call(0x09a792ac,0x08868490);L.call(0x09a792bc,0x08868678);L.lit(0x09a792cc,6,1);L.lit(0x09a792d0,5,0);L.call(0x09a792d4,0x08867050);
 L.call(0x09a792e8,0x08867ec0);L.lit(0x09a792ec,6,0);L.call(0x09a792fc,0x0886822c);L.lit(0x09a79300,6,0);
 L.call(0x09a7930c,0x088dde7c);L.lit(0x09a79310,5,1);L.call(0x09a79314,0x088d903c);
 L.mem(0x09a79394,35,25,25,0x20);L.lit(0x09a7939c,5,1);L.mem(0x09a793ac,35,25,25,0x24);L.lit(0x09a793b0,5,1);L.lit(0x09a793b8,7,-1);L.mem(0x09a793c4,43,20,0,0x3f4);
 // Per-model (not entity) ownership and regions reset by native clear/rebind.
 E.call(0x08867ef4,0x08867f2c);E.call(0x08868114,0x088642f4);E.call(0x088683c8,0x088642f4);
 E.mem(0x0886804c,9,20,4,0x50);E.mem(0x08868058,9,2,4,0x830);E.mem(0x088680f0,9,20,19,0x80);E.mem(0x08868108,9,2,19,0x8d0);E.mem(0x0886818c,9,20,4,0x70);E.mem(0x0886819c,9,2,4,0xf10);
 E.mem(0x08868518,9,18,4,0x50);E.mem(0x08868524,9,2,4,0x830);E.call(0x0886852c,0x0880d1c0);E.lit(0x08868530,6,0x20);
 E.mem(0x088685a4,9,18,4,0x80);E.mem(0x088685b8,9,2,4,0x8d0);E.call(0x088685c0,0x0880d1c0);E.lit(0x088685c4,6,0x140);
 E.mem(0x08868628,9,18,4,0x70);E.mem(0x08868634,9,2,4,0xf10);E.call(0x0886863c,0x0880d1c0);E.lit(0x08868640,6,0x10);
 E.mem(0x08868698,37,16,4,0x1e6);E.mem(0x088686f0,9,16,4,0xf60);E.call(0x088686f8,0x0880d1c0);E.lit(0x088686fc,6,0x20);
 E.mem(0x08868718,9,16,4,0xf80);E.call(0x08868720,0x0880d1c0);E.lit(0x08868724,6,0x140);E.mem(0x08868740,9,16,4,0x10c0);E.call(0x08868748,0x0880d1c0);E.lit(0x0886874c,6,0x10);E.call(0x08868754,0x08868670);E.mem(0x08868674,43,5,0,0x1ac);
 // Resource loader already-ready skip, exchange of both slots' file IDs and state.
 E.mem(0x08867424,36,16,3,0);E.lit(0x08867428,2,3);E.b(0x0886742c,20,3,2,0x08867594);E.lit(0x08867430,2,1);
 E.mem(0x0886713c,35,17,6,0);E.call(0x08867144,0x0880cd4c);E.call(0x0886716c,0x0880cd4c);E.call(0x0886717c,0x0880cd4c);E.mem(0x088671c4,41,6,3,0);E.mem(0x088671c8,41,4,5,0);
 E.call(0x088de60c,0x088dde10);E.call(0x088de648,0x08866f64);E.call(0x088de688,0x08866fa8);
 // Model/equipment records and exact slot-aware color-copy call.
 E.mem(0x088dcc30,37,18,5,0x1e6);E.call(0x088dcc38,0x088517a8);E.mem(0x088dcc44,41,16,2,0x536);
 E.mem(0x088d63e8,37,17,5,0x1e6);E.call(0x088d63f0,0x08851ce8);E.mem(0x088d63fc,40,3,2,0x10e4);
 E.mem(0x088d0c10,40,17,0,0x298);E.mem(0x088d0c14,40,17,0,0x299);E.mem(0x088d0e60,9,16,5,0x15);E.call(0x088d0e88,0x088dd2bc);E.lit(0x088d0e8c,6,255);
 E.mem(0x088dd2d0,40,4,3,0x10d0);E.mem(0x088dd36c,40,4,3,0x10e3);
 // PlayerLobby vtable and animation cursor/start point.
 L.mem(0x09aa41cc,43,16,2,0);E.word(0x089b6008+0x20,0x088d8a50);E.word(0x089b6008+0x24,0x088d8878);E.word(0x089b6008+0x28,0x088d892c);
 E.mem(0x0886524c,35,4,6,0x1ac);E.call(0x088d8a60,0x0886524c);E.mem(0x088d88f4,41,18,17,0x324);
 E.mem(0x088d8798,37,17,5,0x324);E.mem(0x088d87b0,37,17,6,0x32c);E.mem(0x088d87b4,33,17,7,0x334);E.call(0x088d87c0,0x08863e68);
 E.mem(0x088d87e8,37,17,5,0x326);E.mem(0x088d8800,37,17,6,0x32e);E.mem(0x088d8804,33,17,7,0x336);E.call(0x088d8810,0x08863e68);
 E.call(0x08864034,0x0885f998);E.call(0x0886404c,0x08860254);E.cop(0x08864088,4,22,0,null);E.cop(0x0886408c,20,0,0,32);E.mem(0x08864098,57,4,1,0x18);E.mem(0x0886409c,57,4,0,0x10);E.mem(0x088640a0,43,4,20,0x38);E.mem(0x088640a4,43,4,0,0x30);
 E.mem(0x08863990,49,17,0,0x10);E.mem(0x0886399c,57,17,0,0x10);E.call(0x08863a48,0x0885fb4c);E.call(0x08865724,0x088637bc);
 L.call(0x09aa44f4,0x088d85c4);L.mem(0x09aab794,36,4,8,0x298);L.mem(0x09aab79c,36,4,7,0x299);L.call(0x09aab8ac,0x088a072c);
 L.mem(0x09aab918,57,17,0,0x650);L.mem(0x09aab920,57,17,0,0x658);L.call(0x09aab950,0x088d8e28);L.mem(0x09aac154,57,4,0,0x200);L.mem(0x09aac174,57,4,0,0x210);
 const targets=new Set([0x08867ec0,0x08867f2c,0x0886822c,0x08868490,0x08868678,0x08868770,0x088688c0,0x08867050,0x088de504,0x088de884,0x088dde7c,0x088ddf50,0x088de354]);
 const references=[];function scan(module,b,r){assert(r.offset+r.size<=b.length&&r.size%4===0,'text bounds');const words=Array.from({length:r.size/4},(_,i)=>b.readUInt32LE(r.offset+i*4));for(const x of directReferences(words,r.base,targets))references.push({module,...x});}
 for(const r of ranges(elf))scan('eboot',elf,r);for(const [name,b] of all)scan(name,b,ovl(b));
 const clear=clearRanges();assert([...clear.body,...clear.weapon].every(x=>protectedRanges.every(y=>!intersects(x,y))),'direct clear/protected ranges overlap');
 return {localPrecedent:{job:'0x09a78b70',actorSlot:0,stagingSlot:1,forcedMotion:1,clearsActionTimer:true,entityAllocation:false},resource:{load:'0x088de504',finish:'0x088de884',release:'0x088dde7c',exchange:'0x08867050',acquire:'0x088673c4',readyState:3,backingSlots:6,partsPerSlot:8,stagingSlotAvailabilityProven:false},entity:{create:'0x088ddf50',destroy:'0x088de354',fullBodyBind:'0x08867ec0',partBind:'0x08867f2c',weaponBind:'0x0886822c',bodyClear:'0x08868490',weaponClear:'0x08868678',clear,protectedRanges},profile:{modelIDs:'0x088dcc0c',series:'0x088d63cc',colors:'0x088dd2bc',remoteColorRecordOffset:21,remoteColorBytes:20,remoteInitialization:'0x088d0be0',initializationResetsActions:true},motion:{lobbyVtable:'0x089b6008',logicalMotionOffsets:[0x324,0x326],requestedStartOffsets:[0x32c,0x32e],transitionOffsets:[0x334,0x336],chainBase:0x80,chainStride:0x40,chainFloatCursor:0x10,chainDuration:0x18,motionResourcePointer:0x38,motionTablePointer:0x1ac,lookup:'0x088d8a50',initChainAtIntegerStart:'0x08863e68',nativeUpdate:'0x088d85c4',nativeAdvance:'0x088637bc',movementReceive:'0x09aab8c0',snapReceive:'0x09aac128',exactAnimationContinuityProven:false},crossReferences:{overlaysScanned:all.length,total:references.length,references},verdict:'Native in-place model primitives and integer animation start are verified statically. A complete remote reload, safe staging ownership and exact phase continuity are not verified. No runtime invocation.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [elf,dir]=process.argv.slice(2),all=fs.readdirSync(dir).filter(n=>n.endsWith('.ovl')).map(n=>[n,fs.readFileSync(dir+'/'+n)]);console.log(JSON.stringify(verifyFucReload(fs.readFileSync(elf),fs.readFileSync(dir+'/lobby_task.ovl'),all),null,2));
}


