// SPDX-License-Identifier: GPL-3.0-or-later
// Validate the real, quantized screen rectangles and alpha of the compiled
// G05 surround, independently of the design-space notification test.
'use strict';
const fs=require('fs'), path=require('path'), assert=require('assert'), zlib=require('zlib');
const core=require('../src/theme_core'), tiles=require('../tools/tiles'), sim=require('../src/sim');
const dir=path.join(__dirname,'../themes/built');
const cfg=require('../../../G05_WINDOWS.json');
const ids=Object.keys(require('../tools/diesel_layout').layout);
const overlap=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
const seen={};
assert.strictEqual(core.panelClock(Date.UTC(2026,1,1,22,17),180),'01:17');
assert.throws(()=>core.validateG05(Object.assign({},cfg,{limit:[666,552,22]})));
assert.throws(()=>core.validateG05(Object.assign({},cfg,{acc:[116,85,1100,600]})));
const camera=[710,0,500,150];
ids.forEach(id=>{
    const base=require(path.join(dir,id+'.theme.json'));
    assert(base.g05,id+' missing G05 profile');
    const t=core.onPanel(base), g=base.g05;
    assert.deepStrictEqual(g.viewport,[0,0,1920,646],id+' full scale');
    const art=t.assets.art;
    const rgbaArt=tiles.untile({w:art.w,h:art.h,T:art.tile,rgba:zlib.gunzipSync(fs.readFileSync(path.join(dir,art.file)))},1920,646);
    const windows=core.factoryWindows(g);
    for(let y=0;y<646;y++) for(let x=0;x<1920;x++) {
        const clear=core.factoryPixel(windows,x,y), idx=(1920*y+x)*4;
        if(rgbaArt[idx+3] !== (clear?0:255))throw Error(id+' art alpha at '+x+','+y);
        if(y<150 && x>=710 && x<1210 && (rgbaArt[idx]||rgbaArt[idx+1]||rgbaArt[idx+2]))throw Error(id+' artwork behind camera');
    }
    const original=base.layers.find(l=>l.name==='art');
    assert.deepStrictEqual(original.uniforms.u_area,[0,0,1920/art.tile,646/art.tile]);
    const ink={};
    function checkField(l,b,r) {
        const a=t.assets[l.binds.u_field],u=l.uniforms;
        if(!ink[a.file])ink[a.file]=zlib.gunzipSync(fs.readFileSync(path.join(dir,a.file)));
        const buf=ink[a.file];
        if(u.u_area[2]){
            assert.deepStrictEqual(u.u_area,[b[0]/art.tile,b[1]/art.tile,b[2]/art.tile,b[3]/art.tile],id+' misaligned art for '+l.name);
            if(r!==camera)return; // gauge.frag also rejects transparent substrate
        }
        for(let y=Math.max(b[1],r[1]);y<Math.min(b[1]+b[3],r[1]+r[3]);y++){
            for(let x=Math.max(b[0],r[0]);x<Math.min(b[0]+b[2],r[0]+r[2]);x++){
                if(r!==camera&&!core.factoryPixel(windows,x,y)) continue;
                const fx=u.u_pool[3]?b[2]-(x-b[0])-1:x-b[0];
                const fy=Math.floor((y-b[1]+.5)*a.h/b[3]*(u.u_look[3]||1));
                if(buf[4*(fy*a.w+fx)+3]) throw Error(id+' '+l.name+' field in protected area '+x+','+y);
            }
        }
    }
    Object.keys(cfg).forEach(k=>assert.deepStrictEqual(g[k],cfg[k],id+' stale profile '+k));
    const s=g.limit, native=[g.acc,[s[0]-s[2],s[1]-s[2],s[2]*2,s[2]*2],
        [696,588,528,132],[560,660,340,60],[1356,640,116,80]];
    assert.deepStrictEqual(core.check(base),[]);
    assert(t.layers.length+core.g05Curtain(g).length<=64 && Object.keys(t.assets).length<=16);
    assert(!t.layers.some(l=>/^(cruise|setMark|setPointer|limit|setV$|set$)/.test(l.name)),id+' mock ADAS');
    assert(t.layers.some(l=>l.name==='igSprint'),id);
    const frame=g.layers.filter(l=>l.binds.u_img==='g05frame');
    assert.deepStrictEqual(frame.map(l=>[l.x,l.y,l.w,l.h]),core.frameRects());
    core.g05Curtain(g).forEach(b=>native.forEach(r=>assert(!overlap(b,r),id+' curtain '+b+' hits '+r)));
    const a=base.assets.g05frame;
    if(!seen[a.file]) {
        const rgba=tiles.untile({w:a.w,h:a.h,T:a.tile,rgba:zlib.gunzipSync(fs.readFileSync(path.join(dir,a.file)))},1920,720);
        const bitmap=Buffer.alloc(1920*720);
        frame.forEach(l=>{
            assert.deepStrictEqual(l.uniforms.u_area,[l.x/a.tile,l.y/a.tile,l.w/a.tile,l.h/a.tile]);
            for(let y=l.y;y<l.y+l.h;y++)bitmap.fill(1,y*1920+l.x,y*1920+l.x+l.w);
        });
        for(let y=0;y<720;y++) for(let x=0;x<1920;x++) {
            const p=y*1920+x, i=p*4;
            const clear=(x>=696&&x<1224&&y>=588)||(x>=1356&&x<1472&&y>=640)||
                (x>=560&&x<900&&y>=660)||(x>=g.acc[0]&&x<g.acc[0]+g.acc[2]&&y>=g.acc[1]&&y<g.acc[1]+g.acc[3])||
                Math.pow(x+.5-s[0],2)+Math.pow(y+.5-s[1],2)<=s[2]*s[2];
            if(bitmap[p]*rgba[i+3] !== (clear?0:255)) throw Error(id+' wrong alpha at '+x+','+y);
            if(y<150 && x>=710 && x<1210 && (rgba[i]||rgba[i+1]||rgba[i+2])) throw Error('ink behind camera');
        }
        seen[a.file]=true;
    }
    const check=(l,b)=>{
        assert(b[0]>=0&&b[1]>=0&&b[2]>0&&b[3]>0&&b[0]+b[2]<=1920&&b[1]+b[3]<=720,id+' outside panel '+l.name+' '+b);
        assert.strictEqual(b[2],l.w);assert.strictEqual(b[3],l.h);
        if(l.binds.u_img==='g05frame'||l.name==='art')return;
        native.concat([camera]).forEach(r=>{
            if(!overlap(b,r))return;
            if(l.shader==='gauge')return checkField(l,b,r);
            // One packed string spans both flanks on LCI. Check the actual
            // glyph cells below, including missing values and changing data.
            if(id==='lci1'&&l.name==='val160'&&r===camera)return;
            if(l.shader==='leds'&&r===camera){
                const gap=l.uniforms.u_lean[1]-Math.abs(l.uniforms.u_lean[0]);
                assert(gap>=500 && b[0]+b[2]/2===960 && l.uniforms.u_geom[0]===b[2],id+' shift LED clearance');
                return;
            }
            throw Error(id+' '+l.name+' '+b+' crosses '+r);
        });
    };
    const differ=new core.Differ(t), logic=require(path.join(dir,id+'.logic.js'));
    const ctx={t:0,dt:.04,core,fonts:t.fonts,params:t.params,state:{}};
    const xy={};
    t.layers.forEach(l=>{xy[l.name]=core.bounds(t,l);check(l,xy[l.name]);});
    const exercise=sig=>{
        const out=core.frameValues(t,sig,logic.update(sig,ctx));
        if(id==='lci1'&&out.val160&&out.val160.visible!==false){
            const l=t.layers.find(l=>l.name==='val160'),u=out.val160.uniforms;
            for(let i=0;i<u.u_meta[3];i++)assert(!overlap([l.x+u.u_pos[i],l.y,l.cellW,l.h],camera),'LCI text behind camera');
        }
        differ.changes(out).forEach(c=>{
            if(!c.set)return;
            const b=xy[c.layer.name];
            if(c.set.x!=null)b[0]=c.set.x;
            if(c.set.y!=null)b[1]=c.set.y;
            check(c.layer,b);
        });
        return out;
    };
    const missing=exercise({source:'car'});
    assert.strictEqual(missing.g05Temp.text,'--');
    assert.strictEqual(missing.g05Time.text,'--:--');
    const full=exercise({source:'car',kmh:0,clock:'23:59',rangeKm:4094,fuelL:74,odoKm:9999999,tripKm:65534,outsideC:-55.5});
    assert.strictEqual(full.g05Fuel.text,'74 L');
    assert.strictEqual(full.g05Temp.text,'-55.5°C');
    g.layers.filter(l=>l.shader==='text').forEach(l=>{
        const text=full[l.name].text;
        const w=text.split('').reduce((n,c)=>n+l.adv[l.glyphs.indexOf(c)],0);
        assert(w<=l.w,id+' '+l.name+' clips '+text+' '+w);
    });
    for(let i=0;i<100;i++){ctx.t=i/5;exercise(Object.assign({},sim.at(ctx.t,t.mode),{source:'demo'}));}
});
console.log('ok G05: '+ids.length+' layouts, camera, native ACC / sign apertures, notification and gear windows, side masks, data and motion');
