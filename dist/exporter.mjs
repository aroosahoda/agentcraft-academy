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
