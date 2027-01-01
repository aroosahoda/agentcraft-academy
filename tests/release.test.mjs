import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createConfig,PRESETS} from "../dist/engine.mjs";
import {defaultAdvanced,runAdvanced} from "../dist/advanced.mjs";
import {exampleRequest,parseRunRequest,runRelease,releaseChecks} from "../dist/release.mjs";
import {makeAdvancedFiles} from "../dist/exporter.mjs";
const config=createConfig(PRESETS.find(p=>p.key==="calculator"));
const settings=defaultAdvanced(config);
settings.records=JSON.stringify([{id:"math-a",text:"2+3"},{id:"math-b",text:"8*4"}]);
settings.query="*";
settings.cases=JSON.stringify([{name:"Arithmetic",query:"*",expectedIds:["math-a","math-b"],expectedText:"= 32"},{name:"Missing",query:"zzabsent",expectedIds:[]}]);
settings.notes="Add independent regression tests for decimal arithmetic.";
settings.reviewed=true;
test("Architect acceptance and strict API contract",()=>{
 assert.ok(releaseChecks(config,settings).pass);
 assert.equal(releaseChecks(config,{...settings,reviewed:false}).pass,false);
 for(const delta of [{tool:"shell"},{budget:99},{mode:"remote"},{query:""},{records:[{id:"a",text:"x"},{id:"a",text:"y"}]}])assert.throws(()=>parseRunRequest({...exampleRequest(settings),...delta}));
});
test("optional model explanation cannot change deterministic results",async()=>{
 const sample=exampleRequest(settings),offline=await runRelease(config,settings,sample);
 const valid=await runRelease(config,settings,{...sample,mode:"ollama"},{infer:async()=>JSON.stringify({summary:"The arithmetic results use both records.",sourceIds:["math-a","math-b"]})});
 assert.equal(valid.explanation.status,"generated");assert.equal(valid.output,offline.output);assert.deepEqual(valid.observations,offline.observations);
 const invalid=await runRelease(config,settings,{...sample,mode:"ollama"},{infer:async()=>JSON.stringify({summary:"Invented evidence",sourceIds:["not-real"]})});
 assert.equal(invalid.explanation.status,"unavailable");assert.equal(invalid.output,offline.output);
 const missing=await runRelease(config,settings,{...sample,query:"zzabsent",mode:"ollama"},{infer:async()=>assert.fail("Model must not run without evidence")});
 assert.equal(missing.status,"needs-evidence");assert.equal(missing.explanation.status,"skipped");
});
test("knowledge preset defaults use actual evidence instead of question",()=>{
 const preset=PRESETS.find(p=>p.tools.includes("knowledge_search")),cfg=createConfig(preset),s=defaultAdvanced(cfg);
 const result=runAdvanced(cfg,s);assert.equal(result.status,"complete");assert.ok(result.sourceIds.length);
});
test("Engineer export remains CLI only; Architect export rejects unreviewed data",async()=>{
 const original=globalThis.fetch;globalThis.fetch=async url=>({ok:true,text:()=>readFile(url,"utf8")});
 try{
  const files=await makeAdvancedFiles(config,{settings,done:[0,1,2,3]});assert.equal(Object.keys(files).length,13);assert.ok(!files["release-server.mjs"]);
  await assert.rejects(()=>makeAdvancedFiles(config,{settings:{...settings,reviewed:false},done:[0,1,2,3,4,5,6,7]}));
 }finally{globalThis.fetch=original}
});
