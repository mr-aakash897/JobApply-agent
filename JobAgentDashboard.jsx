import { useState, useEffect, useCallback } from "react";

const SAMPLE_JOBS = [
  { id: 1, date: "2026-06-02", platform: "LinkedIn", company: "Infosys", title: "Software Engineer Trainee", location: "Mumbai", salary: "₹3.6 LPA", url: "#", status: "Applied", score: 0.82 },
  { id: 2, date: "2026-06-02", platform: "Naukri", company: "TCS", title: "Python Developer Fresher", location: "Pune", salary: "₹3.2 LPA", url: "#", status: "Pending", score: 0.75 },
  { id: 3, date: "2026-06-02", platform: "Indeed", company: "Wipro", title: "IT Engineer Graduate", location: "Bangalore", salary: "Not Disclosed", url: "#", status: "Interview", score: 0.68 },
  { id: 4, date: "2026-06-01", platform: "Internshala", company: "StartupXYZ", title: "Full Stack Developer", location: "Remote", salary: "₹25k/mo", url: "#", status: "Applied", score: 0.61 },
  { id: 5, date: "2026-06-01", platform: "LinkedIn", company: "Cognizant", title: "Associate Software Engineer", location: "Chennai", salary: "₹4 LPA", url: "#", status: "Rejected", score: 0.55 },
  { id: 6, date: "2026-06-01", platform: "Naukri", company: "HCL Technologies", title: "Junior Developer", location: "Noida", salary: "₹3 LPA", url: "#", status: "Pending", score: 0.48 },
];

const CONFIG_DEFAULT = {
  name: "",
  keywords: "software engineer python fresher",
  location: "Mumbai",
  targetRoles: "software engineer, developer, python developer",
  skills: "python, javascript, react, sql, machine learning",
  platforms: { linkedin: true, naukri: true, indeed: true, internshala: true },
  scheduleTime: "09:00",
  telegramToken: "",
  telegramChatId: "",
  emailFrom: "",
  emailTo: "",
  emailPassword: "",
  autoLog: false,
};

const STATUS_CONFIG = {
  Applied:   { color: "#22c55e", bg: "rgba(34,197,94,0.12)",  icon: "✓" },
  Pending:   { color: "#f59e0b", bg: "rgba(245,158,11,0.12)", icon: "⏳" },
  Interview: { color: "#3b82f6", bg: "rgba(59,130,246,0.12)", icon: "📞" },
  Offer:     { color: "#8b5cf6", bg: "rgba(139,92,246,0.12)", icon: "🎉" },
  Rejected:  { color: "#ef4444", bg: "rgba(239,68,68,0.12)",  icon: "✕" },
};

const PLATFORM_COLORS = {
  LinkedIn: "#0077b5", Naukri: "#ff7555", Indeed: "#003a9b", Internshala: "#3598fe"
};

