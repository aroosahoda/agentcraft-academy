import {createConfig} from "./engine.mjs";
const encoder=new TextEncoder();
function safeName(s){return String(s).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,75)||"my-agent"}
export {safeName};
// Store-only ZIP, no dependencies. CRC32 is required by standard unzippers.
const table=Uint32Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=i&1?0xedb88320^(i>>>1):i>>>1;return i>>>0});
function crc(bytes){let c=0xffffffff;for(const b of bytes)c=table[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0}
function header(size){const data=new Uint8Array(size);return [data,new DataView(data.buffer)]}
export function zipFiles(files){let parts=[],central=[],offset=0;for(const [name,content] of Object.entries(files)){const n=encoder.encode(name),b=encoder.encode(content),sum=crc(b);const [l,d]=header(30);d.setUint32(0,0x04034b50,true);d.setUint16(4,20,true);d.setUint16(6,0x800,true);d.setUint32(14,sum,true);d.setUint32(18,b.length,true);d.setUint32(22,b.length,true);d.setUint16(26,n.length,true);parts.push(l,n,b);const [c,e]=header(46);e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);e.setUint16(6,20,true);e.setUint16(8,0x800,true);e.setUint32(16,sum,true);e.setUint32(20,b.length,true);e.setUint32(24,b.length,true);e.setUint16(28,n.length,true);e.setUint32(42,offset,true);central.push(c,n);offset+=l.length+n.length+b.length}
 const count=Object.keys(files).length,len=central.reduce((a,x)=>a+x.length,0);const [end,d]=header(22);d.setUint32(0,0x06054b50,true);d.setUint16(8,count,true);d.setUint16(10,count,true);d.setUint32(12,len,true);d.setUint32(16,offset,true);return new Blob([...parts,...central,end],{type:"application/zip"})
}
export async function makeAgentFiles(raw){const c=createConfig(raw);const engine=await fetch(new URL("./engine.mjs",import.meta.url)).then(r=>{if(!r.ok)throw Error("Runtime source unavailable");return r.text()});return {
 "agent.json":JSON.stringify(c,null,2)+"\n",
 "engine.mjs":engine,
 "package.json":JSON.stringify({name:safeName(c.name),version:"0.1.0",private:true,type:"module",engines:{node:">=20"},scripts:{start:"node agent.mjs",test:"node --test"}},null,2)+"\n",
 "agent.mjs":`import {readFile} from "node:fs/promises";
import {runAgent,ollamaGenerate,ollamaModels} from "./engine.mjs";
const config=JSON.parse(await readFile(new URL("./agent.json",import.meta.url),"utf8"));
const args=process.argv.slice(2);
if(args.includes("--offline"))config.engine="offline";
if(args.includes("--ollama"))config.engine="ollama";
const fileIndex=args.indexOf("--file");
const input=fileIndex>=0?await readFile(args[fileIndex+1],"utf8"):args.filter(x=>!["--offline","--ollama"].includes(x)).join(" ")||config.inputExample;
if(config.engine==="ollama"){const health=await ollamaModels();if(!health.connected){console.error(health.error);process.exit(1)}if(!health.models.includes(config.model)&&!health.models.includes(config.model+":latest")){console.error("Model not installed: "+config.model+". Installed: "+(health.models.join(", ")||"none"));process.exit(1)}}
try{const result=await runAgent(config,input,{infer:ollamaGenerate,onProgress:message=>console.error(message)});console.log(result.output);console.log("\\nTRACE",JSON.stringify(result.trace,null,2))}catch(e){console.error(e.message);process.exitCode=1}
`,
 "agent.test.mjs":`import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createConfig,evaluate,runAgent} from "./engine.mjs";
const config=createConfig(JSON.parse(await readFile(new URL("./agent.json",import.meta.url),"utf8")));
test("agent executes offline and respects tool budget",async()=>{const result=await runAgent({...config,engine:"offline"},config.inputExample||"Test input");assert.ok(result.output);assert.ok(result.observations.length<=config.iterations)});
test("campaign evaluation",async()=>{if(!config.evalExpected||config.engine==="ollama")return;const report=await evaluate({...config,engine:"offline"},config.evalInput||config.inputExample,config.evalExpected);assert.ok(report.pass,JSON.stringify(report.checks))});
`,
 "README.md":`# ${c.name}

Built with AgentCraft Academy.

## Objective
${c.goal}

## Desired output
${c.outputGoal}

## Requirements
- Node.js 20 or later. No npm packages or paid API keys are required for offline mode.
- Optional: Ollama installed and running locally, with model ${c.model} pulled.

## Run
\`\`\`sh
npm start -- --offline
npm start -- --offline "Your input"
npm start -- --offline --file example.txt
npm test
\`\`\`

Optional Ollama:
\`\`\`sh
ollama pull ${c.model.replace(/[^a-zA-Z0-9:._/-]/g,"")}
npm start -- --ollama --file example.txt
\`\`\`

The offline mode runs actual allowlisted deterministic functions. It is not a language model. Ollama adds structured model-based tool selection and grounded synthesis; model outputs may be incorrect. The CLI writes the execution trace to stdout. This starter stores no long-term memory between CLI invocations.

## Architecture
Input → bounded plan → selected tools → observations → report + trace

Enabled tools: ${c.tools.join(", ")||"none"}. Maximum calls: ${c.iterations}.

Edit agent.json to adjust the configuration and engine.mjs to extend tools. Add domain-specific tests and production safety controls before using this in real systems. Do not commit secrets or private evidence.

## Publish
Extract the ZIP and open this folder in GitHub Desktop. Create a repository from the folder, commit the files, then choose Publish repository. For deployment, run the CLI in an environment with Node.js installed; use offline mode or configure a reachable Ollama service in your own deployment code. The CLI does not create a web API automatically.
`,
 "example.txt":c.inputExample||"Enter a sample request here.",
 ".gitignore":"node_modules/\n.env\n*.log\n.DS_Store\n"
}}
export async function downloadAgent(config){const files=await makeAgentFiles(config);const url=URL.createObjectURL(zipFiles(files));const a=document.createElement("a");a.href=url;a.download=safeName(config.name)+".zip";a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)}

