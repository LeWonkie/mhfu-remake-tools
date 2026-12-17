import test from 'node:test';
import assert from 'node:assert/strict';
import {matchPoseNodes,canReserveBackingSlot} from './fuc-slot-joint.mjs';
const node={part:0,ancestry:[2,9],key:10,bindSignature:'same'};
test('unique compatible node match',()=>assert.deepEqual(matchPoseNodes([node],[{...node}]),{compatible:true,count:1}));
test('changed bind and duplicate or missing nodes fail closed',()=>{
 for(const fresh of [[{...node,bindSignature:'different'}],[node,node],[]])assert.equal(matchPoseNodes([node],fresh).compatible,false);
});
test('equal key on different parent is not compatible',()=>assert.equal(matchPoseNodes([node],[{...node,ancestry:[2,8]}]).compatible,false));
test('slot occupancy and queued jobs prevent reservation',()=>{
 const empty={entities:[],records:[],resourceOwners:[],queuedJobs:[],reserved:[]};
 assert.equal(canReserveBackingSlot(4,empty),true);
 for(const field of Object.keys(empty))assert.equal(canReserveBackingSlot(4,{...empty,[field]:[4]}),false);
 assert.equal(canReserveBackingSlot(3,empty),false);
 assert.equal(canReserveBackingSlot(4,{}),false);
});
