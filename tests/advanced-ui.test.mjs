// Source-level render and state migration tests. No browser/network requirement.
import {test} from "node:test";
import assert from "node:assert/strict";
import {createConfig} from "../dist/engine.mjs";
import {cleanAdvanced,defaultAdvanced} from "../dist/advanced.mjs";
const config=createConfig({name:"Generic test agent",goal:"Analyze package event timestamps",inputExample:"2026-01-01T00:00:00Z package scanned",tools:["timeline","text_analyzer"]});
const done=[0,1,2,3,4,5,6,7];
async function renderState(state){
 const nodes=new Map(),listeners={};let saved=JSON.stringify(state);
 const node=()=>({innerHTML:"",textContent:"",className:"",classList:{toggle(){},remove(){}},open:false});
 globalThis.document={querySelector(s){if(!nodes.has(s))nodes.set(s,node());return nodes.get(s)},querySelectorAll:()=>[],addEventListener(name,fn){listeners[name]=fn}};
 globalThis.document.querySelector("#modal").addEventListener=()=>{};
 globalThis.localStorage={getItem:()=>saved,setItem:(_,v)=>{saved=v}};
 globalThis.window={scrollTo(){}};
 globalThis.location={hostname:"127.0.0.1"};
 const original=globalThis.fetch;
 globalThis.fetch=async()=>({ok:false});
 try{await import(new URL("../dist/app.mjs?case="+Math.random(),import.meta.url));await new Promise(r=>setImmediate(r));return {html:nodes.get("#app").innerHTML,rank:nodes.get("#rank").textContent,listeners,rendered:()=>nodes.get("#app").innerHTML,stored:()=>JSON.parse(saved)}}finally{globalThis.fetch=original}
}
test("new visitor sees generic templates and progression; legacy completed campaign keeps its foundation",async()=>{
 const initial=await renderState({campaigns:[],active:null,view:"home"});assert.match(initial.html,/Apprentice/);assert.match(initial.html,/Engineer/);assert.match(initial.html,/Architect/);assert.match(initial.html,/Study Planner/);assert.match(initial.html,/Import existing agent/);
 const c={id:"legacy",config,done,checks:{},memory:[]};const legacy=await renderState({campaigns:[c],active:c.id,view:"export"});
 assert.match(legacy.html,/Continue to Advanced Mode/);assert.match(legacy.html,/Download agent ZIP/);assert.equal(legacy.rank,"Apprentice");
});
test("advanced path renders unlocked and locked quests; Engineer renders advanced lab and ZIP",async()=>{
 const c={id:"advanced",config,done,checks:{},memory:[],advanced:cleanAdvanced({settings:defaultAdvanced(config),done:[0,1,2,3]},config)};
 const path=await renderState({campaigns:[c],active:c.id,view:"advanced",advancedStage:4});assert.match(path.html,/Benchmark arena/);assert.match(path.html,/Download advanced ZIP/);assert.match(path.html,/Advanced agent lab/);assert.match(path.html,/Temporal investigation/);assert.match(path.html,/Generate editable case draft/);assert.equal(path.rank,"Engineer");
 const launch=await renderState({campaigns:[c],active:c.id,view:"export"});assert.match(launch.html,/Include the advanced runtime/);assert.match(launch.html,/Download advanced ZIP/);
});
test("release studio gates Engineer and rehearses a verified Architect artifact",async()=>{
 const settings=defaultAdvanced(config);
 settings.cases=JSON.stringify([{name:"Timeline",query:"*",expectedIds:["source-1"],expectedText:"offset unknown"},{name:"No evidence",query:"zzmissing",expectedIds:[]}]);
 settings.notes="Implement an independent time-offset validation test.";
 settings.reviewed=true;
 const c={id:"architect",config,done,checks:{},memory:[],advanced:cleanAdvanced({settings,done:[0,1,2,3]},config)};
 let result=await renderState({campaigns:[c],active:c.id,view:"release"});
 assert.match(result.html,/Finish the Architect checkpoints/);assert.doesNotMatch(result.html,/id="release-form"/);
 c.advanced.done=done;
 result=await renderState({campaigns:[c],active:c.id,view:"release"});
 assert.match(result.html,/Acceptance passed/);assert.match(result.html,/Download Architect ZIP/);assert.match(result.html,/POST \/api\/run/);assert.match(result.html,/7\/7/);assert.match(result.html,/release-request/);
 const Original=globalThis.FormData;
 try{
  globalThis.FormData=class{get(key){assert.equal(key,"release-request");return JSON.stringify({records:JSON.parse(settings.records),query:"*",mode:"offline"})}};
  await result.listeners.submit({target:{id:"release-form",querySelector(){return null}},preventDefault(){}});
 }finally{globalThis.FormData=Original}
 assert.equal(result.stored().campaigns[0].advanced.done.length,8);assert.match(result.rendered(),/Execution trace/);assert.match(result.rendered(),/offset unknown/);
});
