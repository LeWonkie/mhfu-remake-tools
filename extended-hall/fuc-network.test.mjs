import test from 'node:test';
import assert from 'node:assert/strict';
import {appearanceSpan,byteAt,dispatchRow,directReferences,verifyFucNetwork} from './fuc-network.mjs';
test('appearance span excludes 16-byte prefix',()=>assert.deepEqual(appearanceSpan(),{start:64,length:124,endExclusive:188}));
test('invalid span rejected',()=>assert.throws(()=>appearanceSpan(0,10,11),/record size/));
test('unaligned little-endian byte and synthetic dispatch table',()=>{
 const b=Buffer.alloc(64);b[3]=0x61;b[11]=1;b[19]=16;b.writeUInt32LE(0x1234,32+3*4);
 const read=a=>b.readUInt32LE(a);
 assert.equal(byteAt(read,3),0x61);assert.deepEqual(dispatchRow(read,0,8,16,32,3),{family:0x6101,type:16,handler:0x1234});
});
test('direct-reference scan includes tail jumps and ignores indirect calls',()=>{
 const j=(2<<26)|((0x2000>>>2)&0x3ffffff),jal=(3<<26)|((0x2000>>>2)&0x3ffffff);
 assert.deepEqual(directReferences([j,jal,(25<<21)|9],0x1000,new Set([0x2000])).map(x=>x.kind),['jump','call']);
});
test('incorrect guest identity fails closed',()=>assert.throws(()=>verifyFucNetwork(Buffer.alloc(64),null),/ELF identity/));
