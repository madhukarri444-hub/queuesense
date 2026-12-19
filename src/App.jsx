import React, { useEffect, useMemo, useState } from "react";
import { GITHUB_URL, REPO_URL, STORAGE_KEY } from "./config/constants";
import { downloadCsv } from "./utils/exportCsv";

const SEED = [
  { id: 1, token: "A-101", patient: "Ramesh", doctor: "Dr. Rao", priority: "Urgent", duration: 12, status: "waiting" },
  { id: 2, token: "A-102", patient: "Sita (72y)", doctor: "Dr. Rao", priority: "Senior", duration: 15, status: "waiting" },
  { id: 3, token: "B-201", patient: "Kiran", doctor: "Dr. Nair", priority: "Standard", duration: 10, status: "waiting" },
];
const WEIGHT = { Urgent: 0, Senior: 1, Standard: 2 };
export default function App() {
  const [rows, setRows] = useState(() => { try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || SEED; } catch { return SEED; } });
  const [delays, setDelays] = useState({ "Dr. Rao": 0, "Dr. Nair": 0 });
  const [patient, setPatient] = useState(""); const [doctor, setDoctor] = useState("Dr. Rao");
  const [priority, setPriority] = useState("Standard"); const [duration, setDuration] = useState(12);
  const [tvMode, setTvMode] = useState(false); const [search, setSearch] = useState("");
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(rows)); } catch {} }, [rows]);
  const ordered = useMemo(() => {
    const active = rows.filter((r) => r.status !== "done").sort((a,b) => (WEIGHT[a.priority]-WEIGHT[b.priority]) || a.id - b.id);
    let cum = 0;
    const etaMap = new Map();
    for (const r of active) {
      const d = delays[r.doctor] || 0;
      etaMap.set(r.id, cum + d);
      cum += Number(r.duration || 10);
    }
    const q = search.trim().toLowerCase();
    return rows.map((r) => ({ ...r, eta: etaMap.get(r.id) ?? 0 }))
      .filter((r) => !q || (r.token + " " + r.patient + " " + r.doctor).toLowerCase().includes(q));
  }, [rows, delays, search]);
  const addToken = (e) => {
    e.preventDefault(); if (!patient.trim()) return;
    setRows([...rows, { id: Date.now(), token: "Q-" + String(rows.length+101), patient: patient.trim(), doctor, priority, duration: Number(duration)||10, status: "waiting" }]);
    setPatient("");
  };
  const setStatus = (id, status) => setRows(rows.map((r) => r.id === id ? { ...r, status } : r));
  const recall = (id) => setRows((prev) => {
    const target = prev.find((r) => r.id === id);
    if (!target) return prev;
    return [{ ...target, status: "waiting", id: Date.now() }, ...prev.filter((r) => r.id !== id)];
  });
  const resetDoctor = (doc) => { setDelays((d) => ({ ...d, [doc]: 0 })); setRows((r) => r.map((x) => x.doctor === doc ? { ...x, status: "waiting" } : x)); };
  return (<div className="wrap">
    <header className="header"><div className="brand"><div className="logo">QS</div><div><h1>QueueSense</h1><div className="muted">Priority Triage, Recall/Re-Queue &amp; Live OPD Wait Estimator</div></div></div>
      <div className="row"><button className="btn" onClick={()=>setTvMode(!tvMode)}>{tvMode?"Staff View":"TV Board"}</button><button className="btn" onClick={()=>downloadCsv("queuesense.csv", rows)}>Export CSV</button><a className="btn primary" href={REPO_URL} target="_blank" rel="noreferrer">GitHub ↗</a></div></header>
    {!tvMode && <form className="card" onSubmit={addToken}><h3>Issue Token</h3><div className="grid">
      <input className="input" placeholder="Patient name" value={patient} onChange={(e)=>setPatient(e.target.value)} />
      <select className="input" value={doctor} onChange={(e)=>setDoctor(e.target.value)}><option>Dr. Rao</option><option>Dr. Nair</option></select>
      <select className="input" value={priority} onChange={(e)=>setPriority(e.target.value)}><option>Urgent</option><option>Senior</option><option>Standard</option></select>
      <input className="input" type="number" min="5" max="60" value={duration} onChange={(e)=>setDuration(e.target.value)} />
      <button className="btn primary" type="submit">+ Add</button>
    </div></form>}
    <div className="card"><div className="between"><h3>Doctor Delay &amp; Per-Doctor Reset</h3><input className="input" placeholder="Search token / patient" value={search} onChange={(e)=>setSearch(e.target.value)} /></div>
      <div className="grid">{Object.keys(delays).map((doc)=><div key={doc} className="item between"><div><strong>{doc}</strong> · Delay: +{delays[doc]}m</div>
        <div className="row"><button className="btn" onClick={()=>setDelays({...delays,[doc]:(delays[doc]||0)+5})}>+5m</button><button className="btn" onClick={()=>resetDoctor(doc)}>Reset</button></div></div>)}</div></div>
    <div className="card"><h3>Live Queue</h3>
      {ordered.map((r)=><div key={r.id} className="item between"><div><span className="pill">{r.token}</span> <strong>{r.patient}</strong> · {r.doctor} · <span className={"pill " + (r.priority==="Urgent"?"bad":r.priority==="Senior"?"warn":"ok")}>{r.priority}</span> · ETA ~{r.eta}m · <span className="pill">{r.status}</span></div>
        {!tvMode && <div className="row"><button className="btn primary" onClick={()=>setStatus(r.id,"done")}>Done</button><button className="btn" onClick={()=>setStatus(r.id,"no-show")}>No-Show</button><button className="btn" onClick={()=>recall(r.id)}>Recall Top</button></div>}</div>)}</div>
    <footer className="footer"><span>QueueSense · SHORE 5th Edition</span><a href={GITHUB_URL} target="_blank" rel="noreferrer">{GITHUB_URL}</a></footer>
  </div>);
}
