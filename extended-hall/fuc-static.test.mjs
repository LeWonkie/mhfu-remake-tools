import test from 'node:test';
import assert from 'node:assert/strict';
import {scanWords,executableSections,analyze} from './fuc-static.mjs';
const lui=(rt,imm)=>(15<<26)|(rt<<16)|imm;
const lw=(rt,rs,imm)=>(35<<26)|(rs<<21)|(rt<<16)|(imm&65535);
const sw=(rt,rs,imm)=>(43<<26)|(rs<<21)|(rt<<16)|(imm&65535);
const addiu=(rt,rs,imm)=>(9<<26)|(rs<<21)|(rt<<16)|(imm&65535);
const jal=addr=>(3<<26)|((addr>>>2)&0x3ffffff);
const ranges=[{from:0x4c0,to:0x508}];
test('only pointer-proven offset is candidate',()=>{
 const r=scanWords([addiu(29,29,-32),lui(8,0x089c),lw(9,8,0x7508),sw(2,9,0x4c0),sw(2,10,0x4c0)],0x08804000,0x089c7508,new Map(),ranges);
 assert.equal(r.anchors.length,1);assert.deepEqual(r.hits,[{pc:'0x0880400c',candidateEntry:'0x08804000',kind:'store',offset:'0x000004c0'}]);
});
test('branch clears provenance',()=>{
 const r=scanWords([lui(8,0x089c),lw(9,8,0x7508),4<<26,sw(2,9,0x4c0)],0x08804000,0x089c7508,new Map(),ranges);assert.equal(r.hits.length,0);
});
test('jal arithmetic',()=>assert.equal(scanWords([jal(0x08812340)],0x09a5a580,0,new Map([[0x08812340,'mock']]),ranges).calls[0].target,'0x08812340'));
test('hash mismatch rejected before parsing',()=>assert.throws(()=>analyze(Buffer.from([1,2]),'bad',new Map()),/hash mismatch/));
test('invalid ELF rejected',()=>assert.throws(()=>executableSections(Buffer.alloc(52)),/Expected ELF/));
