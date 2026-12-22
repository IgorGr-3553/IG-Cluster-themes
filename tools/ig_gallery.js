// SPDX-License-Identifier: GPL-3.0-or-later
// Local HTML viewer. The optional SVG overlays illustrate the stock layer
// behind the cutouts, and are never included in the cluster or picker assets.
'use strict';
const fs=require('fs'), path=require('path');
const root=path.resolve(__dirname,'..');
const cfg=JSON.parse(fs.readFileSync(path.join(root,'G05_WINDOWS.json'),'utf8'));
const dest=process.argv[2]||path.join(root,'PREVIEWS.html');
const images={};
const pairs={g20i1:'G20 · 1',g20i2:'G20 · 2',lci1:'LCI · 1',lci2:'LCI · 2',perf1:'Performance · 1',perf2:'Performance · 2',tri1:'Trio · 1',tri2:'Trio · 2'};
for(const pair of Object.keys(pairs))for(const suffix of ['c','']){
    const id=pair+suffix, src='previews/'+id+'.png';
    const buf=fs.readFileSync(path.join(root,src));
    if(buf.readUInt32BE(0)!==0x89504e47||buf.readUInt32BE(16)!==1920||buf.readUInt32BE(20)!==720)throw Error('Missing PNG '+id);
    images[id]=process.argv[2]?'data:image/png;base64,'+buf.toString('base64'):src;
}
const page=fs.readFileSync(path.join(__dirname,'ig_gallery.html'),'utf8');
fs.writeFileSync(dest,page.replace('/*CONFIG*/null',JSON.stringify({cfg,images,pairs})));
console.log('16 PNG previews -> '+dest);
