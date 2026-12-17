import fs from 'node:fs';
import path from 'node:path';
const [dir]=process.argv.slice(2);
const hits=[];
for(const name of fs.readdirSync(dir).filter(n=>n.endsWith('.ovl'))){
 const b=fs.readFileSync(path.join(dir,name)),base=b.readUInt32LE(8),end=64+b.readUInt32LE(12);
 for(let i=64;i+4<=b.length;i+=4){
 const w=b.readUInt32LE(i),op=w>>>26;
 for(const target of [0x09c17218,0x088e0ac0,0x088e0ad0]){
 const direct=i<end&&(op===2||op===3)&&(w&0x3ffffff)*4===target;
 if(direct||w===target)hits.push({name,site:(base+i).toString(16),target:target.toString(16),kind:direct?'jump/call':'word'});
 }
 }
}
console.log(JSON.stringify(hits,null,2));
