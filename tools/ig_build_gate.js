// SPDX-License-Identifier: GPL-3.0-or-later
// Refuse incomplete or stale metric output. Does not certify use on roads.
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const crypto = require('crypto');
const root = path.join(__dirname, '..');
const cl = path.join(root, 'native/vizualyse-cluster');
const ids = ['g20i1','g20i1c','g20i2','g20i2c','lci1','lci1c','lci2','lci2c','perf1','perf1c','perf2','perf2c','tri1','tri1c','tri2','tri2c'];
const marker = path.join(cl, 'metric-build.json');
function sha(p) {return crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex');}
function rel(p) {return path.relative(root,p).split(path.sep).join('/');}
function inputFiles(dir) {
    const out=[];
    fs.readdirSync(dir,{withFileTypes:true}).forEach(e=>{ const p=path.join(dir,e.name); if(e.isDirectory()) out.push(...inputFiles(p)); else if(e.isFile() && !/^(?:logic\.js|art\.html|theme\.src\.json|sprite\..*\.png)$/.test(e.name)) out.push(rel(p)); });
    return out;
}
function files() {
    const c=JSON.parse(fs.readFileSync(path.join(cl,'component.json'),'utf8'));
    const set=new Set([rel(path.join(cl,'component.json')),'apps/vizualyse_cluster/src/vehicle_signals.js','apps/vizualyse_cluster/release.json','apps/vizualyse_cluster/mgu-app.json']);
    ['tools/picker_build.js','tools/g05.js','tools/g05_layout.js','test/g05_test.js','src/sim.js','src/theme_core.js','src/theme_runtime.js','src/server.js','src/picker_view.js','tools/design_build.js','tools/theme_build.js','test/factory_strip_test.js','test/diesel_test.js','test/scale260_test.js','test/diesel_boost_test.js','tools/diesel_layout.js','tools/preview.html'].forEach(n=>set.add(rel(path.join(cl,n))));
    set.add('apps/vizualyse_cluster/src/vizualyse_cluster.js'); set.add('G05_WINDOWS.json'); set.add('tools/ig_gallery.js'); set.add('tools/ig_gallery.html'); set.add('PREVIEWS.html');
    ids.forEach(id=>{
        const built=path.join(cl,'themes/built',id+'.theme.json');
        const large='previews/'+id+'.png', preview=fs.readFileSync(path.join(root,large));
        assert(preview.readUInt32BE(0)===0x89504e47 && preview.readUInt32BE(16)===1920 && preview.readUInt32BE(20)===720,id+' missing full-size preview');
        set.add(large);
        const t=JSON.parse(fs.readFileSync(built,'utf8')); assert(t.ship!==false && t.id===id,id+' is not shipped');
        assert(t.g05 && t.g05.viewport.join(',')==='0,0,1920,646' && t.g05.layers.length===12 && t.bottom===646 && !t.map && t.layers.every(l=>l.y>=0 && l.y+l.h<=646),id+' factory strip / map failed');
        const dir=path.join(cl,'themes',id); ['design.html','logic.js','theme.src.json','art.html'].forEach(n=>set.add(rel(path.join(dir,n))));
        inputFiles(dir).forEach(n=>set.add(n));
        [built,path.join(cl,'themes/built',id+'.logic.js'),path.join(cl,'picker',id+'.png'),path.join(cl,'picker',id+'.thumb.png')].forEach(p=>set.add(rel(p)));
    });
    inputFiles(path.join(cl,'themes/fonts')).forEach(n=>set.add(n));
    c.files.filter(f=>/^(themes\/built\/|picker\/|src\/shaders\/)/.test(f.from)).forEach(f=>set.add(rel(path.join(cl,f.from))));
    return Array.from(set).sort();
}
const hashes={};files().forEach(p=>{hashes[p]=sha(p);});
if(process.argv[2]==='--record') fs.writeFileSync(marker,JSON.stringify({schema:1,files:hashes},null,2)+'\n');
else {const m=JSON.parse(fs.readFileSync(marker,'utf8'));assert.strictEqual(m.schema,1);assert.deepStrictEqual(hashes,m.files,'source/assets changed after build; run BUILD_WINDOWS.cmd again');}
console.log('Metric build manifest OK: '+ids.length+' themes, '+Object.keys(hashes).length+' files.');
