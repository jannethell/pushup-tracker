import { useState, useEffect } from "react";

const STORAGE_KEY = "pushup_75_challenge";
const TOTAL_DAYS = 75;

function loadData() {
  try {
    const raw = window.localStorage?.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { log: {}, startDate: null };
}

function saveData(data) {
  try {
    window.localStorage?.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {}
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function getDayNumber(startDate) {
  if (!startDate) return 1;
  const start = new Date(startDate);
  const now = new Date();
  const diff = Math.floor((now - start) / 86400000) + 1;
  return Math.min(Math.max(diff, 1), TOTAL_DAYS);
}

function formatDate(dateStr) {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function PushupTracker() {
  const [data, setData] = useState(() => loadData());
  const [inputVal, setInputVal] = useState("");
  const [animating, setAnimating] = useState(false);
  const [justLogged, setJustLogged] = useState(false);
  const [view, setView] = useState("today"); // today | history
  const [editingToday, setEditingToday] = useState(false);
  const [editVal, setEditVal] = useState("");
  const [undoStack, setUndoStack] = useState([]); // stack of previous log states

  const todayStr = today();
  const startDate = data.startDate || todayStr;
  const currentDay = getDayNumber(startDate);
  const todayLogged = data.log[todayStr] != null;
  const todayCount = data.log[todayStr] || 0;

  const totalReps = Object.values(data.log).reduce((s, v) => s + v, 0);
  const daysCompleted = Object.keys(data.log).length;
  const streak = (() => {
    let s = 0;
    let d = new Date();
    while (true) {
      const k = d.toISOString().slice(0, 10);
      if (data.log[k] != null) { s++; d.setDate(d.getDate() - 1); }
      else break;
    }
    return s;
  })();

  function applyLog(newData) {
    setUndoStack(prev => [...prev.slice(-9), data.log]); // keep last 10
    setData(newData);
    saveData(newData);
  }

  function handleUndo() {
    if (undoStack.length === 0) return;
    const prevLog = undoStack[undoStack.length - 1];
    const newData = { ...data, log: prevLog };
    setUndoStack(prev => prev.slice(0, -1));
    setData(newData);
    saveData(newData);
  }

  function handleLog() {
    const val = parseInt(inputVal, 10);
    if (!val || val <= 0) return;
    const newData = {
      ...data,
      startDate: data.startDate || todayStr,
      log: { ...data.log, [todayStr]: (data.log[todayStr] || 0) + val }
    };
    applyLog(newData);
    setInputVal("");
    setAnimating(true);
    setJustLogged(true);
    setTimeout(() => setAnimating(false), 600);
    setTimeout(() => setJustLogged(false), 2000);
  }

  function handleEditSave() {
    const val = parseInt(editVal, 10);
    if (isNaN(val) || val < 0) { setEditingToday(false); return; }
    const newLog = { ...data.log };
    if (val === 0) delete newLog[todayStr];
    else newLog[todayStr] = val;
    applyLog({ ...data, log: newLog });
    setEditingToday(false);
  }

  function handleReset() {
    if (!window.confirm("Reset all challenge data? This cannot be undone.")) return;
    const newData = { log: {}, startDate: null };
    setData(newData);
    saveData(newData);
  }

  function handleKeyDown(e) {
    if (e.key === "Enter") handleLog();
  }

  const progressPct = Math.min((daysCompleted / TOTAL_DAYS) * 100, 100);

  // Build grid for 75 days
  const gridDays = [];
  for (let i = 0; i < TOTAL_DAYS; i++) {
    if (!data.startDate) {
      gridDays.push({ day: i + 1, date: null, reps: null, future: i > 0, today: i === 0 });
    } else {
      const d = new Date(data.startDate + "T00:00:00");
      d.setDate(d.getDate() + i);
      const k = d.toISOString().slice(0, 10);
      const now = new Date(); now.setHours(0,0,0,0);
      const isToday = k === todayStr;
      const isPast = d < now;
      gridDays.push({ day: i + 1, date: k, reps: data.log[k] ?? null, future: !isPast && !isToday, today: isToday });
    }
  }

  const historyEntries = Object.entries(data.log)
    .sort(([a], [b]) => b.localeCompare(a));

  return (
    <div style={{
      minHeight: "100vh",
      background: "#0a0a0b",
      color: "#f0ede8",
      fontFamily: "'DM Sans', 'Helvetica Neue', sans-serif",
      padding: "0",
      overflowX: "hidden",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&family=Barlow+Condensed:wght@700;900&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::selection { background: #e8ff47; color: #0a0a0b; }
        input[type=number]::-webkit-outer-spin-button,
        input[type=number]::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
        input[type=number] { -moz-appearance: textfield; }

        .pulse-ring {
          animation: pulse-ring 0.6s ease-out;
        }
        @keyframes pulse-ring {
          0% { box-shadow: 0 0 0 0 rgba(232,255,71,0.5); }
          100% { box-shadow: 0 0 0 24px rgba(232,255,71,0); }
        }

        .pop-in {
          animation: pop-in 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        }
        @keyframes pop-in {
          0% { transform: scale(0.85); opacity: 0; }
          100% { transform: scale(1); opacity: 1; }
        }

        .fade-up {
          animation: fade-up 0.5s ease forwards;
        }
        @keyframes fade-up {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .grid-cell {
          transition: transform 0.15s ease, background 0.15s;
        }
        .grid-cell:hover { transform: scale(1.15); z-index: 10; }

        .tab-btn {
          background: none; border: none; cursor: pointer;
          padding: 8px 20px;
          font-family: 'Barlow Condensed', sans-serif;
          font-size: 15px; letter-spacing: 1.5px; text-transform: uppercase;
          color: #555; transition: color 0.2s;
          border-bottom: 2px solid transparent;
        }
        .tab-btn.active { color: #e8ff47; border-bottom: 2px solid #e8ff47; }
        .tab-btn:hover { color: #e8ff47; }

        .log-btn {
          background: #e8ff47; color: #0a0a0b;
          border: none; cursor: pointer;
          font-family: 'Barlow Condensed', sans-serif;
          font-size: 20px; font-weight: 900; letter-spacing: 2px;
          padding: 14px 32px; border-radius: 6px;
          transition: transform 0.1s, background 0.15s;
          text-transform: uppercase;
        }
        .log-btn:hover { background: #f5ff80; transform: translateY(-2px); }
        .log-btn:active { transform: translateY(0); }
        .log-btn:disabled { background: #2a2a2a; color: #444; cursor: default; transform: none; }
      `}</style>

      {/* Header */}
      <div style={{ borderBottom: "1px solid #1e1e1e", padding: "20px 24px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 13, letterSpacing: 4, color: "#e8ff47", textTransform: "uppercase", marginBottom: 2 }}>75 Day Challenge</div>
          <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 32, fontWeight: 900, letterSpacing: 1, lineHeight: 1 }}>PUSH UPS</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 48, fontWeight: 900, color: "#e8ff47", lineHeight: 1 }}>{currentDay}</div>
          <div style={{ fontSize: 12, color: "#555", letterSpacing: 2, textTransform: "uppercase" }}>/ {TOTAL_DAYS} days</div>
        </div>
      </div>

      {/* Stats row */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", borderBottom: "1px solid #1e1e1e" }}>
        {[
          { label: "Total Reps", value: totalReps.toLocaleString() },
          { label: "Days Done", value: `${daysCompleted} / ${TOTAL_DAYS}` },
          { label: "Streak", value: `${streak}🔥` },
        ].map((stat, i) => (
          <div key={i} style={{
            padding: "18px 20px",
            borderRight: i < 2 ? "1px solid #1e1e1e" : "none",
            textAlign: "center"
          }}>
            <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 28, fontWeight: 700, color: "#f0ede8" }}>{stat.value}</div>
            <div style={{ fontSize: 11, color: "#555", letterSpacing: 2, textTransform: "uppercase", marginTop: 2 }}>{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Progress bar */}
      <div style={{ height: 3, background: "#1a1a1a" }}>
        <div style={{ height: "100%", background: "#e8ff47", width: `${progressPct}%`, transition: "width 0.5s ease" }} />
      </div>

      {/* Tab nav */}
      <div style={{ display: "flex", borderBottom: "1px solid #1e1e1e", paddingLeft: 16 }}>
        <button className={`tab-btn${view === "today" ? " active" : ""}`} onClick={() => setView("today")}>Today</button>
        <button className={`tab-btn${view === "history" ? " active" : ""}`} onClick={() => setView("history")}>History</button>
        <button className={`tab-btn${view === "grid" ? " active" : ""}`} onClick={() => setView("grid")}>75 Grid</button>
      </div>

      {/* TODAY VIEW */}
      {view === "today" && (
        <div style={{ padding: "32px 24px", maxWidth: 480 }}>
          <div style={{ marginBottom: 8, fontSize: 12, color: "#555", letterSpacing: 3, textTransform: "uppercase" }}>
            {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
          </div>

          {/* Big rep counter */}
          <div className={animating ? "pulse-ring" : ""} style={{
            background: "#111",
            border: "1px solid #222",
            borderRadius: 12,
            padding: "28px 24px 20px",
            marginBottom: 24,
            textAlign: "center",
            transition: "border-color 0.3s",
            borderColor: todayLogged ? "#e8ff47" : "#222",
            position: "relative",
          }}>
            {editingToday ? (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
                <div style={{ fontSize: 12, color: "#666", letterSpacing: 3, textTransform: "uppercase" }}>Set total to</div>
                <input
                  type="number"
                  min="0"
                  autoFocus
                  value={editVal}
                  onChange={e => setEditVal(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter") handleEditSave(); if (e.key === "Escape") setEditingToday(false); }}
                  style={{
                    background: "#0a0a0b", border: "1px solid #e8ff47",
                    borderRadius: 6, color: "#e8ff47",
                    fontFamily: "'Barlow Condensed', sans-serif",
                    fontSize: 52, fontWeight: 900,
                    padding: "8px 16px", outline: "none",
                    textAlign: "center", width: 160,
                  }}
                />
                <div style={{ display: "flex", gap: 10 }}>
                  <button onClick={handleEditSave} style={{
                    background: "#e8ff47", color: "#0a0a0b", border: "none", cursor: "pointer",
                    fontFamily: "'Barlow Condensed', sans-serif", fontSize: 14, fontWeight: 900,
                    letterSpacing: 2, padding: "8px 20px", borderRadius: 5, textTransform: "uppercase",
                  }}>Save</button>
                  <button onClick={() => setEditingToday(false)} style={{
                    background: "#1a1a1a", color: "#666", border: "1px solid #2a2a2a", cursor: "pointer",
                    fontFamily: "'Barlow Condensed', sans-serif", fontSize: 14, fontWeight: 700,
                    letterSpacing: 2, padding: "8px 20px", borderRadius: 5, textTransform: "uppercase",
                  }}>Cancel</button>
                </div>
                <div style={{ fontSize: 11, color: "#444", letterSpacing: 1 }}>Set to 0 to clear today's entry</div>
              </div>
            ) : (
              <>
                <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 88, fontWeight: 900, lineHeight: 1, color: todayLogged ? "#e8ff47" : "#333" }}>
                  {todayCount}
                </div>
                <div style={{ fontSize: 12, color: "#555", letterSpacing: 3, textTransform: "uppercase", marginTop: 4 }}>reps today</div>
                {justLogged && (
                  <div className="fade-up" style={{ marginTop: 10, fontSize: 13, color: "#e8ff47", letterSpacing: 1 }}>
                    ✓ Logged!
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "center", gap: 10, marginTop: 14 }}>
                  <button
                    onClick={() => { setEditVal(String(todayCount)); setEditingToday(true); }}
                    style={{
                      background: "none", border: "1px solid #2a2a2a", color: "#555",
                      borderRadius: 5, padding: "5px 14px", cursor: "pointer",
                      fontFamily: "'Barlow Condensed', sans-serif", fontSize: 12,
                      letterSpacing: 2, textTransform: "uppercase", transition: "all 0.15s",
                    }}
                    onMouseEnter={e => { e.target.style.borderColor = "#e8ff47"; e.target.style.color = "#e8ff47"; }}
                    onMouseLeave={e => { e.target.style.borderColor = "#2a2a2a"; e.target.style.color = "#555"; }}
                  >✏ Edit</button>
                  {undoStack.length > 0 && (
                    <button
                      onClick={handleUndo}
                      style={{
                        background: "none", border: "1px solid #2a2a2a", color: "#555",
                        borderRadius: 5, padding: "5px 14px", cursor: "pointer",
                        fontFamily: "'Barlow Condensed', sans-serif", fontSize: 12,
                        letterSpacing: 2, textTransform: "uppercase", transition: "all 0.15s",
                      }}
                      onMouseEnter={e => { e.target.style.borderColor = "#ff6b6b"; e.target.style.color = "#ff6b6b"; }}
                      onMouseLeave={e => { e.target.style.borderColor = "#2a2a2a"; e.target.style.color = "#555"; }}
                    >↩ Undo</button>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Input */}
          <div style={{ display: "flex", gap: 10, marginBottom: 12 }}>
            <input
              type="number"
              min="1"
              placeholder="Reps"
              value={inputVal}
              onChange={e => setInputVal(e.target.value)}
              onKeyDown={handleKeyDown}
              style={{
                flex: 1,
                background: "#111",
                border: "1px solid #2a2a2a",
                borderRadius: 6,
                color: "#f0ede8",
                fontFamily: "'Barlow Condensed', sans-serif",
                fontSize: 24,
                fontWeight: 700,
                padding: "12px 16px",
                outline: "none",
                textAlign: "center",
              }}
            />
            <button className="log-btn" onClick={handleLog} disabled={!inputVal || parseInt(inputVal) <= 0}>
              Log
            </button>
          </div>

          <p style={{ fontSize: 12, color: "#3a3a3a", textAlign: "center", letterSpacing: 1 }}>
            Multiple sets? Just log each one — they add up.
          </p>

          {/* Quick add */}
          <div style={{ marginTop: 20, display: "flex", gap: 8, flexWrap: "wrap" }}>
            {[10, 20, 25, 30, 50].map(n => (
              <button
                key={n}
                onClick={() => {
                  const newData = {
                    ...data,
                    startDate: data.startDate || todayStr,
                    log: { ...data.log, [todayStr]: (data.log[todayStr] || 0) + n }
                  };
                  applyLog(newData);
                  setAnimating(true);
                  setJustLogged(true);
                  setTimeout(() => setAnimating(false), 600);
                  setTimeout(() => setJustLogged(false), 2000);
                }}
                style={{
                  background: "#161616", border: "1px solid #2a2a2a",
                  color: "#888", borderRadius: 6, padding: "8px 16px",
                  fontFamily: "'Barlow Condensed', sans-serif",
                  fontSize: 16, fontWeight: 700, cursor: "pointer",
                  transition: "all 0.15s",
                }}
                onMouseEnter={e => { e.target.style.borderColor = "#e8ff47"; e.target.style.color = "#e8ff47"; }}
                onMouseLeave={e => { e.target.style.borderColor = "#2a2a2a"; e.target.style.color = "#888"; }}
              >+{n}</button>
            ))}
          </div>
        </div>
      )}

      {/* HISTORY VIEW */}
      {view === "history" && (
        <div style={{ padding: "24px" }}>
          {historyEntries.length === 0 ? (
            <div style={{ color: "#444", textAlign: "center", paddingTop: 40, fontSize: 14, letterSpacing: 1 }}>No sessions logged yet.</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
              {historyEntries.map(([date, reps], i) => {
                const dayNum = data.startDate ? Math.floor((new Date(date) - new Date(data.startDate)) / 86400000) + 1 : "—";
                return (
                  <div key={date} className="fade-up" style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    padding: "14px 16px",
                    background: date === todayStr ? "#111" : "transparent",
                    borderRadius: 8,
                    borderLeft: date === todayStr ? "2px solid #e8ff47" : "2px solid transparent",
                    animationDelay: `${i * 0.03}s`,
                  }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                      <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 13, color: "#444", width: 40 }}>DAY {dayNum}</div>
                      <div style={{ fontSize: 14, color: "#888" }}>{formatDate(date)}</div>
                    </div>
                    <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 22, fontWeight: 700, color: date === todayStr ? "#e8ff47" : "#f0ede8" }}>
                      {reps} <span style={{ fontSize: 12, color: "#444", fontWeight: 400, letterSpacing: 1 }}>reps</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* GRID VIEW */}
      {view === "grid" && (
        <div style={{ padding: "24px" }}>
          <p style={{ fontSize: 12, color: "#444", letterSpacing: 2, textTransform: "uppercase", marginBottom: 16 }}>
            75-day progress grid
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(36px, 1fr))", gap: 5 }}>
            {gridDays.map(({ day, reps, future, today: isToday }) => {
              let bg = "#161616";
              let border = "#222";
              let color = "#333";
              if (isToday) { border = "#e8ff47"; color = "#e8ff47"; bg = "#111"; }
              if (reps != null && reps > 0) { bg = "#e8ff47"; color = "#0a0a0b"; border = "#e8ff47"; }
              if (future) { bg = "#0e0e0e"; border = "#191919"; }

              return (
                <div
                  key={day}
                  className="grid-cell"
                  title={`Day ${day}${reps != null ? `: ${reps} reps` : isToday ? " — Today" : ""}`}
                  style={{
                    aspectRatio: "1",
                    background: bg,
                    border: `1px solid ${border}`,
                    borderRadius: 4,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontFamily: "'Barlow Condensed', sans-serif",
                    fontSize: 11,
                    fontWeight: 700,
                    color,
                    cursor: "default",
                    position: "relative",
                  }}
                >
                  {reps != null && reps > 0 ? "✓" : day}
                </div>
              );
            })}
          </div>

          <div style={{ marginTop: 20, display: "flex", gap: 16, fontSize: 11, color: "#444", letterSpacing: 1, textTransform: "uppercase" }}>
            {[
              { color: "#e8ff47", label: "Done" },
              { color: "#111", label: "Today", border: "#e8ff47" },
              { color: "#161616", label: "Upcoming" },
            ].map(({ color: c, label, border: b }) => (
              <div key={label} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <div style={{ width: 12, height: 12, background: c, border: `1px solid ${b || c}`, borderRadius: 2 }} />
                {label}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Reset */}
      <div style={{ padding: "16px 24px 40px", borderTop: "1px solid #111", marginTop: 16 }}>
        <button
          onClick={handleReset}
          style={{
            background: "none", border: "none", color: "#2a2a2a",
            fontSize: 11, letterSpacing: 2, textTransform: "uppercase",
            cursor: "pointer", fontFamily: "'DM Sans', sans-serif",
          }}
        >
          Reset challenge
        </button>
      </div>
    </div>
  );
}
