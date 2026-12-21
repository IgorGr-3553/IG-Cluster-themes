// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';
const fs=require('fs'), path=require('path'), assert=require('assert');
const root=path.join(__dirname,'../themes');
const ids=['g20i1','g20i1c','g20i2','g20i2c','lci1','lci1c','lci2','lci2c','perf1','perf1c','perf2','perf2c','tri1','tri1c','tri2','tri2c'];
const clamp=x=>Math.max(0,Math.min(1,x)), when=(c,a,b)=>c?a:b;
function approx(a,b,id){assert(Math.abs(a-b)<1e-8,id+': '+a+' != '+b);}
function expression(expr,varname,params){
 return new Function(varname,'P','clamp','when','return '+expr.replace(/&lt;/g,'<').replace(/&gt;/g,'>')+';');
}
ids.forEach(id=>{
 const h=fs.readFileSync(path.join(root,id,'design.html'),'utf8');
 const P=JSON.parse(h.match(/<script[^>]*id="theme-params"[^>]*>([^]*?)<\/script>/)[1]);
 let funcs=[], stops;
 if(/^g20i2/.test(id)){
  stops=[[0,0],[30,.17],[60,.3],[90,.42],[120,.54],[160,.66],[200,.78],[260,1]];
  assert(h.includes('[[0, 0], [30, .17], [60, .3], [90, .42], [120, .54], [160, .66], [200, .78], [260, 1]]'));
  const binds=[['fSpd','vMph']];if(id.endsWith('c'))binds.push(['fLim','lim'],['fSet','set']);
  binds.forEach(b=>funcs.push(expression(h.match(new RegExp('<meta name="let:'+b[0]+'" content="([^"]+)"'))[1],b[1])));
 }else if(/^lci2/.test(id)){
  stops=[0,20,40,60,80,100,150,200,260].map((v,i)=>[v,i/8]);
  assert(h.includes('var SPD = [0, 20, 40, 60, 80, 100, 150, 200, 260]'));
  ['mphS'].concat(id.endsWith('c')?['setMph']:[]).forEach(v=>funcs.push(expression(h.match(new RegExp('data-value="(clamp\\(when\\('+v+'[^"]+)"'))[1],v)));
 }else if(/^(g20i1|lci1|perf1|perf2)/.test(id)){
  const key=id.startsWith('perf1')?'speedMax':'maxMph';assert.strictEqual(P[key],260,id);
  if(id.startsWith('g20i1'))assert(h.includes('max: 260, major: 20, minor: 10'));
  if(id.startsWith('lci1'))assert(h.includes('i <= 260; i += 20')&&h.includes('return v / 260'));
  if(id.startsWith('perf1'))assert(h.includes('max: P.speedMax, major: 20'));
  if(id.startsWith('perf2'))assert(h.includes('max: P.maxMph, major: 20, minor: 10, label: 20'));
  stops=[[0,0],[260,1]];
  funcs.push(v=>clamp(v/P[key]));
 }else if(id==='tri1c'){
  assert.strictEqual(P.vmax,260);assert(h.includes('VMAX = 260')&&h.includes('i <= 26')&&h.includes('t.textContent = i * 10'));
  const extra=require(path.join(root,id,'logic.extra.js'));
  [0,130,260,330].forEach(v=>{
   const out={};extra.update({limitKmh:v,cruiseKmh:v},{fonts:{}},out,{P,C:{ink:[1,1,1,1]},lets:{vMph:v}});
   if(v>=260){approx(out.ribsR.uniforms.u_val[0],1,id);approx(out.setR.uniforms.u_val[0],1,id);}
   if(v===0)approx(out.ribsL.uniforms.u_val[0],1,id);
  });
 }
 if(stops)funcs.forEach(fn=>{
  stops.forEach(([v,f])=>approx(fn(v,P,clamp,when),f,id));
  approx(fn(330,P,clamp,when),1,id);
 });
 console.log('ok 260 scale '+id+(stops||id==='tri1c'?'':' (digital only)'));
});
