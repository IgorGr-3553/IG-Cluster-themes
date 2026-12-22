// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '../themes');
const ids = ['g20i1','g20i2','lci1','lci2','perf1','perf2','tri1','tri2'];
const removed = /^(soc(?:Pct|Text|Cells|Bar)?|evRange(?:Text)?|evMi|erange|hv(?:Text|State|Bar)?|bat(?:t|Bar|Arc|Range|Label)?)$/i;
ids.forEach(family=>[family,family+'c'].forEach(id=>{
    const dir=path.join(root,id);
    const h=fs.readFileSync(path.join(dir,'design.html'),'utf8').replace(/<!--[^]*?-->/g,'').replace(/\/\*[^]*?\*\//g,'');
    const ep=path.join(dir,'logic.extra.js');
    const e=fs.existsSync(ep)?fs.readFileSync(ep,'utf8'):'';
    assert(!/\b(?:socPct|evRangeKm)\b/.test(h+e),id+' HV signal still bound');
    assert(!/>(?:HIGH-VOLTAGE |HV )?BATTERY<|>E-RANGE<|['"]HV BATTERY['"]|['"]E-RANGE['"]|['"]Battery['"]/i.test(h),id+' HV label still drawn');
    const matches=h.match(/data-(?:text|gauge|leds)="[^"]+"/g)||[];
    matches.forEach(m=>assert(!removed.test(m.split('"')[1]),id+' stale HV layer '+m));
    if(!process.argv.includes('--source-only')){
        const theme=JSON.parse(fs.readFileSync(path.join(root,'built',id+'.theme.json'),'utf8'));
        theme.layers.forEach(l=>assert(!removed.test(l.name),id+' built HV layer '+l.name));
        const core=require('../src/theme_core'), sim=require('../src/sim');
        const logic=require(path.join(root,'built',id+'.logic.js'));
        const run=(socPct,evRangeKm)=>logic.update(Object.assign({},sim.at(0,theme.mode),{source:'demo',socPct,evRangeKm}),{params:theme.params||{},fonts:theme.fonts||{},core,state:{},t:0,dt:0.04});
        assert.deepStrictEqual(run(0,0),run(100,999),id+' display still depends on HV charge/range');
    }
    console.log('ok diesel '+id);
}));
