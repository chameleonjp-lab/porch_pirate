import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three/three.module.min.js';
import {makeVehicle,vehicleProfiles,bodyGeometry,noise} from '../src/render/realism.mjs';
test('all 3 bodies follow V2 dimensions with tolerances for beveled edges',()=>{
 for(const [k,p] of Object.entries(vehicleProfiles)){
  const g=bodyGeometry(p),v=g.boundingBox.getSize(new T.Vector3());
  assert.ok(Math.abs(v.x-p.length)<.16,k+' length '+v.x);
  assert.ok(Math.abs(v.z-p.width)<.03,k+' width '+v.z);
  assert.ok(Math.abs(g.boundingBox.max.y-p.height)<.055,k+' roof '+g.boundingBox.max.y);
  assert.ok(g.getAttribute('position').array.every(Number.isFinite));
 }
});
test('vehicle surface exists independently of glass, lamps, wheels and trim',()=>{
 for(const k of Object.keys(vehicleProfiles)){
  const g=makeVehicle(k,'#66726b');assert.ok(g.children.length>=35);
  assert.ok(g.userData.surface.material.isMeshPhysicalMaterial);
  assert.equal(g.children.filter(m=>m.geometry.type==='TorusGeometry').length,4);
  assert.ok(g.children.filter(m=>m.geometry.type==='ShapeGeometry').length>=4);
  for(const m of g.children){assert.ok(m.position.toArray().every(Number.isFinite));assert.ok(m.material);}
  assert.ok(new T.Box3().setFromObject(g).min.y>-.02);
 }
});
test('texture noise is repeatable and bounded',()=>{
 let x=noise(2,4);assert.equal(x,noise(2,4));
 let a=Array.from({length:128},(_,i)=>noise(i,99));
 assert.ok(a.every(x=>x>=0&&x<1));assert.ok(new Set(a).size>120);
});
