// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Yousaf Khan
/**
 * A PNG of a theme at a moment of the bench drive, drawn by the preview in
 * headless Chrome (WebGL through SwiftShader):
 *   node tools/preview_shot.js <id> <seconds> <out.png> [--chrome PATH]
 * Use it to compare a theme with its mockup and to check a shader compiles.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { serve } = require('./preview_serve.js');

const CHROMES = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'];
const [id, secs, out] = process.argv.slice(2);
if (!id || secs == null || !out) { console.error('usage: node tools/preview_shot.js <id> <seconds> <out.png>'); process.exit(2); }
const ci = process.argv.indexOf('--chrome');
const chrome = [ci > 0 ? process.argv[ci + 1] : null].concat(CHROMES).filter((p) => p && fs.existsSync(p))[0];
const port = 8771 + Math.floor(Math.random() * 200);
const server = serve(port, () => {
    if (!chrome) {console.error('Chrome/Edge not found');server.close();process.exitCode=1;return;}
    const target=path.resolve(out);
    if(fs.existsSync(target)) fs.unlinkSync(target);
    const c=spawn(process.execPath,[path.join(__dirname,'ig_browser.js'),'preview',chrome,
        'http://127.0.0.1:'+port+'/?theme='+encodeURIComponent(id)+'&t='+encodeURIComponent(secs)+'&still','1920','720',target],{windowsHide:true});
    let err='';
    c.stderr.on('data',d=>{err+=d;});
    c.stdout.resume();
    const kill=setTimeout(()=>c.kill(),150000);
    c.on('error',e=>{clearTimeout(kill);server.close();console.error(e);process.exitCode=1;});
    c.on('close',(code,signal)=>{
        clearTimeout(kill);server.close();
        if(code!==0 || !fs.existsSync(target)){console.error('preview failed: '+(err||signal||code));process.exitCode=1;return;}
        console.log(out);
    });
});
