// SPDX-License-Identifier: GPL-3.0-or-later
// IG off-car checks. A successful test is not certification for road use.
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const core = require('../src/theme_core');
const { ThemeRuntime } = require('../src/theme_runtime');
const { Compiler } = require('../tools/design_build');
const { reserveFactoryStrip } = require('../tools/theme_build');
const DR = require('../tools/design_runtime');
const sim = require('../src/sim');
const root = path.join(__dirname, '../themes');
const ids = ['g20i1','g20i2','lci1','lci2','perf1','perf2','tri1','tri2'];
const wheelNames = ['FL','FR','RL','RR'].map(s => 'igTyre' + s);
const readings = [{bar:2.1,c:-5},{bar:2.3,c:30},{bar:2.6,c:42},{bar:2.8,c:50}];
const expected = ['2.1/-5','2.3/30','2.6/42','2.8/50'];
const decode = s => s.replace(/&amp;/g,'&').replace(/&gt;/g,'>').replace(/&lt;/g,'<').replace(/&#x27;/g,"'").replace(/&quot;/g,'"');
const ctx = { params:{}, fonts:{}, core, state:{}, t:0, dt:0.04 };
function sourceTest() {
    ids.forEach(family => [family,family+'c'].forEach(id => {
        const h = fs.readFileSync(path.join(root,id,'design.html'),'utf8');
        assert(h.includes('<meta name="ig-factory-strip" content="646">'),id);
        assert(!/<rect\b[^>]*\bdata-map(?:\s|=)/.test(h),id+' has obsolete map slot');
        if (id.endsWith('c')) {
            wheelNames.forEach((name,i) => {
                const tag = h.match(new RegExp('<text\\b[^>]*data-text="'+name+'"[^>]*>'));
                assert(tag,id+' missing '+name);
                const w = Number(tag[0].match(/data-width="(\d+)"/)[1]);
                assert(w>=60 && w<=150,id+' invalid wheel panel width');
                const expr = decode(tag[0].match(/data-text-expr="([^"]+)"/)[1]);
                const compiler = new Compiler({},{});
                const binding = compiler.compile(expr,null,'text-expr');
                const fn = new Function('return ('+binding.source+')')();
                const run = sig => DR.evaluate({}, 'wheel', fn, DR.undef(sig), {}, ctx);
                assert.strictEqual(run({tyres:readings}),expected[i],id+' '+name);
                const missing = readings.slice(); missing[i] = {bar:null,c:22};
                assert.strictEqual(run({tyres:missing}),'--/22',id+' partial tyre data');
                missing[i] = {bar:2.3,c:null};
                assert.strictEqual(run({tyres:missing}),'2.3/--',id+' partial tyre data');
                assert.strictEqual(run({}),'--/--',id+' missing TPMS');
                assert.strictEqual(run({tyres:[]}), '--/--',id+' missing wheel');
            });
        }
        console.log('ok source factory strip '+id);
    }));
    // No browser, real renderer client not needed: test all curtain rectangles.
    const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(),'ig-strip-'));
    fs.copyFileSync(path.join(__dirname,'../src/shaders/rect.frag'),path.join(tmp,'fs_rect.frag'));
    const rects = [];
    const rt = new ThemeRuntime({
        effect(o) { rects.push(o); return 'l'+rects.length; },
        uniform() {}, drop() {}
    }, tmp);
    assert.strictEqual(rt._curtain().length,3);
    rects.forEach(r=>assert(r.y>=0 && r.y+r.h<=646,'switch curtain covers factory strip'));
    fs.unlinkSync(path.join(tmp,'fs_rect.frag'));fs.rmdirSync(tmp);
    // Guard even a dynamic position binding that tries to move a layer into the strip.
    const layer={name:'test',kind:'effect',shader:'rect',x:200,y:600,w:40,h:30,uniforms:{}};
    const theme={bottom:646,layers:[layer],assets:{}};
    const diff = new core.Differ(theme);
    const bad=diff.changes({test:{visible:true,y:640}})[0];
    assert.strictEqual(bad.set.visible,0);
    assert.strictEqual(bad.set.y,undefined);
    const good=diff.changes({test:{visible:true,y:608}})[0];
    assert.strictEqual(good.set.visible,1);
    assert.strictEqual(good.set.y,608);
    assert(core.check({bottom:720,ship:true,layers:[],assets:{}}).length>0,'old 720px theme must be refused');
    const gauge={name:'gauge',shader:'gauge',x:200,y:100,w:80,h:600,uniforms:{u_look:[0,0,2,0],u_area:[50,25,20,150]}};
    assert(reserveFactoryStrip(gauge,646,4));
    assert.strictEqual(gauge.h,546);
    assert.strictEqual(gauge.uniforms.u_look[3],546/600);
    assert.strictEqual(gauge.uniforms.u_area[3],546/4);
    assert(!reserveFactoryStrip({shader:'text',y:635,h:20},646,4));
    assert(!reserveFactoryStrip({shader:'gauge',y:646,h:20},646,4));
    console.log('ok curtain / gauge clip / invalid motion / stale-theme rejection');
}
sourceTest();
if(process.argv.includes('--source-only'))process.exit(0);
ids.forEach(family => [family,family+'c'].forEach(id => {
    const theme = JSON.parse(fs.readFileSync(path.join(root,'built',id+'.theme.json'),'utf8'));
    assert.strictEqual(theme.bottom,646,id+' wrong bottom');
    assert(!theme.map,id+' still has a map');
    assert.deepStrictEqual(core.check(theme),[],id+' limits');
    theme.layers.forEach(l => assert(l.y>=0 && l.y+l.h<=646,id+' '+l.name+' covers factory strip'));
    const art = theme.layers.find(l=>l.name==='art');
    assert(art && art.y===0 && art.h===646,id+' art covers strip');
    if(id.endsWith('c')) {
        const logic=require(path.join(root,'built',id+'.logic.js'));
        const getCtx=()=>({params:theme.params||{},fonts:theme.fonts||{},core,state:{},t:0,dt:0.04});
        const sig=Object.assign({},sim.at(0,'comfort'),{source:'demo',tyres:readings});
        const out=logic.update(sig,getCtx());
        const none=logic.update({source:'car'},getCtx());
        wheelNames.forEach((name,i)=>{
            const l=theme.layers.find(l=>l.name===name);
            assert(l && l.shader==='text',id+' missing '+name);
            assert.strictEqual(out[name].text,expected[i],id+' '+name);
            assert.strictEqual(none[name].text,'--/--',id+' absent '+name);
            // Standard positive and negative/three-digit temperatures must fit.
            [expected[i],'2.4/100','2.4/-40','--/--'].forEach(s=>{
                const width=s.split('').reduce((n,c)=>{const k=l.glyphs.indexOf(c);assert(k>=0,id+' missing glyph '+c);return n+l.adv[k];},0);
                assert(width<=l.w,id+' '+name+' clips '+s+' ('+width+' > '+l.w+')');
            });
        });
    }
    console.log('ok built factory strip '+id);
}));
