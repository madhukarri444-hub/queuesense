import React, { useMemo, useState } from "react";
import { Badge, BarChart, MiniQr, Shell, Stat, downloadCsv, uid, useStore } from "./ui.jsx";

const DOCTORS = [
  { id: "doc-1", name: "Dr. Rao (General)", avgMins: 10 },
  { id: "doc-2", name: "Dr. Mehta (Pediatrics)", avgMins: 12 },
  { id: "doc-3", name: "Dr. Nair (Orthopedics)", avgMins: 15 }
];
const PRIO_RANK = { urgent: 0, senior: 1, normal: 2 };
const I18N = {
  en: { wait: "Est. Wait", waiting: "Waiting", token: "Get Token", patient: "Patient View", staff: "Staff Console", checkin: "QR Check-In" },
  te: { wait: "Anchana Samayam", waiting: "Line lo", token: "Token Pondandi", patient: "Rogi Screen", staff: "Staff Desk", checkin: "QR Check-In" },
  hi: { wait: "Anumanit Samay", waiting: "Pratiksha", token: "Token Lein", patient: "Rogi Screen", staff: "Staff Desk", checkin: "QR Check-In" }
};
const SEED = [
  { id: "q-1", token: "T-101", name: "Suresh K.", doctorId: "doc-1", priority: "normal", status: "waiting", checkedIn: true, hour: 9, rejoins: 0, seq: 1 },
  { id: "q-2", token: "T-102", name: "Lakshmi N.", doctorId: "doc-1", priority: "senior", status: "waiting", checkedIn: false, hour: 10, rejoins: 0, seq: 2 },
  { id: "q-3", token: "T-103", name: "Arjun P.", doctorId: "doc-1", priority: "urgent", status: "waiting", checkedIn: true, hour: 10, rejoins: 0, seq: 3 },
  { id: "q-4", token: "T-201", name: "Baby Diya", doctorId: "doc-2", priority: "normal", status: "waiting", checkedIn: false, hour: 11, rejoins: 0, seq: 4 }
];

