import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,writeFile,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {createConfig,PRESETS} from "../dist/engine.mjs";
import {ADVANCED_STAGES,defaultAdvanced,cleanAdvanced,foundationComplete,advancedTier,domainMission,parseRecords,retrieve,runAdvanced,checkpoint,evaluateAdvanced,safetyChecks,draftCases} from "../dist/advanced.mjs";
import {makeAdvancedFiles,zipFiles} from "../dist/exporter.mjs";
const exec=promisify(execFile);
const config=createConfig({name:"Parcel monitor",goal:"Reconstruct package events across systems",tools:["timeline","text_analyzer"],inputExample:"2026-01-01T10:03:00Z package scanned offset=+120s\n2026-01-01T10:02:00Z package loaded\n2026-01-01T10:04:00Z package dispatched",outputGoal:"Source-linked event report",engine:"offline",evalExpected:"corrected 120s"});
function settings(){
 const s=defaultAdvanced(config); s.cases=JSON.stringify([{name:"All sources",query:"*",expectedIds:["source-1","source-2","source-3"],expectedText:"10:01:00.000Z"},{name:"Missing source",query:"zzmissing928471",expectedIds:[]}]);s.notes="Add host-specific clock correction using known measurements.";s.reviewed=true;return s;
}
test("advanced tier respects foundation and sequential progress",()=>{
 const done=[0,1,2,3,4,5,6,7],c={config,done,advanced:cleanAdvanced({done:[0,1,3,4,7]},config)};
 assert.deepEqual(c.advanced.done,[0,1]);assert.ok(foundationComplete(c));assert.equal(advancedTier(c),"Apprentice");
 c.advanced.done=[0,1,2,3];assert.equal(advancedTier(c),"Engineer");c.advanced.done=done;assert.equal(advancedTier(c),"Architect");
 assert.equal(advancedTier({...c,done:[0,1,2]}),"Apprentice in training");assert.equal(ADVANCED_STAGES.length,8);
});
test("domain plans adapt to the agent tools without personal defaults",()=>{
 for(const preset of PRESETS){const s=defaultAdvanced(preset);assert.ok(preset.tools.includes(s.tool));assert.ok(domainMission(s.tool,1));assert.ok(parseRecords(s.records).length)}
 assert.equal(defaultAdvanced(config).tool,"timeline");assert.equal(defaultAdvanced(config).query,"*");
});
test("structured input rejects malformed, oversized or duplicate records",()=>{
 assert.throws(()=>parseRecords("not json"));assert.throws(()=>parseRecords([{id:"a",text:"one"},{id:"a",text:"two"}]),/Duplicate/);
 assert.throws(()=>parseRecords([{id:"a",text:"x".repeat(2001)}]),/max/);
 assert.throws(()=>parseRecords([{id:"../secret",text:"x"}]),/valid id/);
 assert.throws(()=>parseRecords(Array.from({length:11},(_,i)=>({id:"r"+i,text:"x".repeat(2000)}))),/20,000/);
 assert.deepEqual(parseRecords([{id:"source-1",text:"data",extra:"ignored"}]),[{id:"source-1",text:"data"}]);
});
test("timeline retains precise IDs, corrects explicit offsets and labels unknown offsets",()=>{
 const s=settings(),r=runAdvanced(config,s);assert.equal(r.status,"complete");
 assert.match(r.output,/\[source-1:1\] 2026-01-01T10:01:00.000Z \(corrected 120s\)/);
 assert.match(r.output,/\[source-2:1\].*offset unknown/);assert.ok(r.output.indexOf("[source-1:1]")<r.output.indexOf("[source-2:1]"));
 assert.deepEqual(r.sourceIds,["source-1","source-2","source-3"]);assert.equal(r.observations.length,2);
});
test("retrieval selects precise records; controller abstains on no match",()=>{
 const s=settings(),records=parseRecords(s.records);assert.deepEqual(retrieve(records,"loaded").map(x=>x.id),["source-2"]);
 const missing=runAdvanced(config,s,records,"zzmissing928471");assert.equal(missing.status,"needs-evidence");assert.deepEqual(missing.observations,[]);
 const bounded=runAdvanced(config,{...s,budget:1});assert.equal(bounded.observations.length,1);assert.throws(()=>runAdvanced(config,{...s,tool:"shell"}),/allowlisted/);
});
test("calculator handles distinct records, failed tool stops bounded workflow",()=>{
 const c=createConfig(PRESETS.find(p=>p.key==="calculator")),s=defaultAdvanced(c);
 const r=runAdvanced(c,{...s,query:"*"},[{id:"math-a",text:"2+3"},{id:"math-b",text:"8*4"}]);
 assert.equal(r.status,"complete");assert.match(r.output,/\[math-a\].*= 5/);assert.match(r.output,/\[math-b\].*= 32/);
 const failed=runAdvanced(c,s,[{id:"bad",text:"1/0"}],"*");assert.equal(failed.status,"needs-review");
});
test("eight advanced checkpoints execute; benchmarks require real output assertions",()=>{
 const s=settings();for(let i=0;i<8;i++){const result=checkpoint(config,s,i);assert.notEqual(result.pass,false);assert.ok(result.text)}
 const bad={...s,cases:JSON.stringify([{name:"bad",query:"*",expectedIds:["source-1","source-2","source-3"],expectedText:"made up result"},{name:"missing",query:"zzmissing928471",expectedIds:[]}])};
 assert.equal(evaluateAdvanced(config,bad).pass,false);assert.throws(()=>checkpoint(config,bad,7),/must pass/);
 assert.throws(()=>evaluateAdvanced(config,{...s,cases:draftCases(s)}),/expectedText/);
 assert.ok(safetyChecks(config,s).pass);
});
test("advanced export executes independently with tests and summary persistence",async()=>{
 const original=globalThis.fetch;globalThis.fetch=async url=>({ok:true,text:()=>readFile(url,"utf8")});let files;
 try{files=await makeAdvancedFiles(config,{settings:settings(),done:[0,1,2,3,4,5,6,7],runs:[{at:"private-run",sourceIds:["source-2"],trace:["private-history"]}]})}finally{globalThis.fetch=original}
 assert.equal(Object.keys(files).length,22);assert.ok(files["ROADMAP.md"].includes("cross-source correlation"));assert.ok(!files["advanced.json"].includes("private-history"));
 const dir=await mkdtemp(join(tmpdir(),"agentcraft-advanced-test-"));
 try{for(const [name,content] of Object.entries(files))await writeFile(join(dir,name),content);
  const result=await exec(process.execPath,["advanced-cli.mjs","--save-summary","summary.json"],{cwd:dir});assert.equal(JSON.parse(result.stdout).status,"complete");assert.equal(JSON.parse(await readFile(join(dir,"summary.json"),"utf8")).status,"complete");
  assert.ok(!JSON.parse(await readFile(join(dir,"summary.json"),"utf8")).output);
  const env={...process.env};delete env.NODE_TEST_CONTEXT;
  const tested=await exec(process.execPath,["--test","--test-reporter=tap"],{cwd:dir,env});assert.match(tested.stdout,/# pass 8/);assert.ok((await zipFiles(files).arrayBuffer()).byteLength>20000);
 }finally{await rm(dir,{recursive:true,force:true})}
});
