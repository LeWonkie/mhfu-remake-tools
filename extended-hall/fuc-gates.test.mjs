import test from 'node:test';
import assert from 'node:assert/strict';
import {decode,literal,confirmationAllowed,verifyFucGates} from './fuc-gates.mjs';
test('branch target uses signed displacement and PC+4',()=>assert.equal(decode((4<<26)|0xfffd,0x1000).target,0xff8));
test('delay slot zero move and immediate one',()=>{assert.equal(literal((5<<11)|0x21,5),0);assert.equal(literal((9<<26)|(5<<16)|1,5),1);assert.equal(literal((9<<26)|(2<<21)|(5<<16)|1,5),null);});
test('nonzero mode denies only selected index',()=>{for(const m of [0,1,255])for(const i of [0,1,2,3,4,5])assert.equal(confirmationAllowed(m,i,3),m===0||i!==3);});
test('wrong overlay rejected before analysis',()=>assert.throws(()=>verifyFucGates(Buffer.alloc(64)),/Wrong overlay hash/));
