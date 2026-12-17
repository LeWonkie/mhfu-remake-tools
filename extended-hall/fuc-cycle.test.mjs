import test from 'node:test';
import assert from 'node:assert/strict';
import {readElf,returnAddress,interactionTypes,verifyFucCycle} from './fuc-cycle.mjs';
test('constant-return delay slot sign extension',()=>{
 const words=[(15<<26)|(2<<16)|0x09d6,(31<<21)|8,(9<<26)|(2<<21)|(2<<16)|0xe4b0];
 assert.equal(returnAddress(a=>words[(a-0x1000)/4],0x1000),0x09d5e4b0);
});
test('record selector stride is 24 and offset is 2',()=>{
 const reads=[];const x=interactionTypes(a=>{assert.equal(a,0x1010);return 0x2000},a=>{reads.push(a);return reads.length===1?6:7},a=>{assert.equal(a,0x103e);return 2},0x1000);
 assert.deepEqual(x.types,[6,7]);assert.deepEqual(reads,[0x2002,0x201a]);
});
test('reject unsafe interaction count',()=>assert.throws(()=>interactionTypes(()=>0,()=>0,()=>-1,0),/interaction count/));
test('reject invalid executable identity before reading stage files',()=>assert.throws(()=>verifyFucCycle(Buffer.alloc(64),null,null,null),/FUC ELF hash/));
test('ELF reader rejects malformed bytes',()=>assert.throws(()=>readElf(Buffer.alloc(52)),/ELF32/));
