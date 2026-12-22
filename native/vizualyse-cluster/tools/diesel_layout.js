// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';
// Centres in the final 1920 x 720 coordinate system, independent of SVG group scales.
// Column 1: elapsed seconds. Optional column 2: manifold boost where there is
// no suitable digital gauge already. Use an existing numeric atlas.
const layout = {
    g20i1: [[544,490]], g20i1c: [[556,547]],
    g20i2: [[489,452]], g20i2c: [[489,452],[679,452]],
    lci1: [[505,408]], lci1c: [[505,408]],
    lci2: [[483,448]], lci2c: [[483,448],[960,561]],
    perf1: [[428,492],[1236,116]], perf1c: [[428,492],[1236,116]],
    perf2: [[442,518]], perf2c: [[442,518]],
    tri1: [[960,515]], tri1c: [[960,515]],
    tri2: [[960,568],[448,535]], tri2c: [[1003,459],[448,480]]
};
function art(id) {
    return '<style>@font-face{font-family:IGDash;src:url(../fonts/BarlowSemiCondensed-600.woff2);font-weight:600}</style>' +
    layout[id].map(([x,y],i) => {
        const tag = (left,w,align,str) => '<div style="position:fixed;z-index:90;top:'+(y-16)+'px;left:'+left+
            'px;width:'+w+'px;font:600 22px/32px IGDash,sans-serif;letter-spacing:0.6px;text-align:'+align+
            ';color:#c3d0db;white-space:nowrap">'+str+'</div>';
        return tag(x-93,72,'right',i?'BOOST':'0–100') + tag(x+58,34,'left',i?'bar':'s');
    }).join('');
}
function add(spec) {
    const pos = layout[spec.id];
    const candidates = Object.keys(spec.fonts).filter(k=>{
        const f=spec.fonts[k];
        return f.size>=16 && f.size<=34 && /0/.test(f.glyphs) &&
            spec.layers.some(l=>l.font===k && l.y+f.cell[1]<588);
    }).sort((a,b)=> Math.abs(spec.fonts[a].size-26)-Math.abs(spec.fonts[b].size-26));
    if (!candidates.length) throw Error(spec.id+': no reusable numeric atlas');
    const font=candidates[0], f=spec.fonts[font];
    for (const ch of '0123456789.-') if (!f.glyphs.includes(ch)) f.glyphs+=ch;
    pos.forEach(([x,y],i)=>spec.layers.push({
        name:i?'igBoost':'igSprint',shader:'text',font,x:x-18,y:y-Math.round(f.cell[1]/2),
        w:74,cells:5,align:'center',text:'--',z:95,uniforms:{u_color:i?[0.30,0.83,1,1]:[0.96,0.98,1,1]}
    }));
    ['sprintSec','boostBar'].forEach(s=>{if(spec.signals.indexOf(s)<0)spec.signals.push(s);});
}
function applyReadouts(sig,result) {
    function number(x,max) {return typeof x==='number' && isFinite(x) && x>=0 && x<=max ? x.toFixed(1) : '--';}
    result.igSprint={text:number(sig.sprintSec,60)};
    result.igBoost={text:number(sig.boostBar,9.9)};
}
module.exports={layout,art,add,applyReadouts};
