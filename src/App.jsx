import React, { useEffect, useMemo, useState } from "react";
import { GITHUB_URL, REPO_URL, STORAGE_KEY } from "./config/constants";
const WEIGHT = { urgent: 0, senior: 1, standard: 2 };
const SEED = {
  doctors: [
    { id: "d1", name: "Dr. Rao (General)", room: "OPD-1", avg: 10, delay: 0, prefix: "A" },
    { id: "d2", name: "Dr. Nair (Pediatrics)", room: "OPD-2", avg: 12, delay: 0, prefix: "B" },
  ],
  active: "d1", counter: 104,
  patients: [
    { id: 1, token: "A-101", name: "Lakshmi Devi", doc: "d1", priority: "senior", status: "serving", hour: 9 },
    { id: 2, token: "A-102", name: "Karthik V", doc: "d1", priority: "standard", status: "waiting", hour: 10 },
    { id: 3, token: "A-103", name: "Meena S", doc: "d1", priority: "urgent", status: "waiting", hour: 11 },
    { id: 4, token: "A-104", name: "Rohan P", doc: "d1", priority: "standard", status: "no_show", hour: 10 },
  ],
};
export default function App() {
  const [st, setSt] = useState(() => { try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || SEED; } catch { return SEED; } });
  const [view, setView] = useState("staff");
  const [name, setName] = useState("");
  const [priority, setPriority] = useState("standard");
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(st)); } catch {} }, [st]);
  const doc = st.doctors.find((d) => d.id === st.active) || st.doctors[0];
  const ordered = useMemo(() => st.patients.filter((p) => p.doc === doc.id).sort((a, b) => {
    if (a.status === "serving") return -1; if (b.status === "serving") return 1;
    return (WEIGHT[a.priority] - WEIGHT[b.priority]) || a.token.localeCompare(b.token);
  }), [st.patients, doc.id]);
  const serving = ordered.find((p) => p.status === "serving");
  const waiting = ordered.filter((p) => p.status === "waiting");
  const issue = (e) => {
    e.preventDefault(); if (!name.trim()) return;
    const c = st.counter + 1;
    const p = { id: Date.now(), token: `${doc.prefix}-${c}`, name: name.trim(), doc: doc.id, priority, status: serving ? "waiting" : "serving", hour: new Date().getHours() };
    setSt({ ...st, counter: c, patients: [...st.patients, p] }); setName("");
  };
  const setStatus = (id, status) => setSt({ ...st, patients: st.patients.map((p) => p.id === id ? { ...p, status } : p) });
  const callNext = () => {
    if (!waiting[0]) return;
    setSt({ ...st, patients: st.patients.map((p) => p.id === serving?.id ? { ...p, status: "completed" } : p.id === waiting[0].id ? { ...p, status: "serving" } : p) });
  };
  const delay = (d) => setSt({ ...st, doctors: st.doctors.map((x) => x.id === doc.id ? { ...x, delay: d === 0 ? 0 : x.delay + d } : x) });
  return (<div className="wrap">
    <header className="between"><div className="row"><div className="logo">QS</div><div><h1 style={{margin:0}}>QueueSense</h1><div className="muted">Smart Clinic Queue Manager</div></div></div>
      <div className="row"><button className={`btn ${view==="staff"?"primary":""}`} onClick={()=>setView("staff")}>Staff</button><button className={`btn ${view==="patient"?"primary":""}`} onClick={()=>setView("patient")}>Patient Display</button><button className="btn" onClick={()=>setSt(SEED)}>Reset</button><a className="btn primary" href={REPO_URL} target="_blank" rel="noreferrer">GitHub ?</a></div>
    </header>
    <div className="row" style={{marginTop:12}}>{st.doctors.map((d)=><button key={d.id} className={`btn ${d.id===doc.id?"primary":""}`} onClick={()=>setSt({...st,active:d.id})}>{d.name} ({d.room})</button>)}</div>
    <section className="grid">
      <div className="card"><div className="muted">Now Serving</div><h2>{serving ? `${serving.token} ? ${serving.name}` : "?"}</h2></div>
      <div className="card"><div className="muted">Waiting</div><h2>{waiting.length}</h2></div>
      <div className="card"><div className="muted">Doctor Delay</div><h2>+{doc.delay} min</h2></div>
    </section>
    {view === "staff" && <form className="card row" onSubmit={issue}>
      <input className="input" placeholder="Patient name" value={name} onChange={(e)=>setName(e.target.value)} />
      <select className="input" style={{maxWidth:140}} value={priority} onChange={(e)=>setPriority(e.target.value)}><option value="standard">Standard</option><option value="senior">Senior</option><option value="urgent">Urgent</option></select>
      <button className="btn primary" type="submit">+ Issue Token</button>
      <button className="btn" type="button" onClick={callNext}>Call Next</button>
      <button className="btn" type="button" onClick={()=>delay(5)}>+5m</button>
      <button className="btn" type="button" onClick={()=>delay(0)}>Clear Delay</button>
    </form>}
    <section>{ordered.filter((p) => view === "staff" || p.status === "waiting").map((p) => {
      const idx = waiting.findIndex((w) => w.id === p.id);
      const eta = idx >= 0 ? doc.delay + (serving ? Math.round(doc.avg * 0.6) : 0) + idx * doc.avg : 0;
      return (<div key={p.id} className="card between">
        <div><strong>{p.token}</strong> ? {p.name} <span className="pill">{p.priority}</span> <span className="pill">{p.status}</span>{p.status==="waiting" && <span className="muted"> ? ~{eta} min wait</span>}</div>
        {view==="staff" && <div className="row">
          {p.status==="waiting" && <button className="btn" onClick={()=>setStatus(p.id,"no_show")}>No-Show</button>}
          {p.status==="no_show" && <button className="btn primary" onClick={()=>setStatus(p.id,"waiting")}>Rejoin</button>}
          {p.status==="serving" && <button className="btn primary" onClick={()=>setStatus(p.id,"completed")}>Complete</button>}
        </div>}
      </div>);
    })}</section>
    <footer className="footer between"><span>QueueSense ? SHORE 5th Edition</span><a href={GITHUB_URL} target="_blank" rel="noreferrer">{GITHUB_URL}</a></footer>
  </div>);
}