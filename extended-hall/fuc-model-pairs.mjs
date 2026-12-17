import fs from 'node:fs';
import crypto from 'node:crypto';
import {candidateBind,inverse,multiply,retargetBanks} from './fuc-retarget.mjs';
const [iso,manifest]=process.argv.slice(2);
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const fd=fs.openSync(iso,'r');
function read(offset,size){const b=Buffer.alloc(size);if(fs.readSync(fd,b,0,size,offset)!==size)throw Error('short read');return b;}
try{
 const sector=2048, root=read(16*sector+156,34);
 let extent=root.readUInt32LE(2),size=root.readUInt32LE(10);
 for(const name of ['PSP_GAME','USRDIR','DATA.BIN']){
  const dir=read(extent*sector,size);let found=false;
  for(let p=0;p<dir.length;){const n=dir[p];if(!n){p=(Math.floor(p/sector)+1)*sector;continue;}if(dir.subarray(p+33,p+33+dir[p+32]).toString().split(';')[0]===name){extent=dir.readUInt32LE(p+2);size=dir.readUInt32LE(p+10);found=true;break;}p+=n;}
  if(!found)throw Error('ISO path');
 }
 const base=extent*sector, first=read(base,sector), table=read(base,first.readUInt32LE(0)*sector), count=Array.from({length:table.length/4},(_,i)=>table.readUInt32LE(i*4)).indexOf(size/sector);
 if(count<1)throw Error('invalid data table');
 const exact=new Map();for(let i=count+1;i<table.length/4-1;i+=2){let id=table.readUInt32LE(i*4);if(id<=0||id>=count)break;exact.set(id,table.readUInt32LE(i*4+4));}
 const records=JSON.parse(fs.readFileSync(manifest));
  function parseHierarchy(b){
  if(b.readUInt32LE(0)!==0xc0000000||b.readUInt32LE(8)!==b.length)throw Error('hierarchy header');
  const records=[];
  for(let p=16;p<b.length;){const size=b.readUInt32LE(p+4);if(size<16||p+size>b.length+4||(p+size>b.length&&records.length!==b.readUInt32LE(4)-1))throw Error('hierarchy record bounds');
   records.push({type:b.readUInt32LE(p),size,index:b.readUInt32LE(p+8),parent:b.readUInt32LE(p+12),payloadHash:hash(b.subarray(p+16,p+size)),...(size===268?{child:b.readUInt32LE(p+16),sibling:b.readUInt32LE(p+20),key:b.readUInt32LE(p+76)&65535,bindInputHash:hash(Buffer.concat([b.subarray(p+24,p+36),b.subarray(p+40,p+52),b.subarray(p+56,p+68)]))}:{})});p+=size;
  }
  if(records.length!==b.readUInt32LE(4))throw Error('hierarchy count');
  return records;
 }
 const output=[]; const privateBinds=new Map();
 for(const row of records){
  const id=row.file_id,offset=table.readUInt32LE(id*4)*sector,length=exact.get(id)??table.readUInt32LE((id+1)*4)*sector-offset;
  const pac=read(base+offset,length),n=pac.readUInt32LE(0);
  if(n<2||n>16)throw Error('invalid PAC');
  const entries=[];for(let i=0;i<n;i++){const at=pac.readUInt32LE(4+i*8),len=pac.readUInt32LE(8+i*8);if(at+len>pac.length)throw Error('entry bounds');entries.push(pac.subarray(at,at+len));}
  const pmo=entries[0],hier=entries[1];if(pmo.subarray(0,4).toString()!=='pmo\0'||hier.length<12)throw Error('unexpected format');
  const bone=pmo.readUInt32LE(44),end=pmo.readUInt32LE(48);if(bone>end||end>pmo.length)throw Error('bone bounds');
  privateBinds.set(id,Array.from({length:hier.readUInt32LE(4)-1},(_,i)=>{const p=32+i*268;const v=o=>[0,1,2].map(j=>hier.readFloatLE(p+o+4*j));return candidateBind(v(24),v(40),v(56));}));
  output.push({sex:row.sex,part:row.part,variant:row.color,fileId:id,priorPacHashMatches:hash(pac)===row.sha256,companionBytes:hier.length,companionCountWord:hier.readUInt32LE(4),companionHash:hash(hier),hierarchyRecords:parseHierarchy(hier),pmoBoneBytes:end-bone,pmoBoneHash:hash(pmo.subarray(bone,end))});
 }
 const pairs=[];for(const a of output.filter(r=>r.variant==='black')){const b=output.find(r=>r.sex===a.sex&&r.part===a.part&&r.variant==='white');if(b)pairs.push({sex:a.sex,part:a.part,sameCompanion:a.companionHash===b.companionHash,sameRecordTopology:JSON.stringify(a.hierarchyRecords.map(({payloadHash,bindInputHash,...r})=>r))===JSON.stringify(b.hierarchyRecords.map(({payloadHash,bindInputHash,...r})=>r)),equalRecordPayloads:a.hierarchyRecords.filter((r,i)=>r.payloadHash===b.hierarchyRecords[i]?.payloadHash).length,recordCount:a.hierarchyRecords.length,equalBindInputs:a.hierarchyRecords.filter((r,i)=>r.bindInputHash&&r.bindInputHash===b.hierarchyRecords[i]?.bindInputHash).length,samePmoBoneBlock:a.pmoBoneHash===b.pmoBoneHash,companionCountWords:[a.companionCountWord,b.companionCountWord]});}
  for(const pair of pairs){
  const [a,b]=['black','white'].map(v=>output.find(r=>r.sex===pair.sex&&r.part===pair.part&&r.variant===v));
  let maxResidual=0,corrected=0,singular=0;
  const old=privateBinds.get(a.fileId),fresh=privateBinds.get(b.fileId);
  for(let i=0;i<old.length;i++)try{
   const [mapped]=retargetBanks(old[i],fresh[i],[old[i],old[i]]);
   const invOld=inverse(old[i]),invNew=inverse(fresh[i]);
   const expected=multiply(invOld,old[i]),actual=multiply(invNew,mapped);
   maxResidual=Math.max(maxResidual,...actual.map((x,j)=>Math.abs(x-expected[j])));
   corrected++;
  }catch{singular++;}
  pair.candidateRetarget={corrected,singular,maxResidual,convention:'column-vector TRS Rz*Ry*Rx hypothesis'};
 }
 console.log(JSON.stringify({records:output,pairs},null,2));
}finally{fs.closeSync(fd);}





