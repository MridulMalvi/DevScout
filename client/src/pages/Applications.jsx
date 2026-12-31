import {useEffect,useState} from "react";
import {useSearchParams} from "react-router-dom";
import Navbar from "../components/Navbar";
import api from "../api/axios";
const stages=["saved","preparing","applied","assessment","interview","offer","rejected","withdrawn"];
const label=s=>s==="preparing"?"Preparing":s[0].toUpperCase()+s.slice(1);
export default function Applications(){
  const [params]=useSearchParams();
  const [data,setData]=useState([]);
  const [analytics,setAnalytics]=useState(null);
  const [title,setTitle]=useState("");
  const [company,setCompany]=useState("");
  const [stage,setStage]=useState("saved");
  const [selected,setSelected]=useState(null);
  const [notes,setNotes]=useState("");
  const [follow,setFollow]=useState("");
  const [interview,setInterview]=useState("");
  const [search,setSearch]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function refresh(){
    const [a,b]=await Promise.all([api.get("/v1/applications"),api.get("/v1/applications/analytics")]);
    setData(a.data.applications);setAnalytics(b.data.analytics);
    return a.data.applications;
  }
  useEffect(()=>{refresh().catch(()=>setError("Could not load applications."));},[]);
  function select(app){setSelected(app);setNotes(app.notes||"");setFollow(app.follow_up_at?.slice(0,10)||"");setInterview(app.interview_at?.slice(0,10)||"");}
  async function perform(action){setError("");setBusy(true);try{await action();}catch(e){setError(e.response?.data?.message||"Request failed");}finally{setBusy(false);}}
  async function create(values){const {data}=await api.post("/v1/applications",values);await refresh();select(data.application);setTitle("");setCompany("");}
  async function update(app,changes){const {data}=await api.patch("/v1/applications/"+app._id,changes);await refresh();if(selected?._id===app._id)select(data.application);}
  async function exportCsv(){const response=await api.get("/v1/applications/export",{responseType:"blob"});const url=URL.createObjectURL(response.data);const a=document.createElement("a");a.href=url;a.download="devscout-applications.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  return <div className="min-h-screen bg-surface-900"><Navbar/><main className="max-w-7xl mx-auto px-4 sm:px-8 py-8">
    <div className="flex flex-wrap justify-between items-center gap-4"><div><h1 className="text-3xl font-bold">Application tracker</h1><p className="text-gray-400 mt-2">Manage your job search from saved opportunities through decisions.</p></div><button disabled={busy} className="btn-secondary" onClick={()=>perform(exportCsv)}>Export CSV</button></div>
    {error&&<p role="alert" className="text-red-300 mt-4">{error}</p>}
    {analytics&&<div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-6">
      {[["Tracked",analytics.total],["Pending",analytics.pending],["Interview conversion",analytics.applicationToInterview.percent===null?"—":analytics.applicationToInterview.percent+"%"],["Offer conversion",analytics.interviewToOffer.percent===null?"—":analytics.interviewToOffer.percent+"%"]].map(([name,val])=><div className="card" key={name}><p className="text-sm text-gray-400">{name}</p><p className="text-2xl font-bold mt-2">{val}</p></div>)}
      <p className="text-xs text-gray-400 col-span-full">Recorded interviews: {analytics.interviewed}/{analytics.applied} applied. Offers after interview: {analytics.offersAfterInterview}/{analytics.interviewed} interviewed. All-time records; small samples may be misleading.</p>
    </div>}
    <form className="card mt-6 flex flex-wrap items-end gap-3" onSubmit={e=>{e.preventDefault();perform(()=>create({title,company,stage}));}}>
      <label className="flex-1 text-sm text-gray-300 min-w-[150px]">Job title<input required className="input-field mt-1" value={title} onChange={e=>setTitle(e.target.value)}/></label>
      <label className="flex-1 text-sm text-gray-300 min-w-[150px]">Company<input required className="input-field mt-1" value={company} onChange={e=>setCompany(e.target.value)}/></label>
      <label className="text-sm text-gray-300">Stage<select className="input-field mt-1" value={stage} onChange={e=>setStage(e.target.value)}>{stages.map(s=><option key={s} value={s}>{label(s)}</option>)}</select></label>
      <button className="btn-primary" disabled={busy}>Add application</button>
      {params.get("job")&&<button type="button" className="btn-secondary" disabled={busy} onClick={()=>perform(()=>create({jobId:params.get("job"),stage:"saved"}))}>Track selected job</button>}
    </form>
    <input className="input-field my-5 max-w-sm" placeholder="Search applications" aria-label="Search applications" value={search} onChange={e=>setSearch(e.target.value)}/>
    <p className="text-xs text-gray-400 mb-3">Shows the latest 200 applications; CSV exports up to 2,000.</p>
    <div className="flex gap-3 overflow-x-auto pb-4">
      {stages.map(s=>{const cards=data.filter(a=>a.stage===s&&(a.title+" "+a.company).toLowerCase().includes(search.toLowerCase()));return <section key={s} className="w-64 shrink-0 rounded-xl bg-surface-800 border border-white/10 p-3 min-h-[220px]"><h2 className="font-semibold mb-3">{label(s)} <span className="text-xs text-gray-400">{cards.length}</span></h2>{cards.map(a=><article key={a._id} className="bg-surface-900 rounded-lg border border-white/10 p-3 mb-2"><button className="block text-left w-full" onClick={()=>select(a)}><p className="font-medium">{a.title}</p><p className="text-sm text-gray-400">{a.company}</p></button><select aria-label={"Move "+a.title} className="input-field mt-3 text-xs" disabled={busy} value={a.stage} onChange={e=>perform(()=>update(a,{stage:e.target.value}))}>{stages.map(x=><option key={x} value={x}>{label(x)}</option>)}</select></article>)}</section>;})}
    </div>
    {selected&&<section className="card mt-6 space-y-4"><div className="flex justify-between"><h2 className="font-semibold text-xl">{selected.title} · {selected.company}</h2><button className="text-gray-300" onClick={()=>setSelected(null)}>Close</button></div><label className="text-sm text-gray-300 block">Notes<textarea className="input-field mt-1" rows={4} value={notes} onChange={e=>setNotes(e.target.value)}/></label><div className="grid md:grid-cols-2 gap-4"><label className="text-sm text-gray-300">Interview date<input className="input-field mt-1" type="date" value={interview} onChange={e=>setInterview(e.target.value)}/></label><label className="text-sm text-gray-300">Follow-up date<input className="input-field mt-1" type="date" value={follow} onChange={e=>setFollow(e.target.value)}/></label></div><button disabled={busy} className="btn-primary" onClick={()=>perform(()=>update(selected,{notes,interview_at:interview||null,follow_up_at:follow||null}))}>Save details</button><h3 className="font-semibold">Activity history</h3>{selected.events.slice().reverse().map((e,i)=><p key={i} className="text-sm text-gray-400">{new Date(e.at).toLocaleString()} · {e.from?label(e.from)+" → ":""}{label(e.to)}</p>)}<button disabled={busy} className="text-sm text-red-300" onClick={()=>{if(window.confirm("Delete this application and its history?"))perform(async()=>{await api.delete("/v1/applications/"+selected._id);setSelected(null);await refresh();});}}>Delete application</button></section>}
  </main></div>;
}
