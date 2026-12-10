// Cloudflare Worker: configure STREAMS_JSON with a map of station IDs to approved stream URLs.
export default {async fetch(request,env){
const origin=request.headers.get('Origin');const headers={'Content-Type':'application/json','Cache-Control':'no-store','Access-Control-Allow-Origin':env.PANEL_ORIGIN||'https://luigysenger.github.io','Vary':'Origin'};
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
if(request.method!=='GET')return reply({error:'method'},405);
const id=new URL(request.url).searchParams.get('station');
let streams;try{streams=JSON.parse(env.STREAMS_JSON||'{}')}catch{return reply({error:'configuration'},503)}
if(!id||!Object.hasOwn(streams,id))return reply({error:'unknown station'},404);
const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),12000);let reader;
try{
const url=new URL(streams[id]);if(!['http:','https:'].includes(url.protocol))return reply({error:'invalid stream'},400);
const res=await fetch(url,{headers:{'Icy-MetaData':'1'},signal:controller.signal,redirect:'follow'});
const interval=Number(res.headers.get('icy-metaint'));if(!res.ok||!res.body||!Number.isInteger(interval)||interval<1||interval>1000000)return reply({track:null,reason:'no ICY metadata'});
reader=res.body.getReader();let skip=interval,remaining=-1,meta=[],blocks=0,total=0;
while(blocks<4&&total<4000000){const {done,value}=await reader.read();if(done)break;total+=value.length;for(const byte of value){if(skip>0){skip--;continue}if(remaining<0){remaining=byte*16;meta=[];if(!remaining){skip=interval;remaining=-1;blocks++}continue}meta.push(byte);if(--remaining===0){const text=new TextDecoder().decode(Uint8Array.from(meta));const title=text.match(/StreamTitle='(.*?)';/i)?.[1]?.trim();if(title)return reply({track:title});blocks++;skip=interval;remaining=-1}}}
return reply({track:null,reason:'empty metadata'});
}catch{return reply({track:null,reason:'stream unavailable'},502)}finally{clearTimeout(timeout);controller.abort();if(reader)reader.cancel().catch(()=>{})}
}};