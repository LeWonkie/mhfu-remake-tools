import test from 'node:test';
import assert from 'node:assert/strict';
import {SlotLease,multiply,inverse,retargetBanks,candidateBind} from './fuc-retarget.mjs';
const empty={entities:[],records:[],resourceOwners:[],queuedJobs:[],reserved:[]};
test('lease excludes native jobs and duplicate acquisitions',()=>{
 const lease=new SlotLease(),token=lease.acquire(empty);
 assert.ok(token);assert.equal(lease.acquire(empty),null);assert.equal(lease.allowNative(4),false);assert.equal(lease.allowNative(4,token),true);assert.equal(lease.allowNative(3),true);
 assert.equal(lease.release(token,{resourcesReleased:false,restoreComplete:true}),false);
 assert.equal(lease.release(token,{resourcesReleased:true,restoreComplete:true}),true);
 const next=lease.acquire(empty);assert.notEqual(next.generation,token.generation);assert.equal(lease.allowNative(4,token),false);
});
test('reservation rejected if native work pending',()=>assert.equal(new SlotLease().acquire({...empty,queuedJobs:[4]}),null));
const bind=(t)=>candidateBind([1,1,1],[0,0,0],t);
const approx=(a,b)=>assert.ok(a.every((v,i)=>Math.abs(v-b[i])<1e-8));
test('both pose banks independently retain bind-relative motion',()=>{
 const old=bind([2,0,0]),fresh=bind([7,0,0]),a=bind([3,1,0]),b=bind([4,2,0]);
 const [aa,bb]=retargetBanks(old,fresh,[a,b]);
 approx(multiply(inverse(fresh),aa),multiply(inverse(old),a));approx(multiply(inverse(fresh),bb),multiply(inverse(old),b));
});
test('singular bind fails closed',()=>assert.throws(()=>inverse(Array(16).fill(0))));
