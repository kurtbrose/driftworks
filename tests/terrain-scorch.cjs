'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
// Exercise the private geometry builder without mounting browser resources.
const source=fs.readFileSync('experiments/flight-presentation.js','utf8');
let calls=0;
const D={sim:{METERS_PER_UNIT:10},scene3d:{surfaceFrame(a,p){calls++;const n=Math.hypot(...p);return {point:p.map(v=>v/n),normal:p.map(v=>v/n)};}}};
vm.runInNewContext(source.replace('DW.flightPresentation = {','DW.flightPresentation = {terrainScorch:terrainScorch,'),{window:{Driftworks:D}});
const asteroid={radius:125},point=[.2,-.3,.9];
const batches=D.flightPresentation.terrainScorch(asteroid,point);
assert.equal(calls,197,'one frame plus 49 unique surface samples per layer');
assert.equal(batches.length,4);
for(const b of batches){assert.equal(b.vertices.length,1440);assert(b.staticGeometry);assert(Array.from(b.vertices).every(Number.isFinite));}
// A deliberately uncached oracle preserves the original triangle topology and
// computes every duplicate again, detecting changes to positions and normals.
const uncached=source.replace('DW.flightPresentation = {','DW.flightPresentation = {terrainScorch:terrainScorch,').replace('if (cached) { vertices.push.apply(vertices, cached); return; }','');
vm.runInNewContext(uncached,{window:{Driftworks:D}});calls=0;
const reference=D.flightPresentation.terrainScorch(asteroid,point);
assert.equal(calls,961);
for(let i=0;i<4;i++)assert.deepEqual(Buffer.from(batches[i].vertices.buffer),Buffer.from(reference[i].vertices.buffer),'reuse preserves exact Float32 geometry');
console.log('PASS terrain scorch: identical layered geometry with 197 rather than 961 surface queries');
