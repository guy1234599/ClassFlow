// Pin the browser runtime; npm verifies registry integrity. No third-party scripts at runtime.
import { mkdtempSync, mkdirSync, cpSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
const dir=mkdtempSync(join(tmpdir(),'classflow-ort-'));
try{
  const args=['pack','onnxruntime-web@1.22.0','--ignore-scripts','--pack-destination',dir,'--silent'];
  if(process.platform==='win32') execFileSync('cmd.exe',['/d','/s','/c','npm.cmd',...args],{stdio:'inherit'});
  else execFileSync('npm',args,{stdio:'inherit'});
  execFileSync('tar',['-xf',join(dir,'onnxruntime-web-1.22.0.tgz'),'-C',dir]);
  const dst='public/ort';mkdirSync(dst,{recursive:true});
  const dist=join(dir,'package','dist');
  for(const name of readdirSync(dist).filter(n=>n==='ort.wasm.min.mjs'||/^ort-wasm-simd-threaded\.(wasm|mjs)$/.test(n)))cpSync(join(dist,name),join(dst,name));
  for(const name of ['LICENSE'])cpSync(join(dir,'package',name),join(dst,name));
  for(const name of ['ort.wasm.min.mjs','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm'])
    if(!readdirSync(dst).includes(name))throw Error('Missing ORT artifact: '+name);
}finally{rmSync(dir,{recursive:true,force:true});}
