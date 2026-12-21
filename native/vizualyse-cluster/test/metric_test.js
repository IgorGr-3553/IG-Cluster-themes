// SPDX-License-Identifier: GPL-3.0-or-later
// Additional off-car checks for the metric preview; never a road-use certification.
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const core = require('../src/theme_core');
const sim = require('../src/sim');
const base = path.join(__dirname, '../themes/built');
const layers = {g20i1:'speedText',g20i1c:'speedText',g20i2:'kmh',g20i2c:'kmh',lci1:'speedText',lci1c:'speedText',lci2:'spd',lci2c:'spd',perf1:'speed',perf1c:'speed',perf2:'speedText',perf2c:'speedText',tri1:'speed',tri1c:'speed',tri2:'speed',tri2c:'speed'};
Object.keys(layers).forEach(id => {
    const theme = JSON.parse(fs.readFileSync(path.join(base,id+'.theme.json'),'utf8'));
    const logic = require(path.join(base,id+'.logic.js'));
    [0,50,100,130,200,260,280,330].forEach(kmh => {
        const ctx = {params:theme.params||{},fonts:theme.fonts||{},core,state:{},t:0,dt:0.04};
        const signal = Object.assign({},sim.at(0,theme.mode),{source:'demo',kmh});
        const out = logic.update(signal,ctx);
        assert.strictEqual(String(out[layers[id]].text),String(kmh),id+' digital speed at '+kmh);
    });
    const ctx = {params:theme.params||{},fonts:theme.fonts||{},core,state:{},t:0,dt:0.04};
    const out = logic.update({source:'car'},ctx);
    assert.strictEqual(String(out[layers[id]].text),'--',id+' missing speed must not show a number');
    console.log('ok metric speed '+id);
});
