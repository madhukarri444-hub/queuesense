import React, { useEffect, useMemo, useState } from "react";
import { GITHUB_URL, REPO_URL, STORAGE_KEY } from "./config/constants";
import { downloadCsv } from "./utils/exportCsv";
const W = { urgent: 0, senior: 1, standard: 2 };
const SEED = {
  doctors: [
    { id: "d1", name: "Dr. Rao", dept: "General OPD", room: "OPD-1", avg: 10, delay: 5, prefix: "A" },
    { id: "d2", name: "Dr. Nair", dept: "Pediatrics", room: "OPD-2", avg: 12, delay: 0, prefix: "B" },
  ],
  active: "d1", counter: 105,
  patients: [
    { id: 1, token: "A-101", name: "Lakshmi Devi", phone: "98480-11223", doc: "d1", priority: "senior", status: "serving", notes: "BP check" },
    { id: 2, token: "A-102", name: "Karthik V", phone: "98480-33445", doc: "d1", priority: "standard", status: "waiting", notes: "Fever follow-up" },
    { id: 3, token: "A-103", name: "Meena S", phone: "98480-55667", doc: "d1", priority: "urgent", status: "waiting", notes: "Chest discomfort" },
    { id: 4, token: "A-104", name: "Rohan P", phone: "98480-77889", doc: "d1", priority: "standard", status: "no_show", notes: "Stepped out" },
    { id: 5, token: "B-105", name: "Aarav K", phone: "98480-99001", doc: "d2", priority: "senior", status: "waiting", notes: "Vaccination" },
  ],
};
export default function App() {
  const [st, setSt] = useState(() => { try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || SEED; } catch { return SEED; } });
  const [mode, setMode] = useState("staff");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState({ name: "", phone: "", priority: "standard", notes: "" });
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(st)); } catch {} }, [st]);
  const doc = st.doctors.find((d) => d.id === st.active) || st.doctors[0];
  const queue = useMemo(() => st.patients
    .filter((p) => p.doc === doc.id && p.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => (a.status === "serving" ? -1 : b.status === "serving" ? 1 : (W[a.priority] - W[b.priority]) || a.token.localeCompare(b.token))),
    [st.patients, doc.id, search]);
  const serving = st.patients.find((p) => p.doc === doc.id && p.status === "serving");
  const waiting = queue.filter((p) => p.status === "waiting");
  const doneCount = st.patients.filter((p) => p.doc === doc.id && p.status === "completed").length;
  const issue = (e) => {
    e.preventDefault(); if (!form.name.trim()) return;
    const c = st.counter + 1;
    setSt({ ...st, counter: c, patients: [...st.patients, { id: Date.now(), token: `${doc.prefix}-${c}`, ...form, doc: doc.id, status: serving ? "waiting" : "serving" }] });
    setForm({ name: "", phone: "", priority: "standard", notes: "" });
  };
  const setStatus = (id, status) => setSt({ ...st, patients: st.patients.map((p) => p.id === id ? { ...p, status } : p) });
  const callNext = () => {
    if (!waiting[0]) return;
    setSt({ ...st, patients: st.patients.map((p) => p.id === serving?.id ? { ...p, status: "completed" } : p.id === waiting[0].id ? { ...p, status: "serving" } : p) });
  };
  const setDelay = (d) => setSt({ ...st, doctors: st.doctors.map((x) => x.id === doc.id ? { ...x, delay: d === 0 ? 0 : Math.max(0, x.delay + d) } : x) });
  return (<div className="wrap">
    <header className="header"><div className="brand"><div className="logo">QS</div><div><h1>QueueSense</h1><div className="muted">Priority Triage &amp; Live OPD Wait Estimator</div></div></div>
      <div className="row"><div className="tabs"><button className={`tab ${mode==="staff"?"active":""}`} onClick={()=>setMode("staff")}>Staff Desk</button><button className={`tab ${mode==="tv"?"active":""}`} onClick={()=>setMode("tv")}>Waiting TV</button></div>
        <button className="btn" onClick={()=>downloadCsv("queuesense.csv", st.patients)}>Export CSV</button><button className="btn" onClick={()=>setSt(SEED)}>Reset</button><a className="btn primary" href={REPO_URL} target="_blank" rel="noreferrer">GitHub ?</a></div></header>
    <div className="row" style={{marginTop:14}}>{st.doctors.map((d)=><button key={d.id} className={`btn ${d.id===doc.id?"primary":""}`} onClick={()=>setSt({...st,active:d.id})}>{d.name} ? {d.dept} ({d.room})</button>)}</div>
    <section className="kpis">
      <div className="kpi"><div className="label">Now Serving</div><h2>{serving ? serving.token : "Idle"}</h2><div className="muted">{serving ? serving.name : "Call next patient"}</div></div>
      <div className="kpi"><div className="label">Waiting Queue</div><h2>{waiting.length}</h2><div className="muted">{waiting.filter((x)=>x.priority==="urgent").length} urgent triage</div></div>
      <div className="kpi"><div className="label">Doctor Delay</div><h2>+{doc.delay} min</h2><div className="muted">Avg {doc.avg} min / patient</div></div>
      <div className="kpi"><div className="label">Completed Today</div><h2>{doneCount}</h2><div className="muted">{doc.room} throughput</div></div>
    </section>
    {mode === "staff" && <form className="card" onSubmit={issue}><h3>Register New Patient Token</h3><div className="grid">
      <input className="input" placeholder="Patient full name" value={form.name} onChange={(e)=>setForm({...form,name:e.target.value})} />
      <input className="input" placeholder="Phone (optional)" value={form.phone} onChange={(e)=>setForm({...form,phone:e.target.value})} />
      <select className="input" value={form.priority} onChange={(e)=>setForm({...form,priority:e.target.value})}><option value="standard">Standard</option><option value="senior">Senior Citizen</option><option value="urgent">Urgent Triage</option></select>
      <input className="input" placeholder="Brief reason / symptom" value={form.notes} onChange={(e)=>setForm({...form,notes:e.target.value})} />
    </div><div className="row" style={{marginTop:12}}><button className="btn primary" type="submit">+ Issue Token</button><button className="btn" type="button" onClick={callNext}>Call Next Patient</button><button className="btn" type="button" onClick={()=>setDelay(5)}>+5m Delay</button><button className="btn" type="button" onClick={()=>setDelay(0)}>Clear Delay</button><input className="input" style={{marginLeft:"auto",maxWidth:220}} placeholder="Search patient..." value={search} onChange={(e)=>setSearch(e.target.value)} /></div></form>}
    <div className="card"><h3>{mode==="tv" ? "Live Waiting Screen" : "Priority Queue Board"}</h3>
      {queue.filter((p) => mode === "staff" || p.status === "waiting" || p.status === "serving").map((p) => {
        const idx = waiting.findIndex((w) => w.id === p.id);
        const eta = p.status === "waiting" ? doc.delay + (serving ? Math.round(doc.avg * 0.6) : 0) + idx * doc.avg : 0;
        const badge = p.priority === "urgent" ? "bad" : p.priority === "senior" ? "warn" : "";
        return (<div key={p.id} className="item between"><div><strong>{p.token} ? {p.name}</strong> <span className={`pill ${badge}`}>{p.priority.toUpperCase()}</span> <span className={`pill ${p.status==="serving"?"ok":""}`}>{p.status.replace("_"," ").toUpperCase()}</span><div className="muted">{p.notes || "General visit"} {p.phone ? `? ${p.phone}` : ""} {p.status==="waiting" ? `? Est. wait ~${eta} min` : ""}</div></div>
          {mode==="staff" && <div className="row">{p.status==="waiting" && <button className="btn" onClick={()=>setStatus(p.id,"no_show")}>No-Show</button>}{p.status==="no_show" && <button className="btn primary" onClick={()=>setStatus(p.id,"waiting")}>Rejoin</button>}{p.status==="serving" && <button className="btn primary" onClick={()=>setStatus(p.id,"completed")}>Complete</button>}</div>}
        </div>);
      })}
    </div>
    <footer className="footer"><span>QueueSense ? SHORE 5th Edition</span><a href={GITHUB_URL} target="_blank" rel="noreferrer">{GITHUB_URL}</a></footer>
  </div>);
}