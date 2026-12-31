import { useEffect, useState } from "react";
import api from "../api/axios";
import Navbar from "../components/Navbar";

export default function ResumeWorkspace() {
  const [resumes,setResumes]=useState([]);
  const [selected,setSelected]=useState(null);
  const [text,setText]=useState("");
  const [filename,setFilename]=useState("resume.txt");
  const [skills,setSkills]=useState("");
  const [projects,setProjects]=useState("");
  const [year,setYear]=useState("");
  const [months,setMonths]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  function select(resume){
    setSelected(resume);
    setSkills((resume.verified_skills || []).join(", "));
    setProjects((resume.projects || []).join("\n"));
    setYear(resume.graduation_year ?? "");
    setMonths(resume.experience_months ?? "");
  }
  async function refresh(){
    const {data}=await api.get("/v1/resumes");
    setResumes(data.resumes);
  }
  useEffect(()=>{refresh().catch(()=>setError("Could not load your resumes."));},[]);
  async function run(action){
    setBusy(true);setError("");setNotice("");
    try{await action();}catch(e){setError(e.response?.data?.message || "Request failed. Please retry.");}
    finally{setBusy(false);}
  }
  async function loadFile(e){
    const file=e.target.files?.[0];if(!file)return;
    if(file.size>20000 || !/\.txt$/i.test(file.name)){setError("Choose a .txt file up to 20 KB.");return;}
    try{setText(await file.text());setFilename(file.name);setError("");}catch{setError("Could not read this file.");}
  }
  return <div className="min-h-screen bg-surface-900">
    <Navbar/>
    <main className="max-w-6xl mx-auto px-4 sm:px-8 py-10">
      <h1 className="text-3xl font-bold text-white">Resume workspace</h1>
      <p className="mt-2 text-gray-400">Extract skill suggestions, then confirm your actual experience. No external AI processing.</p>
      {error && <p role="alert" className="my-4 text-red-300">{error}</p>}
      {notice && <p role="status" className="my-4 text-emerald-300">{notice}</p>}
      <div className="grid md:grid-cols-[1fr_1.2fr] gap-6 mt-8">
        <section className="space-y-5">
          <form className="card space-y-4" onSubmit={e=>{e.preventDefault();run(async()=>{
            const {data}=await api.post("/v1/resumes",{text,filename});
            select(data.resume);setText("");await refresh();setNotice(data.duplicate?"Existing version loaded.":"Resume suggestions extracted.");
          });}}>
            <h2 className="font-semibold text-xl">Import a resume</h2>
            <label className="block text-sm text-gray-300">Plain text file (.txt, up to 20 KB)
              <input type="file" accept=".txt,text/plain" onChange={loadFile} className="block w-full mt-2 text-sm"/>
            </label>
            <label className="block text-sm text-gray-300">Or paste resume text
              <textarea required rows={7} value={text} onChange={e=>setText(e.target.value)} className="input-field mt-2" placeholder="Paste your resume text here"/>
            </label>
            <p className="text-xs text-gray-400">The raw document is not retained. Only its hash, filename and extracted or confirmed fields are stored.</p>
            <button className="btn-primary w-full" disabled={busy || text.length<30}>Extract suggestions</button>
          </form>
          <section className="card">
            <h2 className="font-semibold text-xl mb-4">Your versions</h2>
            {!resumes.length && <p className="text-gray-400 text-sm">No saved resume versions yet.</p>}
            {resumes.map(resume=><button type="button" key={resume._id} onClick={()=>select(resume)} className={"block w-full rounded-lg text-left px-3 py-3 mb-2 border "+(selected?._id===resume._id?"border-brand-500 bg-brand-600/10":"border-gray-700")}>
              <span className="block font-medium truncate">{resume.filename}</span>
              <span className="text-xs text-gray-400">{resume.confirmed?"Confirmed":"Needs review"} · {new Date(resume.createdAt).toLocaleDateString()}</span>
            </button>)}
          </section>
        </section>
        <section className="card">
          <h2 className="font-semibold text-xl mb-4">Review candidate evidence</h2>
          {!selected ? <p className="text-gray-400">Import or select a resume to get started.</p> : <form className="space-y-4" onSubmit={e=>{e.preventDefault();run(async()=>{
            const {data}=await api.patch("/v1/resumes/"+selected._id,{confirmed:true,verified_skills:skills.split(",").map(s=>s.trim()).filter(Boolean),projects:projects.split("\n").map(s=>s.trim()).filter(Boolean),graduation_year:year===""?null:Number(year),experience_months:months===""?null:Number(months)});
            select(data.resume);await refresh();setNotice("Your verified profile was saved.");
          });}}>
            <div>
              <p className="text-sm text-gray-300 mb-2">Detected mentions (not verified skills)</p>
              <div className="flex flex-wrap gap-2">
                {selected.suggested_skills?.map(skill=><button type="button" key={skill} className="px-2 py-1 rounded-md text-sm bg-brand-500/15 text-brand-300 border border-brand-500/30" onClick={()=>setSkills([...new Set([...skills.split(",").map(s=>s.trim()).filter(Boolean),skill])].join(", "))}>+ {skill}</button>)}
                {!selected.suggested_skills?.length && <p className="text-sm text-gray-400">No vocabulary matches found.</p>}
              </div>
              <p className="text-xs mt-2 text-gray-400">Add only skills you can substantiate.</p>
            </div>
            <label className="block text-sm text-gray-300">Confirmed skills (comma separated)<input className="input-field mt-2" value={skills} onChange={e=>setSkills(e.target.value)}/></label>
            <label className="block text-sm text-gray-300">Relevant projects or experience (one per line)<textarea rows={4} className="input-field mt-2" value={projects} onChange={e=>setProjects(e.target.value)}/></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm text-gray-300">Graduation year<input type="number" min="1900" max="2200" placeholder={selected.suggested_graduation_year??"Unknown"} className="input-field mt-2" value={year} onChange={e=>setYear(e.target.value)}/></label>
              <label className="block text-sm text-gray-300">Experience months<input type="number" min="0" max="600" placeholder="Unknown" className="input-field mt-2" value={months} onChange={e=>setMonths(e.target.value)}/></label>
            </div>
            <button className="btn-primary w-full" disabled={busy}>Confirm and save profile</button>
            <button type="button" className="text-sm text-red-300" disabled={busy} onClick={()=>{if(window.confirm("Delete this resume version?"))run(async()=>{await api.delete("/v1/resumes/"+selected._id);setSelected(null);await refresh();setNotice("Resume deleted.");});}}>Delete this version</button>
          </form>}
        </section>
      </div>
    </main>
  </div>;
}
