import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
export function symbols(text) {
  const out = new Map(); let section = '';
  for (const line of text.split(/\r?\n/)) {
    const s = line.match(/^\s*\[(\w+)\]/); if(s) {section=s[1];continue;}
    const m=line.match(/^\s*(\w+)\s*=\s*(0x[0-9a-f]+)\s*(?:#.*)?$/i);
    if(m && ['functions','data','offsets'].includes(section)) out.set(section+'.'+m[1],Number(m[2]));
  } return out;
}
export function compare(a,b) {
  return [...new Set([...a.keys(),...b.keys()])].sort().map(name=>({name,jp:a.get(name)??null,eu:b.get(name)??null,status:a.has(name)&&b.has(name)?'mapped-name-only':'missing'}));
}
export function watchSummary(text, base, size) {
  if(!Number.isSafeInteger(base)||base<0||base>0xffffffff||!Number.isSafeInteger(size)||size<=0||size>0x20000000||(base&0x1fffffff)+size>0x20000000) throw Error('invalid range');
  const result=new Map(); const start=base&0x1fffffff;
  for(const line of text.split(/\r?\n/)) {
    if(!line.startsWith('[watch-write] ')) continue;
    const m=line.match(/\bpc=(0x[0-9a-f]{1,8})\s+op=\S+\s+address=(0x[0-9a-f]{1,8})\s+size=(\d+)\s+old=(0x[0-9a-f]+)\s+new=(0x[0-9a-f]+)(?:\s|$)/i);
    if(!m) continue;
    const addr=Number(m[2])&0x1fffffff, len=Number(m[3]);
    if(!Number.isSafeInteger(len)||len<=0||addr+len>0x20000000||addr>=start+size||addr+len<=start) continue;
    const key=Number(m[1]); const row=result.get(key)??{dispatchPC:key,writes:0,changed:0};
    row.writes++; if(BigInt(m[4])!==BigInt(m[5])) row.changed++; result.set(key,row);
  } return [...result.values()].sort((a,b)=>b.changed-a.changed||a.dispatchPC-b.dispatchPC);
}
export function diffRanges(before,after) {
  if(before.length!==after.length) throw Error('snapshot lengths differ');
  const out=[]; for(let i=0;i<before.length;) {
    if(before[i]===after[i]) {i++;continue;} const start=i;
    while(i<before.length&&before[i]!==after[i]) i++;
    out.push({offset:start,length:i-start});
  } return out;
}
export function candidates(words,pattern) {
  if(!pattern.length||!pattern.some(p=>p.mask===0xffffffff)) throw Error('at least one exact anchor required');
  const hits=[]; for(let i=0;i+pattern.length<=words.length;i++)
    if(pattern.every((p,j)=>((words[i+j]&p.mask)>>>0)===((p.word&p.mask)>>>0))) hits.push(i*4);
  return hits;
}
export function capacity(players,relayPerPlayer,largestIP) {
  for(const x of [players,relayPerPlayer,largestIP]) if(!Number.isSafeInteger(x)||x<0) throw Error('invalid input');
  return {control:players,relay:players*relayPerPlayer,largestIP,withinDefaults:players<=1000&&players*relayPerPlayer<=4000&&relayPerPlayer<=20&&largestIP<=16,measured:false};
}
export function overlayEvents(events) {
  const active=new Map(),pending=new Map(),out=[];
  for(const e of events) {
    if(!Number.isInteger(e.group)||e.group<0||e.group>5||!Number.isInteger(e.file)||e.file<0||e.file>65535) throw Error('invalid overlay');
    if(e.kind==='request') pending.set(e.group,e.file);
    else if(e.kind==='finish') {
      if(pending.get(e.group)!==e.file) {out.push({group:e.group,status:'unmatched-finish'});continue;}
      pending.delete(e.group);active.set(e.group,e.file);out.push({group:e.group,file:e.file,status:'observed-finish'});
    } else throw Error('invalid kind');
  } return {active:Object.fromEntries(active),pending:Object.fromEntries(pending),events:out};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [cmd,...a]=process.argv.slice(2); const read=p=>fs.readFileSync(p,'utf8');
  let output;
  if(cmd==='compare') output=compare(symbols(read(a[0])),symbols(read(a[1])));
  else if(cmd==='watch') output=watchSummary(read(a[0]),Number(a[1]),Number(a[2]));
  else if(cmd==='diff') output=diffRanges(fs.readFileSync(a[0]),fs.readFileSync(a[1]));
  else if(cmd==='overlay') output=overlayEvents(JSON.parse(read(a[0])));
  else if(cmd==='capacity') output=capacity(...a.map(Number));
  else throw Error('compare JP EU | watch LOG BASE SIZE | diff BEFORE AFTER | overlay JSON | capacity PLAYERS RELAY_PER_PLAYER MAX_PER_IP');
  console.log(JSON.stringify(output,null,2));
}
