import test from 'node:test';
import assert from 'node:assert/strict';
import {tableOffset,verifyMotion} from './fuc-motion.mjs';
test('biased slot offsets are distinct and 12-byte aligned',()=>assert.deepEqual([0,1,2,3,4,5].map(tableOffset),[12,24,36,48,60,72]));
test('invalid slot never resolves',()=>{for(const i of [-1,6,1.5,NaN,'1'])assert.throws(()=>tableOffset(i));});
test('unrecognized ELF fails closed before address verification',()=>assert.throws(()=>verifyMotion(Buffer.alloc(64)),/identity/));
