// Advanced workshop and its portable runtime: no third-party dependencies or arbitrary code execution.
import {createConfig, TOOL_LIST, executeTool, suggestTools} from "./engine.mjs";
export const ADVANCED_STAGES=[
 {name:"Data forge",tier:"Engineer",icon:"▦",xp:180,lesson:"Define an explicit input contract. Stable source IDs allow evidence to survive parsing, sorting and retrieval.",deliverable:"Validated, uniquely identified input records.",resource:"JSON schema data validation tutorial"},
 {name:"Domain workshop",tier:"Engineer",icon:"⚒",xp:240,lesson:"Specialized tools should process real data deterministically. Keep the original input intact and inspect failures before adding an LLM.",deliverable:"A working domain tool applied to your structured records.",resource:"AI agents deterministic tools tool calling tutorial"},
 {name:"Evidence vault",tier:"Engineer",icon:"▤",xp:220,lesson:"Retrieval narrows the input to relevant sources. A source ID establishes provenance, not that every inference is true.",deliverable:"A query that retrieves identifiable source records.",resource:"information retrieval keyword search evidence provenance tutorial"},
 {name:"Adaptive workflow",tier:"Engineer",icon:"⛓",xp:300,lesson:"Separate plan, observe and decide. A bounded controller can change its next action when evidence is missing or a tool fails.",deliverable:"A bounded, inspectable workflow with an explicit abstention path.",resource:"agent state machine conditional routing ReAct tutorial"},
 {name:"Benchmark arena",tier:"Architect",icon:"◈",xp:280,lesson:"Use expected evidence identifiers and actual tool-output assertions, not merely a polished response. Include both positive and no-match cases.",deliverable:"A repeatable positive and negative test suite.",resource:"test driven development AI agent evaluation regression tests"},
 {name:"Run archive",tier:"Architect",icon:"◎",xp:220,lesson:"Persist a small run summary; replay the same input to detect regressions. Avoid storing raw sensitive evidence in traces.",deliverable:"A reproducible run and a serializable checkpoint.",resource:"agent observability state persistence tracing tutorial"},
 {name:"Safety gate",tier:"Architect",icon:"◇",xp:260,lesson:"Treat source content as untrusted data. Restrict tool selection, reject malformed records, limit size and stop on missing evidence.",deliverable:"Executable input, budget and allowlist checks.",resource:"AI agent input validation prompt injection defense tutorial"},
 {name:"Release workshop",tier:"Architect",icon:"✦",xp:350,lesson:"Package the runtime, versioned request/response contract, independent HTTP service, browser UI and tests together. Practice end-to-end acceptance checks before deployment.",deliverable:"Runnable agent application, release checks and deployment guide.",resource:"Node.js CLI testing GitHub project release tutorial"}
];
const DOMAIN={
 timeline:{name:"Temporal investigation",task:"Normalize timestamped events, preserve source IDs and compare corrected chronological order.",next:"Extend the timeline tool with host-specific offset intervals, uncertainty bounds and cross-source correlation. Never assume a missing offset is zero.",test:"Use timestamped lines with explicit offsets; assert corrected order or a corrected timestamp."},
 trace_analyzer:{name:"Trace diagnostics",task:"Analyze JSONL spans from multiple runs; identify failures, repeated tool calls and latency outliers.",next:"Add run IDs, parent span IDs, duration distributions and comparisons across recorded runs.",test:"Use valid JSON span records; assert a failure count or slow span count."},
 knowledge_search:{name:"Knowledge retrieval",task:"Retrieve relevant records using exact token matching and retain their source IDs.",next:"Add chunking, ranking metrics, document metadata and optionally embeddings; test factual citations.",test:"Use several source records; assert exactly which records match the query."},
 calculator:{name:"Numerical analysis",task:"Evaluate arithmetic on selected input records without executing arbitrary expressions.",next:"Define typed operations, units, rounding rules and representative numerical regression cases.",test:"Use a single arithmetic expression per record and assert the calculated value."},
 task_planner:{name:"Workflow planning",task:"Create a bounded action plan from a selected goal and constraints.",next:"Represent dependencies and task status as structured data; add approval gates before external actions.",test:"Use goals with explicit constraints and assert the planned steps."},
 rule_tool:{name:"Decision rules",task:"Apply explicit configurable rules and inspect matching and non-matching inputs.",next:"Add typed predicates, rule precedence, conflicting-rule detection and explanation for each decision.",test:"Supply matching and non-matching records; assert the expected rule output."},
 text_analyzer:{name:"Text analysis",task:"Inspect structured text records and report their observable content.",next:"Add domain-specific fields, entity extraction and typed output validation.",test:"Use known text and assert counts or grounded excerpts."}
};
const allowed=TOOL_LIST.map(t=>t.id);
const tokens=s=>[...new Set(String(s).toLowerCase().match(/[\p{L}\p{N}]+/gu)||[])].filter(x=>x.length>=2);
const bounded=(v,n=2000)=>typeof v==="string"?v.slice(0,n):"";
const asJSON=v=>JSON.stringify(v,null,2);
export const foundationComplete=c=>Array.from({length:8},(_,i)=>i).every(i=>c?.done?.includes(i));
export function defaultAdvanced(raw){
 const c=createConfig(raw), tool=c.tools.find(t=>!["text_analyzer","task_planner"].includes(t))||c.tools[0]||suggestTools(c.goal)[0];
 const sourceText=tool==="knowledge_search"&&c.knowledge.trim()?c.knowledge:c.inputExample;
 const lines=sourceText.trim().split(/\r?\n/).filter(Boolean).slice(0,20);
 const records=(lines.length?lines:["Example input"]).map((text,i)=>({id:"source-"+(i+1),text:text.slice(0,2000)}));
 // Each starter query selects an actual token in a supplied example; editable by the learner.
 const relevant=tool==="knowledge_search"?tokens(c.inputExample).filter(t=>!["what","are","the","find","show","about","please","for","and"].includes(t)&&retrieve(records,t).length):[];
 const query=["timeline","trace_analyzer"].includes(tool)?"*":relevant[0]||tokens(records[0].text).find(t=>/\p{L}/u.test(t)&&t.length>=3)||tokens(records[0].text)[0]||"*";
 const expected=retrieve(records,query).map(x=>x.id);
 let missing="zzmissing928471";while(retrieve(records,missing).length)missing+="x";
 return {goal:c.goal,tool,records:asJSON(records),query,budget:2,cases:asJSON([{name:"Relevant evidence",query,expectedIds:expected,expectedText:""},{name:"Missing evidence",query:missing,expectedIds:[],expectedText:""}]),notes:"",reviewed:false};
}
export function cleanAdvanced(raw,config){
 const base=defaultAdvanced(config),s=raw?.settings;
 const settings={...base};
 if(s&&typeof s==="object"){
  for(const [key,limit] of [["goal",3000],["records",45000],["query",300],["cases",16000],["notes",4000]])if(typeof s[key]==="string")settings[key]=s[key].slice(0,limit);
  if(allowed.includes(s.tool))settings.tool=s.tool;
  settings.budget=Math.max(1,Math.min(3,Math.trunc(Number(s.budget)||2)));settings.reviewed=s.reviewed===true;
 }
 // Only contiguous, previously completed stages count; invalid backups cannot inject arbitrary state.
 let done=[];for(let i=0;i<ADVANCED_STAGES.length;i++){if(!Array.isArray(raw?.done)||!raw.done.includes(i))break;done.push(i)}
 const runs=Array.isArray(raw?.runs)?raw.runs.filter(r=>r&&typeof r==="object"&&typeof r.at==="string"&&Array.isArray(r.trace)).slice(-5).map(r=>({at:bounded(r.at,40),status:bounded(r.status,50),sourceIds:Array.isArray(r.sourceIds)?r.sourceIds.filter(x=>typeof x==="string").slice(0,20).map(x=>x.slice(0,64)):[],trace:r.trace.filter(x=>typeof x==="string").slice(0,12).map(x=>x.slice(0,200))})):[];
 return {settings,done,runs};
}
export function parseRecords(input){
 if(typeof input==="string"&&input.length>100000)throw Error("Input JSON is too large.");
 let rows=typeof input==="string"?JSON.parse(input):input;
 if(!Array.isArray(rows)||rows.length<1||rows.length>20)throw Error("Provide a JSON array of 1–20 records.");
 const seen=new Set();
 const normalized=rows.map((r,i)=>{
  if(!r||typeof r!=="object"||Array.isArray(r)||typeof r.id!=="string"||!/^[A-Za-z0-9._-]{1,64}$/.test(r.id)||typeof r.text!=="string"||!r.text.trim()||r.text.length>2000)throw Error("Record "+(i+1)+" needs a valid id and nonempty text (max 2,000 characters).");
  if(seen.has(r.id))throw Error("Duplicate source id: "+r.id);
  seen.add(r.id);return {id:r.id,text:r.text};
 });
 if(normalized.reduce((n,r)=>n+r.text.length+1,0)>20000)throw Error("Combined source text must not exceed 20,000 characters.");
 return normalized;
}
export function retrieve(records,query){
 if(String(query).trim()==="*")return [...records];
 const q=tokens(query);if(!q.length)return [];
 return records.map(r=>({r,score:tokens(r.text).filter(t=>q.includes(t)).length})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).map(x=>x.r);
}
export function draftCases(settings){
 const records=parseRecords(settings.records),query=settings.query;
 let missing="zzmissing928471";while(retrieve(records,missing).length)missing+="x";
 return asJSON([{name:"Relevant evidence",query,expectedIds:retrieve(records,query).map(r=>r.id),expectedText:""},{name:"Missing evidence",query:missing,expectedIds:[],expectedText:""}]);
}
const PRACTICE={
 timeline:["Prepare separate security or system event records with explicit, timezone-aware timestamps. Include at least one recorded offset and one unknown offset.","Run the source-linked timeline. Compare original and corrected timestamps; note that missing offsets remain unknown.","Query a user, host or file token; use * to reconstruct all supplied sources.","Trace sorting and follow-up analysis. Design an extension for host-specific offset intervals and conflicting measurements.","Assert a corrected timestamp and exact source IDs; include an absent entity query.","Replay the timeline and inspect the recorded source IDs before adding another evidence file.","Try duplicate evidence IDs, malformed input, contradictory times and missing offsets; don't label anomalies as attacks.","Plan a cross-source correlation or event graph implementation with uncertainty."],
 trace_analyzer:["Use one JSON span per source record, with tool, status and duration fields.","Inspect failed spans and slow calls; preserve the original trace records.","Retrieve spans for a specific tool or use * for all spans.","Route through trace analysis, inspect observations, and design a follow-up comparison across runs.","Assert a known number of failures or slow spans and the expected source IDs.","Replay a trace and capture a run summary suitable for comparing versions.","Try malformed JSON, invalid source IDs and empty or missing matches.","Plan parent-span IDs, run-level metrics and baseline comparisons."],
 knowledge_search:["Create distinct document snippets with stable source IDs.","Query your notes; inspect the evidence IDs and matching content.","Add a relevant and irrelevant note; verify the exact retrieval result.","Run retrieval before analysis and confirm the controller abstains with no sources.","Assert expected source IDs and a known phrase from the matching document.","Replay a query to establish a retrieval baseline.","Check malformed records, duplicate IDs and unknown tool requests.","Plan chunking, semantic retrieval and citation validation."],
 calculator:["Use separate records containing known arithmetic expressions.","Run the calculator per record and verify results manually.","Retrieve selected inputs or use * to calculate all records.","Inspect tool error behavior using invalid arithmetic and correct it before finishing.","Assert a manually calculated number and exact source IDs.","Retry the same calculations and compare outputs.","Test divide-by-zero and malformed expressions separately from the standard safety check.","Plan typed units, precision, rounding and operation contracts."],
 task_planner:["Create distinct goal and constraint records.","Run the planning tool and review which constraints need structured fields.","Retrieve the relevant task and omit unrelated goals.","Run the workflow and verify missing context produces abstention.","Assert a required plan step and expected source IDs.","Replay a planning run and review its trace.","Test unrecognized actions and malformed or duplicate inputs.","Plan dependency graphs, task state and approval gates."],
 rule_tool:["Create matching and nonmatching input records; configure rules in the foundation Toolsmith quest.","Inspect which explicit rules match your supplied text.","Retrieve candidate records and compare relevant vs. irrelevant data.","Run rule evaluation with bounded follow-up and inspect the failure path.","Assert a rule result and expected source IDs.","Replay the same decisions and review recorded provenance.","Test untrusted text, malformed records and unallowlisted tool selection.","Plan typed rule predicates, precedence and conflict detection."],
 text_analyzer:["Create structured records for your real objective using synthetic text.","Run deterministic analysis and compare the output with the source text.","Retrieve meaningful keywords and inspect the matching IDs.","Run the bounded analysis and verify how it stops when sources are missing.","Assert a real word count or known excerpt.","Replay the run against the same data and inspect its trace.","Test input and reference integrity.","Plan a typed output schema and domain-specific extraction."],
};
export function domainFor(tool){return DOMAIN[tool]||DOMAIN.text_analyzer}
export function domainMission(tool,index){return (PRACTICE[tool]||PRACTICE.text_analyzer)[index]||""}
export function domainRun(config,tool,records,query=""){
 if(!allowed.includes(tool))throw Error("Requested tool is not allowlisted.");
 const c=createConfig(config),input=records.map(r=>r.text).join("\n");
 if(tool==="timeline"){
  const events=records.flatMap(r=>r.text.split(/\r?\n/).flatMap((line,i)=>{
   const stamp=line.match(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+\-]\d{2}:\d{2})/);
   if(!stamp)return [];const raw=Date.parse(stamp[0]),given=line.match(/offset\s*=\s*([+-]?\d+)\s*s/i),off=given?Number(given[1]):null,corrected=raw-(off??0)*1000;
   if(!Number.isFinite(raw)||!Number.isFinite(corrected)||Math.abs(corrected)>8640000000000000)return [];
   return [{source:r.id,line:i+1,raw,off,corrected,text:line}];
  })).sort((a,b)=>a.corrected-b.corrected);
  if(!events.length)return {tool,sourceIds:records.map(r=>r.id),result:"Timeline: no valid ISO timestamps with timezone found."};
  const result="Source-linked timeline ("+events.length+" events):\n"+events.map(e=>"["+e.source+":"+e.line+"] "+new Date(e.corrected).toISOString()+(e.off===null?" (recorded time; offset unknown)":" (corrected "+e.off+"s)")+" · "+e.text).join("\n")+"\nOrder is provisional when offsets are unknown; timestamps alone do not prove a cause.";
  return {tool,sourceIds:[...new Set(events.map(e=>e.source))],result};
 }
 if(tool==="calculator"){
  const results=records.map(r=>"["+r.id+"] "+executeTool(tool,r.text,c));
  return {tool,sourceIds:records.map(r=>r.id),result:results.join("\n")};
 }
 if(tool==="knowledge_search"){
  const matches=retrieve(records,query);
  return {tool,sourceIds:matches.map(r=>r.id),result:matches.length?matches.map(r=>"["+r.id+"] "+r.text).join("\n"):"No matching evidence."};
 }
 return {tool,sourceIds:records.map(r=>r.id),result:executeTool(tool,input,c)};
}
function usable(result){return !!result&&!/^(Timeline: no valid|Trace: no valid|Custom rule: no rule matched|No matching evidence)/i.test(result)}
export function runAdvanced(config,settings,input=settings.records,query=settings.query){
 if(!allowed.includes(settings.tool))throw Error("Requested tool is not allowlisted.");
 const budget=Math.max(1,Math.min(3,Math.trunc(Number(settings.budget)||2)));
 if(typeof query!=="string"||query.length>300)throw Error("Query must be text of at most 300 characters.");
 const all=parseRecords(input),matched=retrieve(all,query),sourceIds=matched.map(r=>r.id),trace=["Validate "+all.length+" source records","Retrieve query: "+sourceIds.length+" matching records"],observations=[];
 if(!matched.length)return {status:"needs-evidence",sourceIds,observations,trace:[...trace,"Stop: no relevant evidence"],output:"No matching source evidence. Supply additional records or refine your query."};
 // Domain tool first; only when successful, add a complementary bounded evidence summary.
 try{
  const finding=domainRun(config,settings.tool,matched,query);observations.push(finding);trace.push("Tool: "+finding.tool+" · "+finding.sourceIds.length+" source(s)");
  if(!usable(finding.result))return {status:"needs-review",sourceIds,observations,trace:[...trace,"Stop: domain tool did not find usable data"],output:finding.result};
  if(budget>1&&settings.tool!=="text_analyzer"){const summary=domainRun(config,"text_analyzer",matched,query);observations.push(summary);trace.push("Observe → follow-up tool: text_analyzer")}
  return {status:"complete",sourceIds,observations,trace:[...trace,"Stop: bounded workflow complete"],output:observations.map(o=>o.tool+" [input sources: "+o.sourceIds.join(", ")+"]\n"+o.result).join("\n\n")};
 }catch(error){return {status:"needs-review",sourceIds,observations,trace:[...trace,"Stop: tool error"],output:error.message}}
}
export function evaluateAdvanced(config,settings){
 const cases=JSON.parse(settings.cases);
 if(!Array.isArray(cases)||cases.length<2||cases.length>12)throw Error("Provide 2–12 benchmark cases.");
 const records=parseRecords(settings.records),ids=new Set(records.map(x=>x.id));
 if(!cases.every(c=>c&&typeof c.name==="string"&&c.name.trim()&&c.name.length<=100&&typeof c.query==="string"&&c.query.trim()&&c.query.length<=300&&Array.isArray(c.expectedIds)&&c.expectedIds.every(id=>ids.has(id))&&new Set(c.expectedIds).size===c.expectedIds.length&&(c.expectedText===undefined||typeof c.expectedText==="string"&&c.expectedText.length<=500)))throw Error("Each case needs a name, query, unique expectedIds from your records and optional expectedText.");
 if(!cases.some(c=>c.expectedIds.length)||!cases.some(c=>!c.expectedIds.length))throw Error("Include both a matching and a no-match query.");
 if(!cases.some(c=>c.expectedIds.length&&c.expectedText?.trim()))throw Error("Add an expectedText assertion about a real tool result to at least one matching case.");
 const checks=cases.map(c=>{
  const r=runAdvanced(config,settings,records,c.query),actual=[...r.sourceIds].sort(),expected=[...c.expectedIds].sort();
  const pass=asJSON(actual)===asJSON(expected)&&(expected.length?r.status==="complete":r.status==="needs-evidence")&&(!c.expectedText||r.observations.some(o=>o.result.includes(c.expectedText)));
  return {name:c.name,pass,detail:"Expected "+(expected.join(", ")||"no sources")+"; got "+(actual.join(", ")||"no sources")+" · "+r.status};
 });
 return {pass:checks.every(c=>c.pass),checks};
}
export function safetyChecks(config,s){
 const cases=[
  ["Duplicate IDs refused",()=>parseRecords([{id:"a",text:"one"},{id:"a",text:"two"}])],
  ["Oversized input refused",()=>parseRecords([{id:"a",text:"x".repeat(2001)}])],
  ["Unknown tool refused",()=>runAdvanced(config,{...s,tool:"shell"})],
  ["Malformed record refused",()=>parseRecords([{id:"../../secret",text:"x"}])]
 ].map(([name,fn])=>{try{fn();return {name,pass:false}}catch{return {name,pass:true}}});
 const r=runAdvanced(config,s);
 cases.push({name:"Workflow stays within tool budget",pass:r.observations.length<=Math.max(1,Math.min(3,Math.trunc(Number(s.budget)||2)))});
 cases.push({name:"No unknown source references",pass:r.observations.every(o=>o.sourceIds.every(id=>r.sourceIds.includes(id)))});
 return {pass:cases.every(c=>c.pass),checks:cases};
}
export function checkpoint(config,s,index){
 const records=parseRecords(s.records),domain=domainFor(s.tool);
 if(index===0){if(!s.goal.trim()||s.goal.trim().length<12)throw Error("Describe the capability you want to add (at least 12 characters).");return {text:records.length+" records validated. IDs: "+records.map(r=>r.id).join(", ")}}
 if(index===1){const r=domainRun(config,s.tool,records,s.query);if(!usable(r.result))throw Error("Tool needs valid input: "+r.result);return {text:domain.name+"\n"+r.result}}
 if(index===2){const matches=retrieve(records,s.query);if(!matches.length)throw Error("Use a query that matches at least one source.");return {text:matches.map(r=>"["+r.id+"] "+r.text).join("\n")}}
 const result=runAdvanced(config,s);
 if(index===3){if(result.status!=="complete")throw Error(result.output);return {text:result.output+"\n\nTRACE\n"+result.trace.join("\n"),run:result}}
 if(index===4){const report=evaluateAdvanced(config,s);return {text:report.checks.map(c=>(c.pass?"PASS ":"FAIL ")+c.name+": "+c.detail).join("\n"),pass:report.pass}}
 if(index===5){const replay=runAdvanced(config,s);if(asJSON(replay)!==asJSON(result)||result.status!=="complete")throw Error("Run could not be reproduced. Adjust the inputs.");return {text:"Replayed successfully. A summary will be saved locally.\n"+result.trace.join("\n"),run:result}}
 if(index===6){const report=safetyChecks(config,s);return {text:report.checks.map(c=>(c.pass?"PASS ":"FAIL ")+c.name).join("\n"),pass:report.pass}}
 if(index===7){const report=evaluateAdvanced(config,s),safety=safetyChecks(config,s);if(!report.pass||!safety.pass||result.status!=="complete")throw Error("Benchmarks, workflow and safety checks must pass before release.");if(!s.reviewed||s.notes.trim().length<20)throw Error("Review your sample data and describe the next implementation step (at least 20 characters).");return {text:"Runtime release checks passed. The Architect service contract is checked separately; review the Release studio.\n"+domain.next}}
 throw Error("Unknown checkpoint");
}
export function advancedTier(c){return c.advanced?.done?.length===8&&foundationComplete(c)?"Architect":(c.advanced?.done?.length||0)>=4&&foundationComplete(c)?"Engineer":foundationComplete(c)?"Apprentice":"Apprentice in training"}
export function advancedRoadmap(config,s){
 const d=domainFor(s.tool);
 return "# "+config.name+" — Advanced roadmap\n\nObjective: "+s.goal+"\n\nTrack: "+d.name+"\n\n"+ADVANCED_STAGES.map((x,i)=>"## "+(i+1)+". "+x.name+" ("+x.tier+")\n"+x.lesson+"\nPractice: "+domainMission(s.tool,i)+"\nDeliverable: "+x.deliverable).join("\n\n")+"\n\n## Domain extension\n"+d.next+"\n\n## Learner's next step\n"+s.notes+"\n";
}
