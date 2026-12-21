// SPDX-License-Identifier: GPL-3.0-or-later
// Host-side build helper only. Never shipped to the head unit.
'use strict';
const fs = require('fs');
const path = require('path');
const {pathToFileURL} = require('url');
const {chromium} = require(process.env.IG_PLAYWRIGHT_PATH || 'playwright-core');
const [mode, chrome, input, sw, sh, output] = process.argv.slice(2);
const width = Number(sw), height = Number(sh);
async function main() {
    if (!['measure','shot','preview'].includes(mode) || !fs.existsSync(chrome) || !input || !(width>0 && height>0) || (mode !== 'measure' && !output)) throw new Error('Bad browser helper arguments');
    const args = ['--allow-file-access-from-files', '--hide-scrollbars','--force-color-profile=srgb'];
    if (mode === 'preview') args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader');
    else args.push('--disable-gpu');
    const browser = await chromium.launch({executablePath:chrome, headless:true, args, timeout:30000});
    const issues = [], fatal = [];
    try {
        const page = await browser.newPage({viewport:{width,height}, deviceScaleFactor:1});
        page.on('pageerror', e => { const m=String(e.stack || e); issues.push(m); fatal.push(m); });
        page.on('console', m => { if (m.type()==='error') issues.push(m.text()); });
        page.on('requestfailed', r => issues.push(r.url() + ': ' + (r.failure() || {}).errorText));
        const session = await page.context().newCDPSession(page);
        await session.send('Emulation.setDefaultBackgroundColorOverride',{color:{r:0,g:0,b:0,a:1}});
        await page.goto(mode==='preview' ? input : pathToFileURL(path.resolve(input)).href, {waitUntil:'load', timeout:45000});
        if (mode==='measure') {
            await page.waitForFunction(() => !!document.getElementById('__design_out') && !!document.getElementById('__design_out').textContent, null, {timeout:30000});
            if (fatal.length) throw new Error('JavaScript error in design:\n' + fatal.join('\n'));
            const result = await page.locator('#__design_out').textContent();
            if (!result || !/^[A-Za-z0-9+/=]+$/.test(result)) throw new Error('Invalid measurement payload');
            process.stdout.write(result);
        } else {
            if (mode==='preview') {
                await page.waitForFunction(() => document.title==='ready' || document.title.startsWith('error:'),null,{timeout:45000});
                const title=await page.title(); if(title!=='ready') throw new Error(title);
            }
            // Wait for font metrics and the following paint; do not rely on virtual time.
            await page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
            const failedFonts=await page.evaluate(() => Array.from(document.fonts).filter(f=>f.status==='error').map(f=>f.family));
            if (fatal.length || failedFonts.length) throw new Error('Page errors: '+fatal.join('\n')+'; failed fonts: '+failedFonts.join(', '));
            await page.screenshot({path:path.resolve(output),type:'png',timeout:45000});
        }
    } catch(e) {throw new Error((e.stack||e)+'\nBrowser diagnostics:\n'+(issues.join('\n')||'(no page errors reported)'));}
    finally {await browser.close();}
}
main().catch(e=>{console.error(e.stack||e);process.exitCode=1;});
