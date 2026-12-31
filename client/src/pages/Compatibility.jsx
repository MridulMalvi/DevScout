import {useEffect,useState} from "react";
import {Link,useSearchParams} from "react-router-dom";
import Navbar from "../components/Navbar";
import api from "../api/axios";

const SkillList=({title,skills,tone})=><div><h3 className="text-sm font-medium text-gray-300 mb-2">{title}</h3><div className="flex flex-wrap gap-2">{skills.length?skills.map(s=><span key={s} className={"rounded-md px-2 py-1 text-sm "+tone}>{s}</span>):<span className="text-sm text-gray-500">None detected</span>}</div></div>;
export default function Compatibility(){
  const [params]=useSearchParams();
  const [resumes,setResumes]=useState([]);
  const [resume,setResume]=useState("");
  const [mode,setMode]=useState(params.get("job")?"job":"paste");
  const [job,setJob]=useState(params.get("job")||"");
  const [jobs,setJobs]=useState([]);
  const [text,setText]=useState("");
  const [result,setResult]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  useEffect(()=>{
    api.get("/v1/resumes").then(({data})=>{const confirmed=data.resumes.filter(r=>r.confirmed);setResumes(confirmed);setResume(confirmed[0]?._id||"");}).catch(()=>setError("Unable to load resumes"));
    api.get("/v1/jobs",{params:{limit:50}}).then(({data})=>setJobs(data.jobs)).catch(()=>{});
  },[]);
  async function analyze(e){
    e.preventDefault();setBusy(true);setError("");setResult(null);
    try{const {data}=await api.post("/v1/compatibility",{resumeId:resume,...(mode==="job"?{jobId:job}:{description:text})});setResult(data.analysis);}
    catch(e){setError(e.response?.data?.message||"Unable to analyze compatibility");}
    finally{setBusy(false);}
  }
  return <div className="min-h-screen bg-surface-900"><Navbar/><main className="max-w-6xl mx-auto px-4 sm:px-8 py-10">
    <h1 className="text-3xl font-bold">Job compatibility</h1><p className="text-gray-400 mt-2">Compare confirmed experience with a job's stated requirements.</p>
    <div className="grid lg:grid-cols-[1fr_1.4fr] gap-6 mt-8">
      <form className="card h-fit space-y-4" onSubmit={analyze}>
        <label className="block text-sm text-gray-300">Confirmed resume<select value={resume} onChange={e=>setResume(e.target.value)} className="input-field mt-2" required><option value="">Select resume</option>{resumes.map(r=><option key={r._id} value={r._id}>{r.filename}</option>)}</select></label>
        {!resumes.length&&<Link to="/resumes" className="text-brand-300 text-sm">Prepare and confirm a resume first.</Link>}
        <label className="block text-sm text-gray-300">Job source<select value={mode} onChange={e=>setMode(e.target.value)} className="input-field mt-2"><option value="paste">Paste a description</option><option value="job">DevScout listing</option></select></label>
        {mode==="paste"?<label className="block text-sm text-gray-300">Job description<textarea required minLength={30} maxLength={30000} rows={12} value={text} onChange={e=>setText(e.target.value)} className="input-field mt-2" placeholder="Include required and preferred qualifications."/></label>:<label className="block text-sm text-gray-300">Listing<select required value={job} onChange={e=>setJob(e.target.value)} className="input-field mt-2"><option value="">Select listing</option>{job&&!jobs.some(j=>j._id===job)&&<option value={job}>Selected from discovery</option>}{jobs.map(j=><option key={j._id} value={j._id}>{j.job_title} · {j.employer_name}</option>)}</select></label>}
        <button disabled={busy||!resume} className="btn-primary w-full">{busy?"Analyzing…":"Analyze compatibility"}</button>
        {error&&<p className="text-red-300 text-sm" role="alert">{error}</p>}
      </form>
      <section className="card space-y-6">
        {!result?<p className="text-gray-400">Your analysis will show skill coverage, supporting project evidence, and eligibility checks.</p>:<>
          <div><p className="text-gray-400 text-sm">DevScout estimated compatibility</p><p className="text-5xl font-bold text-brand-300 mt-2">{result.score===null?"Unscored":result.score+"%"}</p><p className="text-xs text-gray-400 mt-2">This is not an employer ATS score or a shortlisting probability.</p></div>
          {result.components.map(c=><div key={c.label}><div className="flex justify-between text-sm text-gray-300"><span>{c.label}</span><span>{c.value===null?"Unavailable":Math.round(c.value*100)+"%"}</span></div>{c.value!==null&&<div className="h-2 bg-gray-800 rounded-full mt-2"><div className="h-2 rounded-full bg-brand-400" style={{width:(c.value*100)+"%"}}/></div>}</div>)}
          <SkillList title="Matched required skills" skills={result.matchedRequired} tone="bg-emerald-500/10 text-emerald-300"/>
          <SkillList title="Missing required skills" skills={result.missingRequired} tone="bg-red-500/10 text-red-300"/>
          <SkillList title="Missing preferred skills" skills={result.missingPreferred} tone="bg-amber-500/10 text-amber-300"/>
          <SkillList title="Unclassified skill mentions" skills={result.unclassifiedSkills} tone="bg-gray-800 text-gray-300"/>
          <div><h3 className="font-semibold mb-2">Eligibility review</h3>{result.eligibility.map((e,i)=><div key={i} className="border-b border-white/10 py-2"><p className="text-sm">{e.requirement}</p><p className={"text-xs "+(e.status==="does not meet requirements"?"text-red-300":e.status==="meets requirements"?"text-emerald-300":"text-amber-300")}>{e.status}</p></div>)}</div>
          <div><h3 className="font-semibold mb-2">Project evidence</h3>{result.projectEvidence.length?result.projectEvidence.map((p,i)=><p key={i} className="text-sm text-gray-300 mb-2">{p.project} — {p.skills.join(", ")}</p>):<p className="text-sm text-gray-400">No matching project evidence was entered.</p>}</div>
          <p className="text-xs text-gray-400">{result.method} Review the original job requirements; ambiguous text may not be classified accurately.</p>
        </>}
      </section>
    </div>
  </main></div>;
}
