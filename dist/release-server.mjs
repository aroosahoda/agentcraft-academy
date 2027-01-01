// Standalone Architect release. No dependencies, arbitrary code execution, or credential storage.
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {timingSafeEqual,randomUUID} from "node:crypto";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
import {createConfig,ollamaGenerate} from "./engine.mjs";
import {runRelease,parseRunRequest,exampleRequest,API_VERSION,RUN_PATH} from "./release.mjs";

const assets = {"/":["release-ui.html","text/html; charset=utf-8"],"/release-ui.css":["release-ui.css","text/css; charset=utf-8"],"/release-ui.mjs":["release-ui.mjs","text/javascript; charset=utf-8"]};
const MAX_BYTES=100_000;
const baseHeaders={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"};
const response=(res,status,data)=>{res.writeHead(status,{...baseHeaders,"Content-Type":"application/json; charset=utf-8"});res.end(JSON.stringify(data))};
const sameToken=(a,b)=>{const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)};
async function body(req){
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers["content-type"]||""))throw Object.assign(Error("Content-Type must be application/json."),{status:415});
  if(Number(req.headers["content-length"])>MAX_BYTES)throw Object.assign(Error("Request exceeds 100 KB."),{status:413});
  const chunks=[];let bytes=0;
  for await(const chunk of req){bytes+=chunk.length;if(bytes>MAX_BYTES)throw Object.assign(Error("Request exceeds 100 KB."),{status:413});chunks.push(chunk)}
  try{return JSON.parse(Buffer.concat(chunks).toString("utf8"))}catch{throw Error("Malformed JSON request.")}
}

export function createAgentService({config,settings,host="127.0.0.1",token="",allowOllama=false,infer=ollamaGenerate}){
  const local=host==="127.0.0.1"||host==="localhost"||host==="::1";
  if(!local&&token.length<16)throw Error("Set APP_TOKEN to at least 16 characters before binding to a non-loopback interface.");
  if(!local&&allowOllama)throw Error("Ollama is available only for loopback service mode.");
  let active=0;
  const server=createServer(async(req,res)=>{
    let counted=false;
    try{
      const port=server.address()?.port;
      if(local&&!new Set(["127.0.0.1:"+port,"localhost:"+port,"[::1]:"+port]).has(req.headers.host))return response(res,403,{error:"Invalid local host."});
      const path=new URL(req.url,"http://localhost").pathname;
      if(req.method==="GET"&&path==="/healthz")return response(res,200,{status:"ok",apiVersion:API_VERSION});
      if(req.method==="GET"&&assets[path]){
        const [name,type]=assets[path],data=await readFile(new URL("./"+name,import.meta.url));res.writeHead(200,{...baseHeaders,"Content-Type":type});return res.end(data);
      }
      if(req.method==="GET"&&path==="/api/meta")return response(res,200,{name:config.name,goal:settings.goal,tool:settings.tool,budget:settings.budget,apiVersion:API_VERSION,authRequired:!!token,localExample:local,ollama:allowOllama});
      if((req.method==="GET"&&(path==="/api/sample"||path==="/api/contract"))||(req.method==="POST"&&path===RUN_PATH)){
        if(token&&!sameToken(req.headers.authorization||"","Bearer "+token))return response(res,401,{error:"A valid bearer token is required."});
        if(req.headers.origin){
          let origin;try{origin=new URL(req.headers.origin)}catch{return response(res,403,{error:"Origin not allowed."})}
          if(!["http:","https:"].includes(origin.protocol)||origin.host!==req.headers.host)return response(res,403,{error:"Origin not allowed."});
        }
        if(path==="/api/contract")return response(res,200,{method:"POST",path:RUN_PATH,request:{records:[{id:"source-1",text:"Your evidence"}],query:"search term or *",mode:"offline"},statuses:["complete","needs-evidence","needs-review"]});
        if(path==="/api/sample")return local?response(res,200,exampleRequest(settings)):response(res,404,{error:"Workshop samples are not served in hosted mode."});
        if(active>=2)return response(res,429,{error:"Agent is busy. Retry shortly."});
        counted=true;active++;
        const input=parseRunRequest(await body(req));
        if(input.mode==="ollama"&&!allowOllama)return response(res,400,{error:"Ollama explanations are disabled."});
        const started=performance.now();
        const result=await runRelease(config,settings,input,{infer:allowOllama?(prompt,model,options)=>infer(prompt,model,{...options,timeout:45000}):undefined});
        return response(res,200,{...result,requestId:randomUUID(),metrics:{...result.metrics,elapsedMs:Math.round(performance.now()-started)}});
      }
      return response(res,404,{error:"Route not found."});
    }catch(error){
      if(!res.headersSent)return response(res,error.status||400,{error:String(error.message||"Invalid request").slice(0,240)});
      res.end();
    }finally{if(counted)active--}
  });
  server.requestTimeout=15000;server.headersTimeout=10000;server.keepAliveTimeout=5000;
  return server;
}

if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1])){
  const cfg=createConfig(JSON.parse(await readFile(new URL("./agent.json",import.meta.url),"utf8")));
  const {settings}=JSON.parse(await readFile(new URL("./advanced.json",import.meta.url),"utf8"));
  const host=process.env.HOST||"127.0.0.1",port=Number(process.env.PORT||8787);
  if(!Number.isInteger(port)||port<1||port>65535)throw Error("PORT must be 1–65535.");
  const app=createAgentService({config:cfg,settings,host,token:process.env.APP_TOKEN||"",allowOllama:process.env.ALLOW_OLLAMA==="1"});
  app.listen(port,host,()=>console.log("Agent application listening on http://"+host+":"+port));
}