// Optional upgraded project. The original foundation export remains unchanged.
export async function makeAdvancedFiles(config,advanced){
 const {advancedRoadmap,cleanAdvanced,checkpoint}=await import("./advanced.mjs");
 const a=cleanAdvanced(advanced,config);
 if(a.done.length<4)throw Error("Complete the Engineer tier before exporting an upgraded project.");
 // Revalidate the actual artifacts, not only saved progress flags.
 for(let i=0;i<4;i++)checkpoint(config,a.settings,i);
 if(a.done.length>=5&&checkpoint(config,a.settings,4).pass===false)throw Error("Benchmarks must pass before export. Return to Benchmark arena.");
 const architect=a.done.length===8;
 if(architect){
  const {releaseChecks}=await import("./release.mjs"),report=releaseChecks(config,a.settings);
  if(!report.pass)throw Error("Architect release checks failed. Return to Release workshop: "+report.checks.filter(c=>!c.pass).map(c=>c.name).join(", "));
 }
 const files=await makeAgentFiles(config);
 files["advanced.mjs"]=await fetch(new URL("./advanced.mjs",import.meta.url)).then(r=>{if(!r.ok)throw Error("Advanced runtime source unavailable");return r.text()});
 files["advanced.json"]=JSON.stringify({settings:a.settings,benchmarkReady:a.done.length>=5},null,2)+"\n";
 files["ROADMAP.md"]=advancedRoadmap(config,a.settings);
 files["advanced-cli.mjs"]=`import {readFile,writeFile} from "node:fs/promises";
import {runAdvanced} from "./advanced.mjs";
const config=JSON.parse(await readFile(new URL("./agent.json",import.meta.url),"utf8"));
const {settings}=JSON.parse(await readFile(new URL("./advanced.json",import.meta.url),"utf8"));
const args=process.argv.slice(2);
function arg(flag){const i=args.indexOf(flag);if(i<0)return undefined;if(!args[i+1]||args[i+1].startsWith("--"))throw Error("Provide a value for "+flag);return args[i+1]}
try{
 const file=arg("--file"),query=arg("--query")??settings.query;
 const result=runAdvanced(config,settings,file?await readFile(file,"utf8"):settings.records,query);
 console.log(JSON.stringify(result,null,2));
 const summary=arg("--save-summary");if(summary)await writeFile(summary,JSON.stringify({at:new Date().toISOString(),status:result.status,sourceIds:result.sourceIds,trace:result.trace},null,2)+"\\n",{flag:"wx"});
 if(result.status!=="complete")process.exitCode=2;
}catch(error){console.error(error.message);process.exitCode=1}
`;
 files["advanced.test.mjs"]=`import {readFile} from "node:fs/promises";
import test from "node:test";
import assert from "node:assert/strict";
import {runAdvanced,evaluateAdvanced,safetyChecks} from "./advanced.mjs";
const config=JSON.parse(await readFile(new URL("./agent.json",import.meta.url),"utf8"));
const {settings,benchmarkReady}=JSON.parse(await readFile(new URL("./advanced.json",import.meta.url),"utf8"));
test("advanced workflow executes",()=>{const r=runAdvanced(config,settings);assert.equal(r.status,"complete");assert.ok(r.observations.length>0);assert.ok(r.observations.length<=settings.budget)});
test("advanced safety checks",()=>assert.ok(safetyChecks(config,settings).pass));
test("learner benchmarks",{skip:!benchmarkReady},()=>{const r=evaluateAdvanced(config,settings);assert.ok(r.pass,JSON.stringify(r.checks))});
`;
 const pkg=JSON.parse(files["package.json"]);pkg.version=architect?"1.0.0":"0.2.0";pkg.scripts.advanced="node advanced-cli.mjs";
 if(architect){
  for(const [name,source] of Object.entries({"release.mjs":"release.mjs","release-server.mjs":"release-server.mjs","release-ui.html":"release-ui.html","release-ui.css":"release-ui.css","release-ui.mjs":"release-ui.mjs","service.test.mjs":"release-smoke-template.mjs"})){
   files[name]=await fetch(new URL("./"+source,import.meta.url)).then(r=>{if(!r.ok)throw Error("Release source unavailable: "+source);return r.text()});
  }
  files["Dockerfile"]="FROM node:22-alpine\nWORKDIR /app\nCOPY --chown=node:node . .\nUSER node\nENV HOST=0.0.0.0 PORT=8080\nEXPOSE 8080\nCMD [\"node\", \"release-server.mjs\"]\n";
  files[".dockerignore"]="node_modules\n.git\n.env\n.env.*\n*.log\n*summary.json\n";
  files["RELEASE.md"]=`# Architect release

## Acceptance checklist
- Run npm test. The standalone HTTP smoke tests cover the evidence workflow, abstention, malformed requests and authorization.
- Run npm run serve and open http://127.0.0.1:8787. Load the reviewed local example, then run a new request.
- Try a missing-evidence query. The agent must abstain.
- Review agent.json, advanced.json, and ROADMAP.md before publishing. They include intentional example data and notes.

## API
GET /healthz returns service status.
GET /api/meta describes the configured agent.
POST /api/run accepts { "records": [{"id":"source-1","text":"Evidence"}], "query":"*", "mode":"offline" }.
GET /api/sample returns the configured example only in loopback mode; it is disabled on hosted interfaces.
GET /api/contract describes request and response states.
The result contains status, matching source IDs, observations, output, trace, request ID and metrics. Status needs-evidence or needs-review is a normal result, not successful evidence.

## Optional local explanation
Start Ollama, pull the model in agent.json, and set ALLOW_OLLAMA=1 before npm run serve. Select the Ollama explanation mode in the web interface. The explanation is advisory, its cited IDs are checked against actual observations, and it cannot control tools. It may still be incorrect. The deterministic output always remains visible. The hosted mode disables Ollama.

## Deploy with a container or Node host
The service binds to 127.0.0.1 by default. For deployment use HOST=0.0.0.0 and a platform-assigned PORT. Set APP_TOKEN to a strong unique secret of at least 16 characters in the host's environment (never Git). The UI accepts this bearer token without persisting it. Requests to /api/run, /api/sample and /api/contract require the token when configured. The public UI and agent metadata remain visible. Use HTTPS and review the metadata before hosting. The bundled Dockerfile uses a non-root Node process. Build with docker build -t my-agent . and run with a securely supplied APP_TOKEN environment variable and port mapping.
 
This is a bounded release candidate, not an enterprise security certification. Add host-level rate limiting, authentication appropriate to your users, observability, domain-specific evaluation and any needed integrations before a real production launch. No request data is persisted or logged by the exported service. Do not use sensitive information in the Academy or public examples.
`;
  pkg.scripts.serve="node release-server.mjs";pkg.scripts.verify="node --test";
 }
 files["package.json"]=JSON.stringify(pkg,null,2)+"\n";
 files["README.md"]+="\n## Advanced workshop\n\nThe Engineer/Architect export adds an offline, bounded, source-aware workflow to the original agent. The original Ollama CLI is unchanged. It does not implement arbitrary integrations or automatically infer new domain algorithms. See ROADMAP.md for your next coding tasks.\n\n```sh\nnpm run advanced\nnpm run advanced -- --file records.json --query \"search terms\"\nnpm run advanced -- --save-summary run-summary.json\nnpm test\n```\n\nInput file: JSON array of 1–20 objects with unique id and text fields. The advanced runtime uses lexical retrieval and fixed allowlisted tools, not an LLM. Write domain-specific tests as you extend advanced.mjs. The source IDs show which records were passed to tools, not automatic verification of every claim. Review agent.json, advanced.json and ROADMAP.md before sharing: these files include your intentionally configured sample data and learning notes, not past session logs.\n";
 if(architect)files["README.md"]+="\n## Architect application\n\nRun `npm test`, then `npm run serve` and open http://127.0.0.1:8787. The standalone browser UI and versioned JSON API run your actual advanced workflow. Optional local Ollama explanations, token-protected hosted mode, and a Dockerfile are included. See RELEASE.md for API, deployment and security instructions.\n";
 return files;
}
export async function downloadAdvanced(config,advanced){
 const files=await makeAdvancedFiles(config,advanced),url=URL.createObjectURL(zipFiles(files)),a=document.createElement("a");
 a.href=url;a.download=safeName(config.name)+"-advanced.zip";a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
