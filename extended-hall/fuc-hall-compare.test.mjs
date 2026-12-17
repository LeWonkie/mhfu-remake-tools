import test from 'node:test';
import assert from 'node:assert/strict';
import {callEdges,parseSegments} from './fuc-hall-compare.mjs';
const jal=a=>(3<<26)|((a>>>2)&0x3ffffff);
test('only cross-module direct calls to/from item_box',()=>{
 const segments=[{start:0x1000,end:0x1008,name:'player_lobby'},{start:0x1008,end:0x1010,name:'item_box'}];
 assert.deepEqual(callEdges([jal(0x1008),jal(0x1004),jal(0x1000),jal(0x100c)],0x1000,segments),[
  {site:'0x00001000',target:'0x00001008',from:'player_lobby',to:'item_box'},
  {site:'0x00001008',target:'0x00001000',from:'item_box',to:'player_lobby'}]);
});
test('segment labels sorted and comments ignored',()=>{
 const s=parseSegments('  - [0x40, asmtu, item_box]\n  # - [0x44, asmtu, comment]\n  - [0x10, asmtu, player_lobby]',0x1000);assert.equal(s[0].end,0x1040);assert.equal(s.length,2);
});
import {callContext} from './fuc-hall-compare.mjs';
test('literal delay-slot argument preserved, conditional branch clears earlier constant',()=>{
 const a2=(9<<26)|(6<<16)|7,a1=(9<<26)|(5<<16)|1,branch=(4<<26)|2;
 const r=callContext([a2,branch,jal(0x2000),a1],0x1000,0x1008);
 assert.deepEqual(r.literalArgs,{a1:1});assert.deepEqual(r.nearbyBranches,[{pc:'0x00001004',target:'0x00001010'}]);
});