export default function App() {
  const [queue, setQueue] = useStore("shore_queuesense_v2", SEED);
  const [delays, setDelays] = useStore("shore_queuesense_delay_v2", { "doc-1": 0, "doc-2": 0, "doc-3": 0 });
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
      const waitList = queue.filter((x) => x.doctorId === d.id && x.status === "waiting").sort((a, b) => PRIO_RANK[a.priority] - PRIO_RANK[b.priority] || a.seq - b.seq);
      const delay = Number(delays[d.id] || 0);
      waitList.forEach((x, idx) => out.push({ ...x, pos: idx + 1, eta: Math.max(0, delay + idx * d.avgMins) }));
      queue.filter((x) => x.doctorId === d.id && x.status !== "waiting").forEach((x) => out.push({ ...x, pos: "-", eta: "-" }));
    }
    return out;
  }, [queue, delays]);

  const docRows = enriched.filter((x) => x.doctorId === doctorFilter).sort((a, b) => (a.status === "waiting" ? 0 : 1) - (b.status === "waiting" ? 0 : 1) || (Number(a.pos) || 999) - (Number(b.pos) || 999));

  const addToken = (e) => {
    e.preventDefault();
    if (!pName.trim()) return;
    const prefix = pDoc === "doc-1" ? 1 : pDoc === "doc-2" ? 2 : 3;
    const nextNum = queue.filter((x) => x.doctorId === pDoc).length + 1 + prefix * 100;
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

  const peakData = [9, 10, 11, 12, 14, 15, 16, 17].map((h) => ({ label: `${h}:00`, value: queue.filter((x) => x.hour === h).length }));
  const found = lookup.trim() ? enriched.find((x) => x.token.toLowerCase() === lookup.trim().toLowerCase()) : null;

  return (
    <Shell title="QueueSense" subtitle="Smart Clinic Queue & Live Wait Estimates" repo="queuesense" live="queuesense-pi.vercel.app">
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 14 }}>
        <div className="tabs" style={{ marginBottom: 0 }}>
          <button className={`tab ${view === "patient" ? "active" : ""}`} onClick={() => setView("patient")}>{L.patient}</button>
          <button className={`tab ${view === "staff" ? "active" : ""}`} onClick={() => setView("staff")}>{L.staff}</button>
        </div>
        <div className="row">
          <select value={doctorFilter} onChange={(e) => setDoctorFilter(e.target.value)} style={{ width: 220 }}>{DOCTORS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
          <select value={lang} onChange={(e) => setLang(e.target.value)} style={{ width: 150 }}>
            <option value="en">English</option>
            <option value="te">Telugu (Roman)</option>
            <option value="hi">Hindi (Roman)</option>
          </select>
          <button onClick={() => downloadCsv("queuesense-log.csv", enriched.map((x) => ({ token: x.token, patient: x.name, doctor: x.doctorId, priority: x.priority, checkedIn: x.checkedIn, status: x.status, etaMins: x.eta })))}>CSV</button>
        </div>
      </div>

      <div className="grid g4" style={{ marginBottom: 14 }}>
        <Stat label={L.waiting} value={docRows.filter((x) => x.status === "waiting").length} tone="info" />
        <Stat label="Urgent" value={docRows.filter((x) => x.status === "waiting" && x.priority === "urgent").length} tone="bad" />
        <Stat label="Delay" value={`${delays[doctorFilter] || 0}m`} tone={(delays[doctorFilter] || 0) > 0 ? "warn" : "ok"} />
        <Stat label="No-Shows" value={docRows.filter((x) => x.status === "no-show").length} />
      </div>

      <div className="grid g2" style={{ marginBottom: 14 }}>
        <form className="card col" onSubmit={addToken}>
          <h2>Generate Patient Token</h2>
          <label>Patient Name<input value={pName} onChange={(e) => setPName(e.target.value)} required placeholder="Patient name" /></label>
          <div className="row">
            <label>Doctor Queue<select value={pDoc} onChange={(e) => setPDoc(e.target.value)}>{DOCTORS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
            {view === "staff" && <label>Priority<select value={pPrio} onChange={(e) => setPPrio(e.target.value)}><option value="normal">Normal</option><option value="senior">Senior</option><option value="urgent">Urgent</option></select></label>}
          </div>
          <button className="pri" type="submit">{L.token}</button>
        </form>

        {view === "patient" ? (
          <div className="card col">
            <h2>{L.checkin} & Live Status</h2>
            <input placeholder="Enter token (e.g. T-101)" value={lookup} onChange={(e) => setLookup(e.target.value)} />
            {found ? (
              <div className="alert info" style={{ marginBottom: 0 }}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <MiniQr code={found.token} />
                  {!found.checkedIn ? (
                    <button className="sm ok" onClick={() => setQueue((q) => q.map((r) => (r.id === found.id ? { ...r, checkedIn: true } : r)))}>Simulate QR Check-In</button>
                  ) : <Badge text="Checked In" tone="ok" />}
                </div>
                <div style={{ marginTop: 6 }}><strong>{found.name}</strong> | {found.status} | {L.wait}: <strong>{found.eta === "-" ? "N/A" : `${found.eta} min`}</strong></div>
              </div>
            ) : <span className="muted">Enter a token to view live queue position, QR code, and check-in button.</span>}
          </div>
        ) : (
          <div className="card col">
            <h2>Staff Delay Controls (Auto-Updates All ETAs)</h2>
            <div className="row">
              <button className="warn" onClick={() => setDelays({ ...delays, [doctorFilter]: (delays[doctorFilter] || 0) + 10 })}>+10m Delay</button>
              <button onClick={() => setDelays({ ...delays, [doctorFilter]: Math.max(0, (delays[doctorFilter] || 0) - 5) })}>-5m</button>
              <button onClick={() => setDelays({ ...delays, [doctorFilter]: 0 })}>Reset</button>
            </div>
            <span className="muted">Promoting a token to Urgent or shifting delay recalculates every downstream waiting time automatically.</span>
          </div>
        )}
      </div>

      <div className="card tbl-wrap" style={{ marginBottom: 14 }}>
        <h2>{view === "patient" ? "Live Waiting Board" : "Staff Queue Console"} - {DOCTORS.find((d) => d.id === doctorFilter)?.name}</h2>
        <table>
          <thead><tr><th>Token</th><th>Patient</th><th>Priority</th><th>QR</th><th>Pos</th><th>{L.wait}</th><th>Status</th>{view === "staff" && <th>Actions</th>}</tr></thead>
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

      <div className="card"><h2>Peak-Hour Analytics (All Doctors)</h2><BarChart data={peakData} /></div>
    </Shell>
  );
}