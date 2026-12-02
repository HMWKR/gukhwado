import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { dirname, resolve, relative, extname, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pipeline } from 'node:stream';
import { spawn } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), 'public');
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
const port=Number(process.env.GUKHWA_PORT || 4173);
const server=http.createServer(async (req,res)=>{
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'}).end();return;}
  try{
    const url=new URL(req.url,'http://127.0.0.1');
    const path=decodeURIComponent(url.pathname);
    const file=resolve(root,'.'+(path==='/'?'/index.html':path));
    const rel=relative(root,file);
    if(!rel||rel.startsWith('..')||isAbsolute(rel)){res.writeHead(404).end();return;}
    const info=await stat(file);
    if(!info.isFile()){res.writeHead(404).end();return;}
    const headers={'Content-Type':types[extname(file)]||'application/octet-stream','Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'};
    let status=200,start=0,end=info.size-1;
    if(req.headers.range){
      const match=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
      if(!match||(!match[1]&&!match[2])){res.writeHead(416,{'Content-Range':'bytes */'+info.size}).end();return;}
      if(match[1]){start=Number(match[1]);if(match[2])end=Math.min(end,Number(match[2]));}
      else start=Math.max(0,info.size-Number(match[2]));
      if(start>end||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)){res.writeHead(416,{'Content-Range':'bytes */'+info.size}).end();return;}
      status=206;headers['Content-Range']='bytes '+start+'-'+end+'/'+info.size;
    }
    headers['Content-Length']=Math.max(0,end-start+1);
    res.writeHead(status,headers);
    if(req.method==='HEAD'||!info.size)res.end();
    else pipeline(createReadStream(file,{start,end}),res,()=>{});
  } catch(e) {
    if(!res.headersSent)res.writeHead(e.code==='ENOENT'||e.code==='ENOTDIR'?404:400);
    res.end();
  }
});
const openOnStart=process.argv.includes('--open');
function announce(activePort){
  const url='http://127.0.0.1:'+activePort+'/';
  console.log('국화도 홈페이지 '+url);
  if(openOnStart && process.platform==='win32'){
    const browser=spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{stdio:'ignore',windowsHide:true});
    browser.on('error',()=>console.log('위 주소를 브라우저에서 열어 주세요.'));
    browser.unref();
  }
}
server.on('error',async err=>{
  if(openOnStart && err.code==='EADDRINUSE'){
    try{
      const response=await fetch('http://127.0.0.1:'+port+'/index.html',{signal:AbortSignal.timeout(1800)});
      if(response.ok && (await response.text()).includes('<title>국화도, 물이 내어준 길')){
        announce(port);return;
      }
    }catch{}
    server.listen(0,'127.0.0.1');return;
  }
  console.error(err.message);process.exitCode=1;
});
server.on('listening',()=>announce(server.address().port));
server.listen(port,'127.0.0.1');
