import test from 'node:test';
import assert from 'node:assert/strict';
import {geometry,decode} from '../public/headcount/math.mjs';
test('rectangular letterbox and image guard',()=>{const g=geometry(640,480);assert.equal(g.inputW,1280);assert.equal(g.inputH,960);assert.equal(g.scale,2);assert.throws(()=>geometry(6000,6000));});
test('one-class decoding, confidence and NMS',()=>{const g=geometry(640,480);const rows=[100,100,40,40,.9,100,100,40,40,.8,300,300,40,40,.2,500,500,40,40,.7];const b=decode(rows,[1,4,5],g,.25);assert.equal(b.length,2);assert.equal(b[0].x1,40);assert.equal(b[0].x2,60);});
test('channel-first output and invalid tensor',()=>{const g=geometry(1280,1280);assert.equal(decode([100,100,20,20,.9],[1,5,1],g,.25).length,1);assert.throws(()=>decode([], [1,84,20],g,.25));assert.throws(()=>decode([], [1,5,1],g,1));});
test('empty detections, coordinate clipping and 300 cap',()=>{const g=geometry(1280,1280);assert.deepEqual(decode([0,0,2,2,.1],[1,1,5],g,.25),[]);const rows=Array.from({length:400},(_,i)=>[i*3,10,1,1,.9]).flat();assert.equal(decode(rows,[1,400,5],g,.25).length,300);assert.equal(decode([-2,1,8,8,.9],[1,1,5],g,.25)[0].x1,0);});
