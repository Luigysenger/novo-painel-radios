// Node.js 20+. Configure AUDIENCIA_STREAMS as JSON mapping station IDs to stream URLs.
// Run on an authorized machine: node AUDIENCIA/coletor.mjs
import http from 'node:http';
const streams=JSON.parse(process.env.AUDIENCIA_STREAMS||'{}');
const origin=process.env.AUDIENCIA_ORIGIN||'https://luigysenger.github.io';
const cache=new Map();
async function get(url){try{const r=await fetch(url,{signal:AbortSignal.timeout(5000),redirect:'error'});if(!r.ok)return null;const reader=r.body.getReader();let size=0,parts=[];try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>1000000)return null;parts.push(Buffer.from(value))}return Buffer.concat(parts).toString()}finally{await reader.cancel().catch(()=>{})}}catch{return null}}
const count=v=>v!==null&&v!==undefined&&String(v).trim()!==''&&Number.isSafeInteger(Number(v))&&Number(v)>=0?Number(v):null;
async function sample(url){const u=new URL(url);if(!['http:','https:'].includes(u.protocol))return null;
const base=u.origin;let data;try{data=JSON.parse(await get(base+'/status-json.xsl'))}catch{}
const raw=data?.icestats?.source;const sources=Array.isArray(raw)?raw:raw?[raw]:[];
for(const s of sources){try{if(new URL(s.listenurl).pathname===u.pathname){const n=count(s.listeners);if(n!==null)return {n,source:'Icecast'}}}catch{}}
const sid=u.searchParams.get('sid')||u.pathname.match(/^\/stream\/(\d+)(?:\/|$)/)?.[1];
try{const s=JSON.parse(await get(base+'/stats?sid='+encodeURIComponent(sid||'1')+'&json=1'));if(s&&(sid||s.streampath===u.pathname)){const n=count(s.currentlisteners);if(n!==null)return {n,source:'Shoutcast'}}}catch{}
return null}
async function measure(id){const old=cache.get(id);if(old&&Date.now()-old.t<25000)return old;let result=null;try{result=await sample(streams[id])}catch{}const value={n:result?.n??null,source:result?.source??null,t:Date.now()};cache.set(id,value);return value}
http.createServer(async(req,res)=>{res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json');const u=new URL(req.url,'http://localhost');const id=u.searchParams.get('id');if(req.method!=='GET'||u.pathname!=='/audiencia'||!Object.hasOwn(streams,id)){res.writeHead(404);return res.end('{}')}res.end(JSON.stringify(await measure(id)))}).listen(Number(process.env.PORT||8788),process.env.AUDIENCIA_HOST||'127.0.0.1');
