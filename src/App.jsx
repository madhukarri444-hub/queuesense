import React, { useMemo, useState } from "react";
import { Badge, BarChart, MiniQr, Shell, Stat, downloadCsv, uid, useStore } from "./ui.jsx";

const DOCTORS = [
  { id: "doc-1", name: "Dr. Rao (General)", prefix: 1, avgMins: 10 },
  { id: "doc-2", name: "Dr. Mehta (Pediatrics)", prefix: 2, avgMins: 12 },
  { id: "doc-3", name: "Dr. Nair (Orthopedics)", prefix: 3, avgMins: 15 }
];
const PRIO_RANK = { urgent: 0, senior: 1, normal: 2 };
const I18N = {
  en: {
    subtitle: "Smart Clinic Queue & Live Wait Estimates",
    patient: "Patient View", staff: "Staff Console", wait: "Est. Wait",
    waiting: "Waiting", urgent: "Urgent", delay: "Delay", noshow: "No-Shows",
    genTitle: "Generate Patient Token", name: "Patient Name", doc: "Doctor Queue",
    prio: "Priority", getToken: "Get Token", checkin: "Check-In Pass & Status",
    board: "Live Waiting Board", console: "Staff Queue Console",
    token: "Token", pos: "Position", status: "Status", actions: "Actions",
    peak: "Peak-Hour Analytics (All Doctors)"
  },
  te: {
    subtitle: "Clinic Queue Mariyu Anchana Samayam",
    patient: "Rogi Screen", staff: "Staff Desk", wait: "Anchana",
    waiting: "Line lo", urgent: "Atyavasaram", delay: "Alasyam", noshow: "Raaledu",
    genTitle: "Token Pondandi", name: "Rogi Peru", doc: "Doctor Queue",
    prio: "Praadhanyatha", getToken: "Token Ivvu", checkin: "Check-In Pass & Sthithi",
    board: "Prastutha Queue Board", console: "Staff Control",
    token: "Token", pos: "Sthanam", status: "Sthithi", actions: "Charyalu",
    peak: "Peak-Hour Vishleshana (Andaru Doctors)"
  },
  hi: {
    subtitle: "Smart Clinic Queue aur Anumanit Samay",
    patient: "Rogi Screen", staff: "Staff Desk", wait: "Anumanit",
    waiting: "Pratiksha", urgent: "Atyavashyak", delay: "Deri", noshow: "Anupasthit",
    genTitle: "Patient Token Banayein", name: "Rogi ka Naam", doc: "Doctor Queue",
    prio: "Prathmikta", getToken: "Token Lein", checkin: "Check-In Pass aur Sthiti",
    board: "Live Pratiksha Board", console: "Staff Queue Control",
    token: "Token", pos: "Kram", status: "Sthiti", actions: "Karya",
    peak: "Peak-Hour Vishleshan (Sabhi Doctors)"
  }
};
const SEED = [
  { id: "q-1", token: "T-101", name: "Suresh K.", doctorId: "doc-1", priority: "normal", status: "waiting", checkedIn: true, hour: 9, rejoins: 0, seq: 1 },
  { id: "q-2", token: "T-102", name: "Lakshmi N.", doctorId: "doc-1", priority: "senior", status: "waiting", checkedIn: false, hour: 10, rejoins: 0, seq: 2 },
  { id: "q-3", token: "T-103", name: "Arjun P.", doctorId: "doc-1", priority: "urgent", status: "waiting", checkedIn: true, hour: 13, rejoins: 0, seq: 3 },
  { id: "q-4", token: "T-201", name: "Baby Diya", doctorId: "doc-2", priority: "normal", status: "waiting", checkedIn: false, hour: 11, rejoins: 0, seq: 4 }
];

