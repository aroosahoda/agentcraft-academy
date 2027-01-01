import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createAgentService} from "./release-server.mjs";
import {exampleRequest,releaseChecks} from "./release.mjs";
const config=JSON.parse(await readFile(new URL("./agent.json",import.meta.url),"utf8"));
const {settings}=JSON.parse(await readFile(new URL("./advanced.json",import.meta.url),"utf8"));

test("Architect artifact passes release gate",()=>assert.ok(releaseChecks(config,settings).pass));
test("independent HTTP application runs complete, absent-evidence and invalid requests",async()=>{
 const token="local-test-token-example";
 const server=createAgentService({config,settings,token});
 await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});
 const origin="http://127.0.0.1:"+server.address().port;
 const post=(body,headers={})=>fetch(origin+"/api/run",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token,...headers},body:JSON.stringify(body)});
 try{
  assert.equal((await fetch(origin+"/healthz")).status,200);
  const page=await fetch(origin);assert.equal(page.status,200);assert.match(await page.text(),/Agent workspace/);
  assert.equal((await fetch(origin+"/api/sample")).status,401);
  const sample=await fetch(origin+"/api/sample",{headers:{Authorization:"Bearer "+token}});assert.deepEqual(await sample.json(),exampleRequest(settings));
  const valid=exampleRequest(settings);
  const result=await post(valid);assert.equal(result.status,200);const good=await result.json();assert.equal(good.status,"complete");assert.ok(good.requestId);assert.ok(good.metrics.toolCalls<=good.metrics.toolBudget);
  let missing="zzmissing928471";while(valid.records.some(r=>r.text.toLowerCase().includes(missing)))missing+="x";
  const absent=await post({...valid,query:missing});assert.equal((await absent.json()).status,"needs-evidence");
  assert.equal((await post({...valid,tool:"shell"})).status,400);
  assert.equal((await post({...valid,mode:"ollama"})).status,400);
  assert.equal((await post(valid,{Origin:"https://other.example"})).status,403);
  assert.equal((await post(valid,{Authorization:"Bearer wrong"})).status,401);
 }finally{await new Promise(resolve=>server.close(resolve))}
});
test("public bind cannot be enabled without a token",()=>assert.throws(()=>createAgentService({config,settings,host:"0.0.0.0"}),/APP_TOKEN/));
