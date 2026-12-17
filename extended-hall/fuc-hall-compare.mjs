import fs from 'node:fs';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';
const hex=n=>'0x'+(n>>>0).toString(16).padStart(8,'0');
export function callEdges(words,base,segments,boxName='item_box'){
 const owner=pc=>segments.find(s=>pc>=s.start&&pc<s.end)?.name??'outside';
 const edges=[];
 for(let i=0;i<words.length;i++){
  const w=words[i]>>>0;if(w>>>26!==3)continue;
  const pc=base+i*4,dst=(((pc+4)&0xf0000000)|((w&0x3ffffff)<<2))>>>0;
  const from=owner(pc),to=owner(dst);
  if((from===boxName||to===boxName)&&from!==to)edges.push({site:hex(pc),target:hex(dst),from,to});
 }return edges;
}
export function callContext(words,base,site){
 const i=(site-base)/4,out={site:hex(site),nearbyBranches:[],literalArgs:{}};
 if(!Number.isInteger(i)||i<0||i>=words.length)throw Error('call site outside text');
 for(let j=Math.max(0,i-16);j<=Math.min(words.length-1,i+1);j++){
  const w=words[j]>>>0,op=w>>>26,rs=(w>>>21)&31,rt=(w>>>16)&31,rd=(w>>>11)&31,imm=(w<<16)>>16,pc=base+j*4;
  if([1,4,5,6,7,20,21,22,23].includes(op)){out.nearbyBranches.push({pc:hex(pc),target:hex(pc+4+imm*4)});out.literalArgs={};}
  else if(j!==i){
   if(rt>=4&&rt<=7&&[8,9,13].includes(op)&&rs===0)out.literalArgs['a'+(rt-4)]=op===13?imm&65535:imm;
   else if(op===0&&rd>=4&&rd<=7)delete out.literalArgs['a'+(rd-4)];
   else if(rt>=4&&rt<=7&&![40,41,43,57].includes(op))delete out.literalArgs['a'+(rt-4)];
  }
 }return out;
}
export function parseSegments(text,base){
 const entries=[...text.matchAll(/^\s*- \[(0x[0-9a-f]+), asmtu, (\w+)\]/gim)].map(m=>({start:base+Number(m[1]),name:m[2]}));
 const sorted=entries.sort((a,b)=>a.start-b.start);return sorted.map((s,i)=>({...s,end:sorted[i+1]?.start??0xffffffff}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [overlay,layout]=process.argv.slice(2),buf=fs.readFileSync(overlay);
 const hash=crypto.createHash('sha256').update(buf).digest('hex');
 if(hash!=='78bc66d61e1662745f0eff85a2276f4422464cac4fa66ea0f4318bd2cacc406b')throw Error('Wrong FUC lobby overlay');
 const base=buf.readUInt32LE(8),size=buf.readUInt32LE(12);
 if(size%4||64+size>buf.length)throw Error('Invalid overlay');
 const segments=parseSegments(fs.readFileSync(layout,'utf8'),base);
 const words=Array.from({length:size/4},(_,i)=>buf.readUInt32LE(64+i*4));const edges=callEdges(words,base+64,segments);
 const incoming=edges.filter(e=>e.to==='item_box'),outgoing=edges.filter(e=>e.from==='item_box');
 console.log(JSON.stringify({overlay:'lobby_task',hash,incoming,outgoing,entryContexts:incoming.filter(e=>["player_lobby","lb_manager","lobby_task_ovl"].includes(e.from)).map(e=>({...e,...callContext(words,base+64,Number(e.site))})),limits:'Direct JAL only; source segments are JP reference hypotheses, not proof of scene activation.'},null,2));
}

