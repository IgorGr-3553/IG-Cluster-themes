// SPDX-License-Identifier: GPL-3.0-or-later
// Host-only. One common, tiled surround and one small type atlas per kit.
// The display server composites BMW pixels in the transparent apertures.
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const core = require('../src/theme_core'), tiles = require('./tiles');
const cfg = require('../../../G05_WINDOWS.json');
const glyphs = ' 0123456789-.:+°CLkm';
const type = {file:'BarlowSemiCondensed-600.woff2', glyphs, size:30, weight:600, cell:[48,64]};
const digest = px => crypto.createHash('sha1').update(px).digest('hex');
const fontDir = path.resolve(__dirname, '../themes/fonts');
function frame(mode) {
    const data = fs.readFileSync(path.join(fontDir, type.file)).toString('base64');

    function caption(x,y,s,align) {
        return '<text x="'+x+'" y="'+y+'" text-anchor="'+(align||'middle')+'">'+s+'</text>';
    }
    return '<!doctype html><meta charset="utf-8"><style>@font-face{font-family:B;src:url(data:font/woff2;base64,'+data+') format("woff2");font-weight:600}body{margin:0;background:#000}text{font:600 16px B;letter-spacing:2px;fill:#9eb0c4}</style>'+
        '<svg width="1920" height="720" xmlns="http://www.w3.org/2000/svg">'+
        caption(100,668,'TIME')+caption(250,668,'OUTSIDE')+caption(402,668,'FUEL')+
        caption(1540,668,'RANGE')+caption(1678,668,'TRIP · KM')+caption(1830,668,'ODO · KM')+
        '<path d="M56 649H449 M1505 649H1882" stroke="#1b2633" stroke-width="1"/>'+
        '</svg>';
}
function add(t, tmp, put, shoot, fontAtlas) {
    const g = t.g05 = {
        acc:cfg.acc, limit:cfg.limit, utcOffsetMinutes:cfg.utcOffsetMinutes,
        viewport:[0,0,1920,646], layers:[]
    };
    core.validateG05(g);
    const file = path.join(tmp,'g05.html');
    fs.writeFileSync(file,frame(t.mode));
    const pixels = shoot(file,1920,720,tmp).rgba;
    const windows = core.factoryWindows(g);
    for(let y=0;y<720;y++) for(let x=0;x<1920;x++) {
        if (core.factoryPixel(windows,x,y)) pixels.fill(0,4*(1920*y+x),4*(1920*y+x+1));
    }
    const a=tiles.tile(pixels,1920,720,8);
    if(!pixels.equals(tiles.untile(a,1920,720))) throw Error('G05 surround did not round trip');
    const f=fontAtlas(fontDir,type,tmp);
    function asset(name,fmt,w,h,buf) {
        const hash=digest(buf);
        t.assets[name]={format:fmt,w,h,sampling:'nearest',sha1:hash,
            file:put(name+'-'+hash.slice(0,12)+'.gz',zlib.gzipSync(buf,{level:9}))};
    }
    asset('g05frame','rgba8',a.w,a.h,a.rgba);
    Object.assign(t.assets.g05frame,{tile:a.T,map:[a.mapW,a.mapH],tiles:a.distinct});
    asset('g05digits','r8',f.w,f.h,f.r8);
    // No panel rectangle at the gear box, central notifications or low telltales.
    core.frameRects().forEach(([x,y,w,h],i)=>g.layers.push({
        name:'g05Base'+i,kind:'effect',shader:'art',x,y,w,h,z:-900,
        binds:{u_img:'g05frame'},uniforms:{u_area:[x/a.T,y/a.T,w/a.T,h/a.T],u_tile:[a.w,a.h,a.T,0]}
    }));
    function label(name,cx,cy,w) {
        const l={name,kind:'effect',shader:'text',x:cx-w/2,y:cy-Math.floor(f.h/2),w,h:f.h,z:110,
            align:'center',cells:12,cellW:f.cw,adv:f.adv,glyphs,binds:{u_font:'g05digits'}};
        const raw=core.layoutText('',l);
        l.uniforms={u_text:raw.codes,u_pos:raw.pos,u_meta:[w,glyphs.length,f.cw,0],u_color:[0.94,0.97,1,1]};
        g.layers.push(l);
    }
    label('g05Time',100,691,130); label('g05Temp',250,691,144);
    label('g05Fuel',402,691,130); label('g05Range',1540,691,132);
    label('g05Trip',1678,691,138); label('g05Odo',1830,691,150);
    ['clock','outsideC','fuelL','rangeKm','tripKm','odoKm'].forEach(s=>{if(t.signals.indexOf(s)<0)t.signals.push(s);});
    return a.rgba.length+f.r8.length;
}
module.exports={add};
