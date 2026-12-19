import React, { useEffect, useMemo, useState } from "react";
import { GITHUB_URL, REPO_URL, STORAGE_KEY } from "./config/constants";
import { downloadCsv } from "./utils/exportCsv";

const SEED = [
  { id: 1, token: "T-01", patient: "Ramesh", doctor: "Dr. Rao", priority: "Urgent", mins: 12, status: "waiting" },
  { id: 2, token: "T-02", patient: "Sita", doctor: "Dr. Rao", priority: "Senior", mins: 15, status: "waiting" },
  { id: 3, token: "T-03", patient: "Kiran", doctor: "Dr. Nair", priority: "Standard", mins: 10, status: "no-show" },
];
const RANK = { Urgent: 0, Senior: 1, Standard: 2 };
export default function App() {
  const [rows, setRows] = useState(() => { try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || SEED; } catch { return SEED; } });
  const [delays, setDelays] = useState({ "Dr. Rao": 0, "Dr. Nair": 0 });
  const [view, setView] = useState("staff");
  const [patient, setPatient] = useState(""); const [doctor, setDoctor] = useState("Dr. Rao"); const [priority, setPriority] = useState("Standard");
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(rows)); } catch {} }, [rows]);
  const computed = useMemo(() => {
    const active = rows.filter((r)=>r.status==="waiting").sort((a,b)=>(RANK[a.priority]-RANK[b.priority])||a.id-b.id);
    let elapsed = 0; const eta = new Map();
    for (const r of active) { eta.set(r.id, elapsed + (delays[r.doctor]||0)); elapsed += r.mins; }
    return rows.map((r)=>({...r, eta: eta.get(r.id) ?? 0})).sort((a,b)=>(RANK[a.priority]-RANK[b.priority])||a.id-b.id);
  }, [rows, delays]);
  const issueToken = (e) => { e.preventDefault(); if (!patient.trim()) return; setRows([...rows, { id: Date.now(), token: "T-" + String(rows.length+1).padStart(2,"0"), patient: patient.trim(), doctor, priority, mins: priority==="Urgent"?8:12, status: "waiting" }]); setPatient(""); };
  const setStatus = (id, status) => setRows(rows.map((r)=>r.id===id?{...r,status}:r));
  const bumpDelay = (doc, d) => setDelays((prev)=>({...prev,[doc]:Math.max(0,(prev[doc]||0)+d)}));
  return (<div className="wrap">
    <header className="header"><div className="brand"><div className="logo">QS</div><div><h1>QueueSense</h1><div className="muted">Smart Clinic Queue Manager · {view==="patient"?"Patient Display":"Staff Console"}</div></div></div>
      <div className="row"><button className="btn" onClick={()=>setView(view==="staff"?"patient":"staff")}>{view==="staff"?"Patient View":"Staff View"}</button><button className="btn" onClick={()=>downloadCsv("queuesense.csv", rows)}>Export CSV</button><a className="btn primary" href={REPO_URL} target="_blank" rel="noreferrer">GitHub ↗</a></div></header>
    {view==="staff" && <form className="card" onSubmit={issueToken}><h3>Generate Token &amp; Assign Priority</h3><div className="grid">
      <input className="input" placeholder="Patient name" value={patient} onChange={(e)=>setPatient(e.target.value)} />
      <select className="input" value={doctor} onChange={(e)=>setDoctor(e.target.value)}><option>Dr. Rao</option><option>Dr. Nair</option></select>
      <select className="input" value={priority} onChange={(e)=>setPriority(e.target.value)}><option>Urgent</option><option>Senior</option><option>Standard</option></select>
      <button className="btn primary" type="submit">+ Issue Token</button>
    </div></form>}
    <div className="card"><h3>Doctor Delay Controls (Auto-Updates ETAs)</h3><div className="grid">
      {Object.keys(delays).map((d)=><div key={d} className="item between"><strong>{d} (+{delays[d]}m)</strong><div className="row"><button className="btn" onClick={()=>bumpDelay(d,5)}>+5m Delay</button><button className="btn" onClick={()=>bumpDelay(d,-5)}>-5m</button></div></div>)}
    </div></div>
    <div className="card"><h3>Queue Board</h3>{computed.map((r)=><div key={r.id} className="item between">
      <div><span className="pill">{r.token}</span> <strong>{r.patient}</strong> · {r.doctor} <span className={"pill " + (r.priority==="Urgent"?"bad":r.priority==="Senior"?"warn":"ok")}>{r.priority}</span> · ETA: <strong>{r.status==="waiting"?(r.eta+"m"):"—"}</strong> · <span className="pill">{r.status}</span></div>
      {view==="staff" && <div className="row">
        <select className="input" value={r.priority} onChange={(e)=>setRows(rows.map((x)=>x.id===r.id?{...x,priority:e.target.value}:x))}><option>Urgent</option><option>Senior</option><option>Standard</option></select>
        <button className="btn primary" onClick={()=>setStatus(r.id,"done")}>Served</button>
        <button className="btn" onClick={()=>setStatus(r.id,"no-show")}>No-Show</button>
        <button className="btn ok" onClick={()=>setStatus(r.id,"waiting")}>Rejoin</button>
      </div>}
    </div>)}</div>
    <footer className="footer"><span>QueueSense · SHORE 5th Edition</span><a href={GITHUB_URL} target="_blank" rel="noreferrer">{GITHUB_URL}</a></footer>
  </div>);
}