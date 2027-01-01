const $=id=>document.getElementById(id);
let meta=null,last=null;
const error=message=>{$("error").textContent=message};
const headers=()=>({"Content-Type":"application/json",...($("token").value?{Authorization:"Bearer "+$("token").value}:{})});
async function request(path,options={}){const r=await fetch(path,{...options,headers:headers()});const j=await r.json();if(!r.ok)throw Error(j.error||"Request failed.");return j}
async function setup(){
 try{meta=await request("/api/meta");$("name").textContent=meta.name;$("goal").textContent=meta.goal;$("runtime").textContent=meta.tool+" · maximum "+meta.budget+" tool calls · API v"+meta.apiVersion;$("auth").hidden=!meta.authRequired;$("sample").hidden=!meta.localExample;if(meta.ollama){const opt=document.createElement("option");opt.value="ollama";opt.textContent="Evidence + local Ollama explanation";$("mode").append(opt)}$("health").textContent="Service ready";if(meta.localExample&&!meta.authRequired)await loadSample()}catch(err){error(err.message);$("health").textContent="Unavailable";$("health").className="pill error"}
}
async function loadSample(){try{const sample=await request("/api/sample");$("records").value=JSON.stringify(sample.records,null,2);$("query").value=sample.query;error("")}catch(err){error(err.message)}}
$("sample").addEventListener("click",loadSample);
$("request").addEventListener("submit",async e=>{
 e.preventDefault();error("");$("run").disabled=true;$("run").textContent="Running…";$("status").textContent="Running";$("copy").disabled=true;
 try{
  const records=JSON.parse($("records").value),r=await request("/api/run",{method:"POST",body:JSON.stringify({records,query:$("query").value,mode:$("mode").value})});
  last=r;$("status").textContent=r.status;$("status").className="pill "+(r.status==="complete"?"":"warn");$("output").textContent=r.output;$("sources").textContent=r.metrics.matchingSources;$("calls").textContent=r.metrics.toolCalls+"/"+r.metrics.toolBudget;$("time").textContent=r.metrics.elapsedMs+" ms";$("trace").replaceChildren(...r.trace.map(item=>{const li=document.createElement("li");li.textContent=item;return li}));$("explanation").hidden=r.explanation.status==="not-requested";$("explain-text").textContent=r.explanation.status==="generated"?r.explanation.summary+" · Sources: "+r.explanation.sourceIds.join(", ")+" (advisory; verify content)":r.explanation.reason||r.explanation.status;$("copy").disabled=false;
 }catch(err){last=null;$("status").textContent="Request failed";$("status").className="pill error";$("output").textContent="No result for this request.";$("sources").textContent=$("calls").textContent=$("time").textContent="—";$("trace").replaceChildren();$("explanation").hidden=true;error(err.message)}
 finally{$("run").disabled=false;$("run").textContent="Run agent →"}
});
$("copy").addEventListener("click",()=>{if(!last)return;const url=URL.createObjectURL(new Blob([JSON.stringify(last,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="agent-result.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
setup();
