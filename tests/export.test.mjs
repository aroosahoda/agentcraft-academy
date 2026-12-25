import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,writeFile,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {makeAgentFiles,zipFiles} from "../dist/exporter.mjs";
import {PRESETS,createConfig} from "../dist/engine.mjs";
const exec=promisify(execFile);
test("exported calculator example is independently runnable and its tests pass",async()=>{
 const original=globalThis.fetch;
 globalThis.fetch=async url=>{assert.equal(new URL(url).protocol,"file:");return {ok:true,text:()=>readFile(url,"utf8")}};
 let files;try{files=await makeAgentFiles(createConfig(PRESETS.find(p=>p.key==="calculator")))}finally{globalThis.fetch=original}
 assert.deepEqual(Object.keys(files).sort(),[".gitignore","README.md","agent.json","agent.mjs","agent.test.mjs","engine.mjs","example.txt","package.json"]);
 const dir=await mkdtemp(join(tmpdir(),"agentcraft-test-"));
 try{for(const [name,content] of Object.entries(files))await writeFile(join(dir,name),content);const result=await exec(process.execPath,["agent.mjs","--offline"],{cwd:dir});assert.match(result.stdout,/= 99/);const env={...process.env};delete env.NODE_TEST_CONTEXT;const tests=await exec(process.execPath,["--test","--test-reporter=tap"],{cwd:dir,env});assert.match(tests.stdout,/# pass 2/);assert.ok((await zipFiles(files).arrayBuffer()).byteLength>10000)}finally{await rm(dir,{recursive:true,force:true})}
});