export default function App() {
  const [queue, setQueue] = useStore("shore_queuesense_v3", SEED);
  const [delays, setDelays] = useStore("shore_queuesense_delay_v3", { "doc-1": 0, "doc-2": 0, "doc-3": 0 });
  const [view, setView] = useState("patient");
  const [doctorFilter, setDoctorFilter] = useState("doc-1");
  const [lang, setLang] = useState("en");
  const [pName, setPName] = useState("");
  const [pDoc, setPDoc] = useState("doc-1");
  const [pPrio, setPPrio] = useState("normal");
  const [lookup, setLookup] = useState("");
  const L = I18N[lang];

  const enriched = useMemo(() => {
    const out = [];
    for (const d of DOCTORS) {
      const waitList = queue
        .filter((x) => x.doctorId === d.id && x.status === "waiting")
        .sort((a, b) => PRIO_RANK[a.priority] - PRIO_RANK[b.priority] || a.seq - b.seq);
      const delay = Number(delays[d.id] || 0);
      waitList.forEach((x, idx) => out.push({ ...x, pos: idx + 1, eta: Math.max(0, delay + idx * d.avgMins) }));
      queue.filter((x) => x.doctorId === d.id && x.status !== "waiting").forEach((x) => out.push({ ...x, pos: "-", eta: "-" }));
    }
    return out;
  }, [queue, delays]);

  const docRows = enriched
    .filter((x) => x.doctorId === doctorFilter)
    .sort((a, b) => (a.status === "waiting" ? 0 : 1) - (b.status === "waiting" ? 0 : 1) || (Number(a.pos) || 999) - (Number(b.pos) || 999));

  const addToken = (e) => {
    e.preventDefault();
    if (!pName.trim()) return;
    const doc = DOCTORS.find((d) => d.id === pDoc) || DOCTORS[0];
    const usedNums = queue
      .filter((x) => x.doctorId === pDoc)
      .map((x) => Number(String(x.token).split("-")[1]) || 0);
    const nextNum = Math.max(doc.prefix * 100, ...usedNums) + 1;
    const nextSeq = Math.max(0, ...queue.map((x) => x.seq)) + 1;
    const token = `T-${nextNum}`;
    setQueue((q) => [...q, { id: uid("q"), token, name: pName.trim(), doctorId: pDoc, priority: view === "staff" ? pPrio : "normal", status: "waiting", checkedIn: false, hour: new Date().getHours(), rejoins: 0, seq: nextSeq }]);
    setDoctorFilter(pDoc); setLookup(token); setPName("");
  };

  const setStatus = (id, status) => {
    setQueue((q) => q.map((x) => {
      if (x.id !== id) return x;
      if (status === "rejoin") return { ...x, status: "waiting", rejoins: (x.rejoins || 0) + 1, seq: Math.max(0, ...q.map((k) => k.seq)) + 1 };
      return { ...x, status };
    }));
  };

  const peakData = useMemo(() => {
    const hrs = new Set([8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
    queue.forEach((x) => { if (typeof x.hour === "number") hrs.add(x.hour); });
    return [...hrs].sort((a, b) => a - b).map((h) => ({ label: `${h}:00`, value: queue.filter((x) => x.hour === h).length }));
  }, [queue]);

  const found = lookup.trim() ? enriched.find((x) => x.token.toLowerCase() === lookup.trim().toLowerCase()) : null;

  return (
    <Shell title="QueueSense" subtitle={L.subtitle} repo="queuesense" live="queuesense-pi.vercel.app">
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 14 }}>
        <div className="tabs" style={{ marginBottom: 0 }}>
          <button className={`tab ${view === "patient" ? "active" : ""}`} onClick={() => setView("patient")}>{L.patient}</button>
          <button className={`tab ${view === "staff" ? "active" : ""}`} onClick={() => setView("staff")}>{L.staff}</button>
        </div>
        <div className="row">
          <select value={doctorFilter} onChange={(e) => setDoctorFilter(e.target.value)} style={{ width: 220 }}>{DOCTORS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
          <select value={lang} onChange={(e) => setLang(e.target.value)} style={{ width: 155 }}>
            <option value="en">English</option>
            <option value="te">Telugu (Roman)</option>
            <option value="hi">Hindi (Roman)</option>
          </select>
          <button onClick={() => downloadCsv("queuesense-log.csv", enriched.map((x) => ({ token: x.token, patient: x.name, doctor: x.doctorId, priority: x.priority, checkedIn: x.checkedIn, status: x.status, etaMins: x.eta })))}>CSV</button>
        </div>
      </div>

      <div className="grid g4" style={{ marginBottom: 14 }}>
        <Stat label={L.waiting} value={docRows.filter((x) => x.status === "waiting").length} tone="info" />
        <Stat label={L.urgent} value={docRows.filter((x) => x.status === "waiting" && x.priority === "urgent").length} tone="bad" />
        <Stat label={L.delay} value={`${delays[doctorFilter] || 0}m`} tone={(delays[doctorFilter] || 0) > 0 ? "warn" : "ok"} />
        <Stat label={L.noshow} value={docRows.filter((x) => x.status === "no-show").length} />
      </div>

      <div className="grid g2" style={{ marginBottom: 14 }}>
        <form className="card col" onSubmit={addToken}>
          <h2>{L.genTitle}</h2>
          <label>{L.name}<input value={pName} onChange={(e) => setPName(e.target.value)} required placeholder="Patient name" /></label>
          <div className="row">
            <label>{L.doc}<select value={pDoc} onChange={(e) => setPDoc(e.target.value)}>{DOCTORS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
            {view === "staff" && <label>{L.prio}<select value={pPrio} onChange={(e) => setPPrio(e.target.value)}><option value="normal">Normal</option><option value="senior">Senior</option><option value="urgent">Urgent</option></select></label>}
          </div>
          <button className="pri" type="submit">{L.getToken}</button>
        </form>

        {view === "patient" ? (
          <div className="card col">
            <h2>{L.checkin}</h2>
            <input placeholder="Enter token (e.g. T-101)" value={lookup} onChange={(e) => setLookup(e.target.value)} />
            {found ? (
              <div className="alert info" style={{ marginBottom: 0 }}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <MiniQr code={found.token} label="Offline QR-style check-in" />
                  {!found.checkedIn ? (
                    <button className="sm ok" onClick={() => setQueue((q) => q.map((r) => (r.id === found.id ? { ...r, checkedIn: true } : r)))}>Simulate Check-In</button>
                  ) : <Badge text="Checked In" tone="ok" />}
                </div>
                <div style={{ marginTop: 6 }}><strong>{found.name}</strong> | {found.status} | {L.wait}: <strong>{found.eta === "-" ? "N/A" : `${found.eta} min`}</strong></div>
              </div>
            ) : <span className="muted">Enter a token to view live queue position, check-in pass, and updated waiting time.</span>}
          </div>
        ) : (
          <div className="card col">
            <h2>Staff Delay Controls (Auto-Updates All ETAs)</h2>
            <div className="row">
              <button className="warn" onClick={() => setDelays({ ...delays, [doctorFilter]: (delays[doctorFilter] || 0) + 10 })}>+10m Delay</button>
              <button onClick={() => setDelays({ ...delays, [doctorFilter]: Math.max(0, (delays[doctorFilter] || 0) - 5) })}>-5m</button>
              <button onClick={() => setDelays({ ...delays, [doctorFilter]: 0 })}>Reset</button>
            </div>
            <span className="muted">Upgrading any patient to Urgent or adding a delay recalculates every downstream waiting time automatically.</span>
          </div>
        )}
      </div>

      <div className="card tbl-wrap" style={{ marginBottom: 14 }}>
        <h2>{view === "patient" ? L.board : L.console} - {DOCTORS.find((d) => d.id === doctorFilter)?.name}</h2>
        <table>
          <thead><tr><th>{L.token}</th><th>{L.name}</th><th>{L.prio}</th><th>QR</th><th>{L.pos}</th><th>{L.wait}</th><th>{L.status}</th>{view === "staff" && <th>{L.actions}</th>}</tr></thead>
          <tbody>
            {docRows.map((x) => (
              <tr key={x.id}>
                <td><strong>{x.token}</strong></td>
                <td>{x.name} {x.rejoins > 0 && <Badge text={`Rejoin x${x.rejoins}`} tone="info" />}</td>
                <td>
                  {view === "staff" && x.status === "waiting" ? (
                    <select value={x.priority} onChange={(e) => setQueue((q) => q.map((r) => (r.id === x.id ? { ...r, priority: e.target.value } : r)))}>
                      <option value="normal">Normal</option><option value="senior">Senior</option><option value="urgent">Urgent</option>
                    </select>
                  ) : <Badge text={x.priority} tone={x.priority === "urgent" ? "bad" : x.priority === "senior" ? "warn" : ""} />}
                </td>
                <td><Badge text={x.checkedIn ? "In" : "Pending"} tone={x.checkedIn ? "ok" : ""} /></td>
                <td>{x.pos}</td>
                <td><strong>{x.eta === "-" ? "-" : `${x.eta}m`}</strong></td>
                <td><Badge text={x.status} tone={x.status === "served" ? "ok" : x.status === "no-show" ? "bad" : "info"} /></td>
                {view === "staff" && (
                  <td className="row">
                    {x.status === "waiting" && <><button className="sm ok" onClick={() => setStatus(x.id, "served")}>Serve</button><button className="sm warn" onClick={() => setStatus(x.id, "no-show")}>No-Show</button></>}
                    {x.status === "no-show" && <button className="sm pri" onClick={() => setStatus(x.id, "rejoin")}>Rejoin</button>}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card"><h2>{L.peak}</h2><BarChart data={peakData} /></div>
    </Shell>
  );
}