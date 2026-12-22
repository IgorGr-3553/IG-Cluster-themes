// SPDX-License-Identifier: GPL-3.0-or-later
// Local Windows build. No network operations, no publication, no BMW SDK.
'use strict';
const fs=require('fs');const path=require('path');const cp=require('child_process');
const root=path.resolve(__dirname,'..');const cl=path.join(root,'native','vizualyse-cluster');
const ids=['g20i1','g20i1c','g20i2','g20i2c','lci1','lci1c','lci2','lci2c','perf1','perf1c','perf2','perf2c','tri1','tri1c','tri2','tri2c'];
const env=Object.assign({},process.env);const origin='https://github.com/IgorGr-3553/IG-Cluster-themes.git';
function run(cmd,args,cwd=root){console.log('\n> '+cmd+' '+args.join(' '));const r=cp.spawnSync(cmd,args,{cwd,env,stdio:'inherit'});if(r.status!==0)throw Error(cmd+' failed: '+(r.error?r.error.message:r.signal||r.status));}
function capture(cmd,args){const r=cp.spawnSync(cmd,args,{cwd:root,env,encoding:'utf8'});return r.status===0?r.stdout.trim():null;}
function node(args,cwd){run(process.execPath,args,cwd);}
function remove(p){fs.rmSync(p,{force:true,recursive:true});}
function cleanThemes(){for(const id of ids){for(const dir of ['themes/built','picker']){const d=path.join(cl,dir);fs.mkdirSync(d,{recursive:true});for(const name of fs.readdirSync(d))if(name.startsWith(id+'.'))remove(path.join(d,name));}const d=path.join(cl,'themes',id);for(const n of fs.readdirSync(d))if(/^(?:logic\.js|theme\.src\.json|art\.html|sprite\..*\.png)$/.test(n))remove(path.join(d,n));}}
try{
 if(Number(process.versions.node.split('.')[0])<22)throw Error('Use Node.js 22 LTS (or later).');
 if(capture('git',['--version'])===null)throw Error('Git for Windows not found in PATH.');
 if(capture('tar',['--version'])===null)throw Error('tar.exe not found in PATH.');
 const prepared=process.argv.includes('--prepared');
 if(prepared){
  console.log('Checking bundled G05 graphics. No browser required.');
  node(['tools/ig_build_gate.js']);
 } else {
 const chrome=[env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe',env.LOCALAPPDATA&&path.join(env.LOCALAPPDATA,'Google/Chrome/Application/chrome.exe'),'/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>p&&fs.existsSync(p));
 if(!chrome)throw Error('Chrome/Edge not found. Set CHROME to full exe path.');env.CHROME=chrome;console.log('Chrome: '+chrome);
 }
 if(fs.existsSync(path.join(root,'.git'))){
 if(capture('git',['ls-files','-u']))throw Error('Unresolved Git conflicts: finish or abort the old merge before building.');
 const branch=capture('git',['branch','--show-current']);if(branch!=='main')throw Error('Build in the main branch of the dedicated IG repository.');const remote=capture('git',['remote','get-url','origin']);if(remote&&remote!==origin&&remote!==origin.replace(/\.git$/,'')&&remote!=='git@github.com:IgorGr-3553/IG-Cluster-themes.git')throw Error('Unexpected origin: '+remote);
 run('git',['config','core.autocrlf','false']);
 }
 else {run('git',['init','-b','main']);run('git',['config','core.autocrlf','false']);}
 // The versioned staging tree is source; remove only the superseded IG version.
 if(!fs.existsSync(path.join(root,'apps/vizualyse_cluster/vizualyse_cluster@0.3.9/package.json')))throw Error('Missing 0.3.9 app tree: extract the complete ZIP first.');
 remove(path.join(root,'apps/vizualyse_cluster/vizualyse_cluster@0.3.2'));
 remove(path.join(root,'apps/vizualyse_cluster/vizualyse_cluster@0.3.3'));
 remove(path.join(root,'apps/vizualyse_cluster/vizualyse_cluster@0.3.4'));
 remove(path.join(root,'apps/vizualyse_cluster/vizualyse_cluster@0.3.5'));
 remove(path.join(root,'apps/vizualyse_cluster/vizualyse_cluster@0.3.6'));
 remove(path.join(root,'apps/vizualyse_cluster/vizualyse_cluster@0.3.7'));
 remove(path.join(root,'apps/vizualyse_cluster/vizualyse_cluster@0.3.8'));
 // Do not accidentally publish a previous package after a failed build.
 remove(path.join(root,'release','out'));
 node(['platform/platform.js','sync']);
 if(!prepared){
 remove(path.join(cl,'metric-build.json'));cleanThemes();
 ids.forEach(id=>node(['tools/design_build.js','themes/'+id],cl));
 node(['tools/picker_build.js'],cl);node(['tools/theme_build.js','--list','--prune'],cl);
 node(['tools/ig_gallery.js']);
 }
 node(['native/vizualyse-cluster/test/shader_lint.js']);node(['apps/vizualyse_cluster/tools/test_page.js']);
 for(const t of ['themes_test','metric_test','factory_strip_test','diesel_test','scale260_test','diesel_boost_test','g05_test','switch_test','tool_test','picker_test'])node(['native/vizualyse-cluster/test/'+t+'.js']);
 if(!prepared) node(['tools/ig_build_gate.js','--record']);
 node(['tools/ig_build_gate.js']);
 if(!capture('git',['config','user.name']))run('git',['config','user.name','IG Cluster local build']);
 if(!capture('git',['config','user.email']))run('git',['config','user.email','ig-cluster-build@users.noreply.github.com']);
 // Keep local logs, input photos and unrelated files out of the public tree.
 const entries=['.gitattributes','.github/workflows/ig-cluster-release.yml','.gitignore','BUILD_WINDOWS.cmd','READY_WINDOWS.cmd','PACK_WINDOWS.cmd','G05_WINDOWS.json','LICENSE','LICENSES','previews','PREVIEWS.html','README.md','UPDATE_0.4.9_RU.txt','UPSTREAM_README.md','apps/vizualyse_cluster','native/vizualyse-cluster','platform','release','tools'];
 run('git',['add','-A','--'].concat(entries));
 if(capture('git',['diff','--cached','--name-only']))run('git',['commit','-m','Build IG G05 0.4.9 at native scale with revised camera and assistant windows']);
 if(!capture('git',['remote','get-url','origin']))run('git',['remote','add','origin',origin]);
 node(['release/release.js','build','vizualyse-cluster','vizualyse_cluster']);
 console.log('\nBUILD PASSED (off-car checks, host Node only).');console.log('Open PREVIEWS.html to review the 16 designs.');console.log('Local packages: release/out/ (not a published Store catalog).');console.log('No upload performed. After visual review: git push -u origin main, then manually run IG Cluster - validate and publish on GitHub.');
}catch(e){console.error('\nBUILD STOPPED: '+e.message);process.exitCode=1;}
