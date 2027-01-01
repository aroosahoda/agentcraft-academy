import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {fileURLToPath} from "node:url";
test("local server serves the application and rejects cross-origin or malformed publishing",async()=>{
 const port=44000+Math.floor(Math.random()*1000);
 const origin="http://127.0.0.1:"+port;
 const child=spawn(process.execPath,[fileURLToPath(new URL("../server.mjs",import.meta.url))],{env:{...process.env,PORT:String(port)},stdio:["ignore","pipe","pipe"]});
 try{
  await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error("Server startup timeout")),8000);child.stdout.once("data",()=>{clearTimeout(timeout);resolve()});child.once("error",err=>{clearTimeout(timeout);reject(err)});child.once("exit",code=>{clearTimeout(timeout);reject(Error("Server exited: "+code))})});
  const info=await fetch(origin+"/api/info");assert.deepEqual(await info.json(),{local:true});
  const page=await fetch(origin);assert.equal(page.status,200);assert.match(await page.text(),/AgentCraft Academy/);
  const module=await fetch(origin+"/engine.mjs");assert.equal(module.status,200);assert.match(module.headers.get("content-type"),/javascript/);
  for(const path of ["/workshop.css","/motion.mjs","/release.mjs"]){const asset=await fetch(origin+path);assert.equal(asset.status,200);assert.ok((await asset.text()).length>100)}
  const rejected=await fetch(origin+"/api/publish",{method:"POST",headers:{"Content-Type":"application/json","Origin":"https://malicious.example"},body:"{}"});assert.equal(rejected.status,403);
  const invalid=await fetch(origin+"/api/publish",{method:"POST",headers:{"Content-Type":"application/json","Origin":origin},body:JSON.stringify({name:"../bad",confirmed:true,public:false,files:{}})});assert.equal(invalid.status,400);
  const ollama=await fetch(origin+"/api/ollama",{method:"POST",headers:{"Content-Type":"application/json","Origin":origin},body:JSON.stringify({prompt:"hi",model:"invalid model"})});assert.equal(ollama.status,400);
 }finally{child.kill()}
});
