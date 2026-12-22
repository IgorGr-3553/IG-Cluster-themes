// SPDX-License-Identifier: GPL-3.0-or-later
// Host-side G05 layout. One logical pixel is one physical pixel. Keep live
// gauges registered to their artwork by sampling both through the same map.
'use strict';
const core = require('../src/theme_core'), cfg = require('../../../G05_WINDOWS.json');
const windows=core.factoryWindows(cfg);
const W=1920,H=646;
const clamp=t=>Math.max(0,Math.min(1,t));
function smooth(t){t=clamp(t);return t*t*(3-2*t);}
const base=id=>id.replace(/c$/,'');
// Inverse transform for only the upper ends of the tracks. No glyph atlas,
// main speed or gear layer is resampled. The ladder and needle follow the arc.
function track(family,x,y){
    const u=Math.min(x,1919-x);
    switch(family){
    case 'g20i1':
    case 'g20i2': {
        const one=family==='g20i1', edge=one?748:817;
        if(y<158 && u>=380 && u<690) {
            const dx=(edge-690)*clamp((u-380)/241);
            return [x+(x<960?1:-1)*dx,y];
        }
        if(one&&u>753&&u<824&&y<538)return [x,88+(y-185)*(450/353)];
        break;
    }
    case 'tri1':
    case 'tri2':
        if(y<309 && u>=598) {
            const weight=smooth((u-599)/168);
            // The ticks get a shallower crown. Keep the inner scale numerals
            // on a separate near-unit-pitch band, away from the gear display.
            const top=151*weight,a=131+74*weight,b=202+61*weight;
            if(y<=a)return [x,131*(y-top)/(a-top)];
            if(y<=b)return [x,131+(y-a)*71/(b-a)];
            return [x,202+(y-b)*107/(309-b)];
        }
        break;
    }
    return [x,y];
}
function field(id,name,p,f,paths){
    const family=base(id);
    const valid={g20i1:['speed','engine'],g20i2:['speed'],tri1:['ribsL'],tri2:['tach','ladder']};
    const reshape=valid[family] && valid[family].indexOf(name)>=0;
    const [ox,oy,w,h]=p.rect;
    const copies=Object.keys(paths).map(n=>paths[n]).filter(q=>q.copy===name);
    const y0=oy;
    const height=family==='tri2'&&name==='ladder'?206:h;
    const dest=Buffer.alloc(4*w*height);
    for(let i=0;i<height;i++) for(let j=0;j<w;j++) {
        const x=ox+j,y=y0+i;
        const xy=reshape ? track(family,x,y) : [x,y];
        const sx=Math.round(xy[0])-ox,sy=Math.round(xy[1])-oy;
        if(sx<0||sx>=w||sy<0||sy>=h) continue;
        const idx=4*(sy*w+sx);
        if(!f.rgba[idx+3])continue;
        if(y<150 && x>=710 && x<1210)continue;
        // A translated instance may lie under the camera on the other side.
        if(y<150 && copies.some(q=>{
            const cx=q.at[0]+(q.flip?w-1-j:j);
            return q.at[1]+i<150 && cx>=710 && cx<1210;
        }))continue;
        f.rgba.copy(dest,4*(i*w+j),idx,idx+4);
    }
    f.h=height;f.rgba=dest;p.rect[1]=y0;p.rect[3]=height;
}
// Partly rounded corners on the shallow hood. All of x=710..1209, y=0..149
// stays black, including during the opening animation.
function notch(x){
    const d=Math.abs(x-959.5);
    return 156-159*smooth((d-249)/60);
}
function art(id,rgba){
    const family=base(id),comfort=id!==family;
    const pix=new Uint32Array(rgba.buffer,rgba.byteOffset,W*H);
    const raw=pix.slice();
    const black=0xff000000;
    const fill=(x,y,w,h,c=black)=>{for(let j=y;j<y+h;j++)pix.fill(c,W*j+x,W*j+x+w);};
    function blit(x,y,w,h,dx,dy){
        for(let j=y;j<y+h;j++)pix.set(raw.subarray(j*W+x,j*W+x+w),(j+dy)*W+x+dx);
    }
    function remap(x0,y0,w,h){
        for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++){
            const [sx,sy]=track(family,x,y);
            if(sy<0){pix[W*y+x]=black;continue;}
            if((family==='tri1'||family==='tri2')&&sy!==y){
                // Filter the narrow ribs at the crown rather than dropping
                // entire lines when the new arc occupies fewer rows.
                const end=track(family,x,y+1)[1];
                let r=0,g=0,b=0;
                for(let k=0;k<4;k++){
                    const c=raw[W*Math.floor(sy+(end-sy)*(k+.5)/4)+x];
                    r+=c&255;g+=(c>>>8)&255;b+=(c>>>16)&255;
                }
                pix[W*y+x]=black|(r>>2)|((g>>2)<<8)|((b>>2)<<16);
            }else pix[W*y+x]=raw[W*Math.round(sy)+Math.round(sx)];
        }
    }
    if(family==='g20i1'||family==='g20i2'){
        const one=family==='g20i1';
        remap(380,0,310,158);remap(1230,0,310,158);
        fill(690,0,540,158);
        if(one){
            remap(754,186,69,352);remap(1097,186,69,352);
            blit(750,60,106,32,-14,99); blit(1064,60,106,32,14,99);
            if(comfort){fill(822,95,276,395);blit(822,95,276,395,0,58);}
            else {fill(878,171,164,335);blit(878,171,164,335,0,16);}
        } else {
            const y=comfort?41:80,dy=comfort?110:68;
            fill(330,248,379,170);blit(330,248,379,149,0,32);blit(330,398,379,15,0,20);
            fill(820,0,300,477);blit(820,y,300,477-y,0,dy);
        }
    }
    if(family==='lci1'||family==='lci2'){
        const one=family==='lci1';
        const minX=one?710:640, maxX=1920-minX, span=maxX-minX;
        const top=one?72:108;
        const delta=one?85:55;
        const dark=one?0xff230b05:0xff170e09;
        fill(minX,top,span,523-top,dark);
        // Keep the entire data block together and take the extra space
        // from the empty band above the car, not from its type size.
        if(one){
            blit(710,72,500,140,0,delta);
            blit(710,212,500,311,0,55);
        } else {
            blit(640,108,640,414,0,delta);
            // Range, clear of the BMW speed sign.
            if(comfort){
                fill(851,542,210,35,dark);
                blit(851,542,210,35,-383,-408);
            }
            fill(515,580,105,24,0xff100906);
            blit(550,582,80,24,-119,0);
        }
    }
    if(family==='perf1'){
        blit(1100,65,235,77,260,-52);
        fill(1100,65,235,77);
        // Move fuel/range under the left arc to the left of the sign.
        fill(115,566,410,80);
        blit(115,566,410,80,-58,0);
    }
    if(family==='perf2'){
        const bg=raw[30*W+101];
        fill(460,0,1040,62,bg);
        fill(674,75,560,213,bg);
        blit(676,79,552,127,0,78);
        fill(285,581,305,65,bg);blit(285,581,305,65,-105,0);
    }
    if(family==='tri1'||family==='tri2')remap(600,0,720,309);
    if(family==='tri1')fill(240,219,263,40);
    if(family==='tri2'){
        // Keep the entire small ring below the assistance aperture.
        fill(267,246,350,373);
        blit(267,246,350,373,0,22);
    }
    if(family==='lci1'){
        // Match the inside of the hexagon, not its blue exterior.
        for(let y=156;y<284;y++)for(let x=710;x<1210;x++){
            const k=y*W+x,c=pix[k];
            if(((c>>>16)&255)>92 && (c&255)<46)pix[k]=0xff280a04;
        }
    }
    const [ax,ay,aw,ah]=cfg.acc;
    if(family==='lci1'||family==='lci2'){
        const dark=family==='lci1'?0xff0a0300:0xff0f0604;
        for(let y=ay-8;y<ay+ah+8;y++){
            const cut=Math.max(0,ay+6-y,y-ay-ah+7);
            fill(ax-9+cut,y,aw+18-2*cut,1,dark);
        }
    }
    // The mask is baked into the design as well as the matte behind it.
    for(let x=0;x<W;x++){
        const edge=notch(x);
        for(let y=0;y<Math.ceil(edge);y++)pix[W*y+x]=black;
        if(edge>0 && family.indexOf('tri')!==0)pix[W*Math.ceil(edge)+x]=0xff453c33;
    }
    for(let y=0;y<H;y++) for(let x=0;x<W;x++)if(core.factoryPixel(windows,x,y))pix[y*W+x]=0;
}
function place(t){
    const id=t.id, family=base(id), comfort=id!==family;
    function move(re,dx,dy){
        t.layers.filter(l=>re.test(l.name)).forEach(l=>{l.x+=dx;l.y+=dy;});
    }
    function drop(re){t.layers=t.layers.filter(l=>!re.test(l.name));}
    // An actual gap in the LED geometry keeps flash / redline states out
    // of the camera area. The LEDs retain their width, pitch and order.
    function split(gap,y){
        const l=t.layers.find(l=>/^(shift|lights)$/.test(l.name));
        if(!l)return;
        l.w+=gap-l.uniforms.u_lean[1];l.x=960-l.w/2;l.y=y;
        l.uniforms.u_lean[1]=gap;l.uniforms.u_geom[0]=l.w;
    }
    if(family==='g20i1'){
        drop(/^turnCover/);
        move(/^shift$/,0,144);
        const row=t.layers.find(l=>l.name==='shift');
        if(row){row.x=840;row.w=240;row.uniforms.u_geom[0]=240;row.uniforms.u_geom[2]=11;}
        move(/^igTyre/,0,58);
        move(/^(tyre|psi|temp|gDot|gText)/,0,16);
    }
    if(family==='g20i2'){
        move(/^kmh$/,0,32);
        move(/^(igTyre|tyreHot|psi|temp|coldNote)/,0,comfort?110:68);
    }
    if(family==='lci1'){
        split(550,23);
        const row=t.layers.find(l=>l.name==='shift');
        if(row){row.x=450;row.w=1020;row.uniforms.u_geom[0]=1020;row.uniforms.u_geom[2]=22;}
        move(/^(powerBar|meter|val156|eleUnit|eleLabel|sysWords|sysNum|avgEv|evUnit|zones)$/,0,85);
        move(/^(igTyre|tyres|psi|temp)/,0,55);
    }
    if(family==='lci2'){
        split(560,86);
        drop(/^lensTop$/);move(/^lensBot$/,0,-12);
        move(/^(power|engHp|elHp|sysHp|elecLbl|meterNeg|meterPos|zone|padsF|padsR|psiF|psiR|temp..|igTyre..)$/,0,55);
        move(/^range$/,-119,0);
        move(/^igBoost$/,-383,-408);
    }
    if(family==='perf1'){
        const lights=t.layers.find(l=>l.name==='lights');
        if(lights){lights.x=708;lights.y=158;lights.w=504;lights.uniforms.u_geom[0]=504;lights.uniforms.u_geom[2]=35;}
        drop(/^(pw|pwUnit|ranges|rangeUnit)$/);
        move(/^sys$/,-532,-48);move(/^range$/,-524,-48);
        move(/^igBoost$/,260,-52);
        move(/^(gearMode|gear|rpm|rpmUnit)$/,comfort?-20:0,-60);move(/^speed$/,0,-52);
        move(/^(nL|uL|fuelBar)$/,-58,0);
    }
    if(family==='perf2'){
        split(574,6);
        drop(/^(engText|zoneC|zoneE|zoneP)$/);
        move(/^(powerText|mpgText|boostText|shareText|power|boost|demand|share)$/,0,78);
        move(/^fuel$/,-105,0);
    }
    if(family==='tri1'){
        move(/^(gear|mode|gPrev|gNext)$/,0,23);
        move(/^(total|avg)$/,0,6);
    }
    if(family==='tri2')move(/^(pw|pwTint|pwDim|zoneOn|mpg|pTotal|pEng|igBoost|trip)$/,0,22);
    if(family==='lci2')move(/^spd$/,0,10);
    // A translated gauge must sample the artwork at its final location.
    for(const l of t.layers)if(l.shader==='gauge'){
        const hits=r=>l.x<r[0]+r[2] && l.x+l.w>r[0] && l.y<r[1]+r[3] && l.y+l.h>r[1];
        const [cx,cy,r]=cfg.limit;
        if(!l.uniforms.u_area[2]){
            if(!hits(cfg.acc)&&!hits([cx-r,cy-r,r*2,r*2]))continue;
            // Keep the fill additive, but reject transparent native pixels.
            l.uniforms.u_tile=l.uniforms.u_tile.slice();
            l.uniforms.u_tile[3]=1;
        }
        const tile=t.assets.art.tile;
        l.uniforms.u_area=[l.x/tile,l.y/tile,l.w/tile,l.h/tile];
    }
}
module.exports={art,field,place,notch};
