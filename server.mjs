import {createServer} from "node:http";
import {ollamaModels,ollamaGenerate,TOOL_LIST} from "./dist/engine.mjs";
import {readFile,writeFile,mkdir,mkdtemp,rm} from "node:fs/promises";
import {join,resolve,extname,basename} from "node:path";
import {fileURLToPath} from "node:url";
import {tmpdir} from "node:os";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
const exec=promisify(execFile),root=fileURLToPath(new URL("./dist/",import.meta.url));
const port=Number(process.env.PORT||4173);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error("PORT must be 1024–65535");
const origin="http://127.0.0.1:"+port,allowedHosts=new Set(["127.0.0.1:"+port,"localhost:"+port]);
const types={".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".json":"application/json; charset=utf-8"};
const exportNames=new Set(["agent.json","engine.mjs","package.json","agent.mjs","agent.test.mjs","README.md","example.txt",".gitignore"]);
const advancedExportNames=new Set([...exportNames,"advanced.mjs","advanced.json","advanced-cli.mjs","advanced.test.mjs","ROADMAP.md"]);
const architectExportNames=new Set([...advancedExportNames,"release.mjs","release-server.mjs","release-ui.html","release-ui.css","release-ui.mjs","service.test.mjs","Dockerfile",".dockerignore","RELEASE.md"]);
function json(res,status,payload){res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});res.end(JSON.stringify(payload))}
async function body(req){if(!String(req.headers["content-type"]||"").startsWith("application/json"))throw Error("JSON body required");const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>1_000_000)throw Error("Request too large");chunks.push(chunk)}return JSON.parse(Buffer.concat(chunks).toString("utf8"))}
async function command(file,args,cwd,timeout=90000){return exec(file,args,{cwd,timeout,maxBuffer:1024*1024,windowsHide:true,env:{...process.env,GH_PROMPT_DISABLED:"1",GIT_TERMINAL_PROMPT:"0"}})}
async function ghUser(){try{const result=await command("gh",["api","user","--jq",".login"],undefined,10000);return result.stdout.trim()||null}catch{return null}}
function safeError(err){return (err instanceof Error?err.message:String(err)).replace(/(?:ghp_|github_pat_)[a-zA-Z0-9_]+/g,"[redacted]").slice(0,600)}
const server=createServer(async(req,res)=>{
 try{
  if(!allowedHosts.has(req.headers.host))return json(res,403,{error:"Invalid host"});
  const url=new URL(req.url,origin),method=req.method;
  // Loopback server with origin check on every mutating request. No cross-origin API access.
  if(method==="POST"&&req.headers.origin!==origin&&req.headers.origin!=="http://localhost:"+port)return json(res,403,{error:"Origin not allowed"});
  if(method==="GET"&&url.pathname==="/api/info")return json(res,200,{local:true});
  if(method==="GET"&&url.pathname==="/api/github"){const login=await ghUser();return json(res,200,{github:!!login,login})}
  if(method==="GET"&&url.pathname==="/api/ollama/status")return json(res,200,await ollamaModels());
  if(method==="POST"&&url.pathname==="/api/ollama"){
   const {prompt,model,phase="response",tools=[]}=await body(req);
   if(typeof prompt!=="string"||prompt.length>100000||typeof model!=="string"||!/^[a-zA-Z0-9_./:-]{1,120}$/.test(model)||model.startsWith("-")||!["plan","response"].includes(phase)||!Array.isArray(tools)||tools.some(t=>!TOOL_LIST.some(x=>x.id===t)))return json(res,400,{error:"Invalid prompt, model, phase or tools"});
   try{return json(res,200,{response:await ollamaGenerate(prompt,model,{phase,tools})})}catch(error){return json(res,502,{error:safeError(error)})}
  }
  if(method==="POST"&&url.pathname==="/api/publish"){
   const {name,public:visible,files,confirmed}=await body(req);
   if(confirmed!==true||typeof name!=="string"||!/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(name)||typeof visible!=="boolean")return json(res,400,{error:"Invalid repository name or missing confirmation"});
   if(!files||typeof files!=="object"||Array.isArray(files)||![exportNames,advancedExportNames,architectExportNames].some(names=>Object.keys(files).length===names.size&&Object.keys(files).every(k=>names.has(k)&&typeof files[k]==="string")))return json(res,400,{error:"Unexpected export files"});
   const login=await ghUser();if(!login)return json(res,401,{error:"Run gh auth login in your terminal first."});
   const destination=login+"/"+name;const work=await mkdtemp(join(tmpdir(),"agentcraft-"));
   try{
    // Write known filenames only. Never execute any generated or uploaded files.
    for(const [key,value] of Object.entries(files))await writeFile(join(work,basename(key)),value,"utf8");
    await command("git",["init","-b","main"],work);await command("git",["add","--all"],work);
    await command("git",["-c","user.name=AgentCraft Builder","-c","user.email=agentcraft@users.noreply.github.com","commit","-m","Initial agent project"],work);
    // gh refuses an existing name; no force push or overwriting repositories.
    await command("gh",["repo","create",destination,visible?"--public":"--private","--source=.","--remote=origin","--push"],work);
    return json(res,200,{url:"https://github.com/"+destination});
   }catch(err){return json(res,502,{error:"GitHub publishing did not complete. Check GitHub for a partially created repo before retrying. "+safeError(err)})}finally{await rm(work,{recursive:true,force:true})}
  }
  if(method!=="GET"&&method!=="HEAD")return json(res,405,{error:"Method not allowed"});
  if(url.pathname.startsWith("/api/"))return json(res,404,{error:"Unknown endpoint"});
  const pathname=decodeURIComponent(url.pathname),file=resolve(root,"."+ (pathname==="/"?"/index.html":pathname));
  if(!file.startsWith(resolve(root)+"/")&&!file.startsWith(resolve(root)+"\\"))return json(res,403,{error:"Invalid path"});
  try{const content=await readFile(file);res.writeHead(200,{"Content-Type":types[extname(file)]||"application/octet-stream","X-Content-Type-Options":"nosniff","Cache-Control":"no-cache","Referrer-Policy":"no-referrer"});res.end(method==="HEAD"?undefined:content)}catch{return json(res,404,{error:"Not found"})}
 }catch(err){json(res,400,{error:safeError(err)})}
});
server.listen(port,"127.0.0.1",()=>console.log("AgentCraft Academy running at "+origin));