export default function JobAgentDashboard() {
  const [tab, setTab] = useState("dashboard");
  const [jobs, setJobs] = useState(SAMPLE_JOBS);
  const [config, setConfig] = useState(CONFIG_DEFAULT);
  const [agentRunning, setAgentRunning] = useState(false);
  const [lastRun, setLastRun] = useState(null);
  const [runLog, setRunLog] = useState([]);
  const [filterStatus, setFilterStatus] = useState("All");
  const [filterPlatform, setFilterPlatform] = useState("All");
  const [searchQ, setSearchQ] = useState("");
  const [saved, setSaved] = useState(false);

  const stats = {
    total: jobs.length,
    applied: jobs.filter(j => j.status === "Applied").length,
    interviews: jobs.filter(j => j.status === "Interview").length,
    offers: jobs.filter(j => j.status === "Offer").length,
    rejected: jobs.filter(j => j.status === "Rejected").length,
    pending: jobs.filter(j => j.status === "Pending").length,
  };

  const addLog = (msg, type = "info") => {
    const entry = { time: new Date().toLocaleTimeString(), msg, type };
    setRunLog(prev => [entry, ...prev].slice(0, 50));
  };

  const simulateRun = useCallback(async () => {
    setAgentRunning(true);
    setTab("logs");
    const platforms = Object.entries(config.platforms).filter(([,v]) => v).map(([k]) => k);
    addLog("🚀 Agent started", "success");
    addLog(`🔍 Searching: "${config.keywords}" in ${config.location}`, "info");
    for (const p of platforms) {
      await new Promise(r => setTimeout(r, 900 + Math.random() * 600));
      const found = Math.floor(Math.random() * 8) + 3;
      addLog(`✓ ${p.charAt(0).toUpperCase() + p.slice(1)}: found ${found} jobs`, "success");
    }
    await new Promise(r => setTimeout(r, 700));
    addLog("📊 Scoring relevance & deduplicating...", "info");
    await new Promise(r => setTimeout(r, 800));
    const newCount = Math.floor(Math.random() * 5) + 3;
    addLog(`📝 Logging ${newCount} new jobs to Excel...`, "info");
    await new Promise(r => setTimeout(r, 600));
    addLog("📬 Sending Telegram/Email digest...", "info");
    await new Promise(r => setTimeout(r, 500));
    addLog(`✅ Done! ${newCount} new jobs added.`, "success");

    const newJobs = Array.from({ length: newCount }, (_, i) => ({
      id: Date.now() + i,
      date: new Date().toISOString().split("T")[0],
      platform: platforms[i % platforms.length].charAt(0).toUpperCase() + platforms[i % platforms.length].slice(1),
      company: ["Infosys", "TCS", "Wipro", "HCL", "Tech Mahindra", "Capgemini"][Math.floor(Math.random() * 6)],
      title: config.keywords.split(" ").slice(0, 3).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" "),
      location: config.location,
      salary: "Not Disclosed",
      url: "#",
      status: "Pending",
      score: Math.round((Math.random() * 0.5 + 0.3) * 100) / 100,
    }));
    setJobs(prev => [...newJobs, ...prev]);
    setLastRun(new Date().toLocaleString());
    setAgentRunning(false);
  }, [config]);

  const updateStatus = (id, status) => {
    setJobs(prev => prev.map(j => j.id === id ? { ...j, status } : j));
  };

  const filtered = jobs.filter(j => {
    if (filterStatus !== "All" && j.status !== filterStatus) return false;
    if (filterPlatform !== "All" && j.platform !== filterPlatform) return false;
    if (searchQ && !`${j.title} ${j.company}`.toLowerCase().includes(searchQ.toLowerCase())) return false;
    return true;
  });

  const saveConfig = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    addLog("⚙️ Profile saved locally; secrets belong in .env", "success");
  };

  const s = (color) => ({ color });

  return (
    <div style={{ minHeight: "100vh", background: "#0d1117", fontFamily: "'IBM Plex Mono', monospace", color: "#e6edf3" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@300;400;500;600&family=Space+Grotesk:wght@400;500;600;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 6px; } ::-webkit-scrollbar-track { background: #161b22; } ::-webkit-scrollbar-thumb { background: #30363d; border-radius: 3px; }
        input, select { background: #161b22 !important; color: #e6edf3 !important; border: 1px solid #30363d !important; border-radius: 6px; padding: 8px 12px; font-family: inherit; font-size: 13px; outline: none; width: 100%; }
        input:focus, select:focus { border-color: #58a6ff !important; }
        input[type=checkbox] { width: auto !important; accent-color: #58a6ff; }
        label { font-size: 12px; color: #8b949e; display: block; margin-bottom: 4px; }
        .stat-card:hover { transform: translateY(-2px); }
        .job-row:hover { background: rgba(255,255,255,0.03) !important; }
        .tab-btn { transition: all 0.2s; }
        .tab-btn:hover { color: #e6edf3 !important; }
        .run-btn:hover { filter: brightness(1.1); transform: scale(1.02); }
        .run-btn:active { transform: scale(0.98); }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fadeIn { from{opacity:0;transform:translateY(4px)} to{opacity:1;transform:none} }
      `}</style>

      {/* Header */}
      <div style={{ borderBottom: "1px solid #21262d", padding: "0 24px", display: "flex", alignItems: "center", gap: 16, height: 56, background: "#161b22" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 32, height: 32, borderRadius: 8, background: "linear-gradient(135deg,#58a6ff,#3fb950)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>⚡</div>
          <div>
            <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 15, color: "#e6edf3" }}>JobAgent</div>
            <div style={{ fontSize: 10, color: "#8b949e" }}>Auto Apply • Track • Notify</div>
          </div>
        </div>
        <div style={{ flex: 1 }} />
        {lastRun && <div style={{ fontSize: 11, color: "#8b949e" }}>Last run: {lastRun}</div>}
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: agentRunning ? "#f0883e" : "#3fb950", animation: agentRunning ? "pulse 1s infinite" : "none" }} />
          <span style={{ fontSize: 12, color: agentRunning ? "#f0883e" : "#3fb950" }}>{agentRunning ? "Running" : "Idle"}</span>
        </div>
        <button className="run-btn" onClick={simulateRun} disabled={agentRunning} style={{ background: agentRunning ? "#21262d" : "linear-gradient(135deg,#238636,#2ea043)", border: "none", borderRadius: 8, padding: "8px 18px", color: agentRunning ? "#8b949e" : "#fff", fontFamily: "inherit", fontSize: 13, fontWeight: 600, cursor: agentRunning ? "not-allowed" : "pointer", display: "flex", alignItems: "center", gap: 6, transition: "all 0.2s" }}>
          {agentRunning ? <span style={{ width: 12, height: 12, border: "2px solid #8b949e", borderTopColor: "transparent", borderRadius: "50%", display: "inline-block", animation: "spin 0.8s linear infinite" }} /> : "▶"} {agentRunning ? "Running..." : "Run Now"}
        </button>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: 2, padding: "0 24px", borderBottom: "1px solid #21262d", background: "#161b22" }}>
        {[["dashboard","📊 Dashboard"],["tracker","📋 Tracker"],["config","⚙️ Config"],["logs","🔍 Logs"]].map(([id, label]) => (
          <button key={id} className="tab-btn" onClick={() => setTab(id)} style={{ background: "none", border: "none", padding: "12px 16px", color: tab === id ? "#58a6ff" : "#8b949e", fontFamily: "inherit", fontSize: 13, cursor: "pointer", borderBottom: tab === id ? "2px solid #58a6ff" : "2px solid transparent", fontWeight: tab === id ? 600 : 400 }}>{label}</button>
        ))}
      </div>

      <div style={{ padding: "24px", maxWidth: 1200, margin: "0 auto" }}>

        {/* ── DASHBOARD ── */}
        {tab === "dashboard" && (
          <div style={{ animation: "fadeIn 0.3s" }}>
            {/* Stat cards */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(160px,1fr))", gap: 12, marginBottom: 24 }}>
              {[
                { label: "Total Jobs", value: stats.total, color: "#58a6ff", icon: "📁" },
                { label: "Applied", value: stats.applied, color: "#3fb950", icon: "✓" },
                { label: "Interviews", value: stats.interviews, color: "#58a6ff", icon: "📞" },
                { label: "Offers", value: stats.offers, color: "#8957e5", icon: "🎉" },
                { label: "Pending", value: stats.pending, color: "#f0883e", icon: "⏳" },
                { label: "Rejected", value: stats.rejected, color: "#f85149", icon: "✕" },
              ].map(({ label, value, color, icon }) => (
                <div key={label} className="stat-card" style={{ background: "#161b22", border: "1px solid #21262d", borderRadius: 12, padding: "16px 18px", transition: "transform 0.2s" }}>
                  <div style={{ fontSize: 20, marginBottom: 8 }}>{icon}</div>
                  <div style={{ fontSize: 28, fontWeight: 700, color, fontFamily: "'Space Grotesk',sans-serif" }}>{value}</div>
                  <div style={{ fontSize: 12, color: "#8b949e", marginTop: 2 }}>{label}</div>
                </div>
              ))}
            </div>

            {/* Progress bar */}
            <div style={{ background: "#161b22", border: "1px solid #21262d", borderRadius: 12, padding: 20, marginBottom: 20 }}>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12, color: "#e6edf3" }}>Application Funnel</div>
              <div style={{ display: "flex", height: 24, borderRadius: 6, overflow: "hidden", gap: 2 }}>
                {[["Applied", "#3fb950"], ["Interview", "#58a6ff"], ["Offer", "#8957e5"], ["Rejected", "#f85149"], ["Pending", "#f0883e"]].map(([status, color]) => {
                  const count = jobs.filter(j => j.status === status).length;
                  const pct = stats.total ? (count / stats.total) * 100 : 0;
                  return pct > 0 ? <div key={status} style={{ flex: pct, background: color, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, color: "#fff", fontWeight: 600, minWidth: 30, transition: "flex 0.5s" }}>{Math.round(pct)}%</div> : null;
                })}
              </div>
              <div style={{ display: "flex", gap: 16, marginTop: 10, flexWrap: "wrap" }}>
                {[["Applied", "#3fb950"], ["Interview", "#58a6ff"], ["Offer", "#8957e5"], ["Rejected", "#f85149"], ["Pending", "#f0883e"]].map(([s, c]) => (
                  <div key={s} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, color: "#8b949e" }}>
                    <div style={{ width: 8, height: 8, borderRadius: 2, background: c }} /> {s}
                  </div>
                ))}
              </div>
            </div>

            {/* Platform breakdown */}
            <div style={{ background: "#161b22", border: "1px solid #21262d", borderRadius: 12, padding: 20 }}>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 14, color: "#e6edf3" }}>Platform Breakdown</div>
              {["LinkedIn","Naukri","Indeed","Internshala"].map(p => {
                const count = jobs.filter(j => j.platform === p).length;
                const pct = stats.total ? (count / stats.total) * 100 : 0;
                return (
                  <div key={p} style={{ marginBottom: 12 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 5 }}>
                      <span style={{ color: PLATFORM_COLORS[p] || "#8b949e", fontWeight: 600 }}>{p}</span>
                      <span style={{ color: "#8b949e" }}>{count} jobs</span>
                    </div>
                    <div style={{ height: 6, background: "#21262d", borderRadius: 3, overflow: "hidden" }}>
                      <div style={{ height: "100%", width: `${pct}%`, background: PLATFORM_COLORS[p] || "#58a6ff", borderRadius: 3, transition: "width 0.5s" }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── TRACKER ── */}
        {tab === "tracker" && (
          <div style={{ animation: "fadeIn 0.3s" }}>
            {/* Filters */}
            <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
              <input placeholder="🔍 Search company or title..." value={searchQ} onChange={e => setSearchQ(e.target.value)} style={{ flex: "1 1 200px", maxWidth: 300 }} />
              <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ flex: "0 1 140px" }}>
                {["All","Applied","Pending","Interview","Offer","Rejected"].map(s => <option key={s}>{s}</option>)}
              </select>
              <select value={filterPlatform} onChange={e => setFilterPlatform(e.target.value)} style={{ flex: "0 1 140px" }}>
                {["All","LinkedIn","Naukri","Indeed","Internshala"].map(p => <option key={p}>{p}</option>)}
              </select>
              <div style={{ display: "flex", alignItems: "center", fontSize: 12, color: "#8b949e" }}>{filtered.length} results</div>
            </div>

            {/* Table */}
            <div style={{ background: "#161b22", border: "1px solid #21262d", borderRadius: 12, overflow: "hidden" }}>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: "#21262d" }}>
                      {["Date","Platform","Company","Title","Location","Salary","Score","Status","Actions"].map(h => (
                        <th key={h} style={{ padding: "10px 14px", textAlign: "left", color: "#8b949e", fontWeight: 600, fontSize: 11, whiteSpace: "nowrap" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.length === 0 ? (
                      <tr><td colSpan={9} style={{ padding: 40, textAlign: "center", color: "#8b949e" }}>No jobs found. Run the agent to fetch jobs.</td></tr>
                    ) : filtered.map((job, i) => {
                      const sc = STATUS_CONFIG[job.status] || STATUS_CONFIG.Pending;
                      return (
                        <tr key={job.id} className="job-row" style={{ borderTop: "1px solid #21262d", background: i % 2 === 0 ? "transparent" : "rgba(255,255,255,0.01)", transition: "background 0.15s" }}>
                          <td style={{ padding: "10px 14px", color: "#8b949e", whiteSpace: "nowrap" }}>{job.date}</td>
                          <td style={{ padding: "10px 14px" }}>
                            <span style={{ background: `${PLATFORM_COLORS[job.platform]}22`, color: PLATFORM_COLORS[job.platform] || "#8b949e", padding: "2px 8px", borderRadius: 4, fontSize: 11, fontWeight: 600 }}>{job.platform}</span>
                          </td>
                          <td style={{ padding: "10px 14px", fontWeight: 600, color: "#e6edf3" }}>{job.company}</td>
                          <td style={{ padding: "10px 14px", color: "#cdd9e5", maxWidth: 200 }}>{job.title}</td>
                          <td style={{ padding: "10px 14px", color: "#8b949e", whiteSpace: "nowrap" }}>{job.location}</td>
                          <td style={{ padding: "10px 14px", color: "#3fb950", whiteSpace: "nowrap" }}>{job.salary}</td>
                          <td style={{ padding: "10px 14px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                              <div style={{ height: 4, width: 48, background: "#21262d", borderRadius: 2, overflow: "hidden" }}>
                                <div style={{ height: "100%", width: `${job.score * 100}%`, background: job.score > 0.6 ? "#3fb950" : job.score > 0.4 ? "#f0883e" : "#f85149", borderRadius: 2 }} />
                              </div>
                              <span style={{ fontSize: 11, color: "#8b949e" }}>{Math.round(job.score * 100)}%</span>
                            </div>
                          </td>
                          <td style={{ padding: "10px 14px" }}>
                            <span style={{ background: sc.bg, color: sc.color, padding: "3px 10px", borderRadius: 20, fontSize: 11, fontWeight: 600, whiteSpace: "nowrap" }}>{sc.icon} {job.status}</span>
                          </td>
                          <td style={{ padding: "10px 14px" }}>
                            <select value={job.status} onChange={e => updateStatus(job.id, e.target.value)} style={{ fontSize: 11, padding: "4px 8px", width: "auto", minWidth: 100 }}>
                              {["Pending","Applied","Interview","Offer","Rejected"].map(s => <option key={s}>{s}</option>)}
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ── CONFIG ── */}
        {tab === "config" && (
          <div style={{ animation: "fadeIn 0.3s", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
            {/* Profile */}
            <div style={{ background: "#161b22", border: "1px solid #21262d", borderRadius: 12, padding: 20 }}>
              <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 16, color: "#e6edf3", display: "flex", alignItems: "center", gap: 8 }}>👤 Profile</div>
              {[["name","Your Name","text"],["keywords","e.g. python developer fresher","text"],["location","e.g. Mumbai","text"],["targetRoles","e.g. software engineer, developer","text"],["skills","e.g. python, react, sql","text"]].map(([key, ph, type]) => (
                <div key={key} style={{ marginBottom: 14 }}>
                  <label>{key.replace(/([A-Z])/g," $1").replace(/^./,c=>c.toUpperCase())}</label>
                  <input type={type} placeholder={ph} value={config[key]} onChange={e => setConfig(c => ({...c,[key]:e.target.value}))} />
                </div>
              ))}
            </div>

            {/* Platforms & Schedule */}
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              <div style={{ background: "#161b22", border: "1px solid #21262d", borderRadius: 12, padding: 20 }}>
                <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 16, color: "#e6edf3" }}>🌐 Platforms</div>
                {Object.keys(config.platforms).map(p => (
                  <div key={p} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
                    <input type="checkbox" id={p} checked={config.platforms[p]} onChange={e => setConfig(c => ({...c,platforms:{...c.platforms,[p]:e.target.checked}}))} />
                    <label htmlFor={p} style={{ margin: 0, color: PLATFORM_COLORS[p.charAt(0).toUpperCase()+p.slice(1)] || "#e6edf3", cursor: "pointer", fontWeight: 600 }}>{p.charAt(0).toUpperCase()+p.slice(1)}</label>
                  </div>
                ))}
                <div style={{ marginTop: 16 }}>
                  <label>Daily Run Time</label>
                  <input type="time" value={config.scheduleTime} onChange={e => setConfig(c => ({...c,scheduleTime:e.target.value}))} />
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 12 }}>
                  <input type="checkbox" id="autoLog" checked={config.autoLog} onChange={e => setConfig(c => ({...c,autoLog:e.target.checked}))} />
                  <label htmlFor="autoLog" style={{ margin: 0, cursor: "pointer" }}>Auto-mark as Applied</label>
                </div>
              </div>

              {/* Notifications */}
              <div style={{ background: "#161b22", border: "1px solid #21262d", borderRadius: 12, padding: 20 }}>
                <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 16, color: "#e6edf3" }}>📬 Notifications</div>
                <div style={{ fontSize: 11, color: "#8b949e", marginBottom: 14 }}>Secrets are loaded from .env in the Python app.</div>
                <div style={{ marginBottom: 12 }}>
                  <label>Telegram Bot Token</label>
                  <input placeholder="1234567890:ABC..." value={config.telegramToken} onChange={e => setConfig(c => ({...c,telegramToken:e.target.value}))} />
                </div>
                <div style={{ marginBottom: 12 }}>
                  <label>Telegram Chat ID</label>
                  <input placeholder="Your chat ID" value={config.telegramChatId} onChange={e => setConfig(c => ({...c,telegramChatId:e.target.value}))} />
                </div>
                <div style={{ borderTop: "1px solid #21262d", paddingTop: 12, marginTop: 4 }}>
                  <label>Gmail (From)</label>
                  <input placeholder="yourmail@gmail.com" value={config.emailFrom} onChange={e => setConfig(c => ({...c,emailFrom:e.target.value}))} style={{ marginBottom: 10 }} />
                  <label>Gmail App Password</label>
                  <input type="password" placeholder="App password" value={config.emailPassword} onChange={e => setConfig(c => ({...c,emailPassword:e.target.value}))} style={{ marginBottom: 10 }} />
                  <label>Notify To</label>
                  <input placeholder="notify@email.com" value={config.emailTo} onChange={e => setConfig(c => ({...c,emailTo:e.target.value}))} />
                </div>
              </div>
            </div>

            {/* Save */}
            <div style={{ gridColumn: "1/-1", display: "flex", gap: 10 }}>
              <button onClick={saveConfig} style={{ background: saved ? "#238636" : "#1f6feb", border: "none", borderRadius: 8, padding: "10px 24px", color: "#fff", fontFamily: "inherit", fontSize: 13, fontWeight: 600, cursor: "pointer", transition: "background 0.3s" }}>
                {saved ? "✓ Saved!" : "💾 Save Config"}
              </button>
              <div style={{ fontSize: 11, color: "#8b949e", display: "flex", alignItems: "center" }}>Config stays local; notification secrets belong in .env.</div>
            </div>
          </div>
        )}

        {/* ── LOGS ── */}
        {tab === "logs" && (
          <div style={{ animation: "fadeIn 0.3s" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#e6edf3" }}>Agent Run Logs</div>
              <button onClick={() => setRunLog([])} style={{ background: "none", border: "1px solid #30363d", borderRadius: 6, padding: "4px 12px", color: "#8b949e", fontFamily: "inherit", fontSize: 12, cursor: "pointer" }}>Clear</button>
            </div>
            <div style={{ background: "#0d1117", border: "1px solid #21262d", borderRadius: 12, padding: 20, minHeight: 400, fontFamily: "monospace", fontSize: 13 }}>
              {runLog.length === 0 ? (
                <div style={{ color: "#8b949e", textAlign: "center", paddingTop: 60 }}>No logs yet. Click "Run Now" to start the agent.</div>
              ) : runLog.map((entry, i) => (
                <div key={i} style={{ marginBottom: 8, animation: "fadeIn 0.2s", display: "flex", gap: 12 }}>
                  <span style={{ color: "#8b949e", whiteSpace: "nowrap" }}>[{entry.time}]</span>
                  <span style={{ color: entry.type === "success" ? "#3fb950" : entry.type === "error" ? "#f85149" : "#58a6ff" }}>{entry.msg}</span>
                </div>
              ))}
            </div>

            {/* How to run */}
            <div style={{ background: "#161b22", border: "1px solid #21262d", borderRadius: 12, padding: 20, marginTop: 20 }}>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 12, color: "#e6edf3" }}>🚀 How to Run Locally</div>
              {[
                ["1. Install deps", "pip install -r requirements.txt"],
                ["2. Configure profile", "Edit config.json with your profile & run settings"],
                ["3. Configure secrets", "Copy .env.example to .env and fill Telegram/Email values"],
                ["4. Run once", "python job_agent.py"],
                ["5. Schedule daily", "python scheduler.py"],
              ].map(([label, cmd]) => (
                <div key={label} style={{ marginBottom: 10 }}>
                  <div style={{ fontSize: 11, color: "#8b949e", marginBottom: 4 }}>{label}</div>
                  <div style={{ background: "#0d1117", border: "1px solid #30363d", borderRadius: 6, padding: "8px 12px", color: "#3fb950", fontSize: 12 }}>{cmd}</div>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
