import { useState, useRef, useEffect } from "react";
import axios from "axios";
import html2pdf from "html2pdf.js";

// ─── Constants ───────────────────────────────────────────────────────────────
const SUGGESTIONS = [
  { icon: "🏖️", text: "3-day Goa trip under ₹10,000" },
  { icon: "🏔️", text: "Weekend in Manali for 2 people" },
  { icon: "🌴", text: "5-day Kerala backwaters tour" },
  { icon: "🏰", text: "7-day Rajasthan heritage circuit" },
  { icon: "🗻", text: "Ladakh bike trip in July ₹40,000" },
  { icon: "🌊", text: "Andaman Islands 6-day honeymoon" },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────
const loadSessions = () => {
  try { return JSON.parse(localStorage.getItem("wandrai_sessions") || "[]"); }
  catch { return []; }
};
const saveSessions = (s) => localStorage.setItem("wandrai_sessions", JSON.stringify(s));

const extractTitle = (msgs) => {
  const first = msgs.find((m) => m.role === "user");
  if (!first) return "New trip";
  return first.text.length > 40 ? first.text.slice(0, 40) + "…" : first.text;
};

const formatReply = (text) =>
  text
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/^### (.+)$/gm, '<span class="mh3">$1</span>')
    .replace(/^## (.+)$/gm,  '<span class="mh2">$1</span>')
    .replace(/^# (.+)$/gm,   '<span class="mh1">$1</span>')
    .replace(/^[-•] (.+)$/gm,'<span class="mli">· $1</span>')
    .replace(/\n/g, "<br/>");

const timeAgo = (ts) => {
  const d = Math.floor((Date.now() - ts) / 86400000);
  if (d === 0) return "Today";
  if (d === 1) return "Yesterday";
  if (d < 7)  return `${d} days ago`;
  return new Date(ts).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

const getEmoji = (text = "") => {
  if (/goa/i.test(text))                        return "🏖️";
  if (/manali|himachal|ladakh|leh|spiti/i.test(text)) return "🏔️";
  if (/kerala|backwater|munnar|alleppey/i.test(text)) return "🌴";
  if (/rajasthan|jaipur|udaipur|jodhpur/i.test(text)) return "🏰";
  if (/andaman|island/i.test(text))             return "🌊";
  if (/mysore|coorg|karnataka/i.test(text))     return "🌿";
  return "✈️";
};

// ─── PDF Export Helper ────────────────────────────────────────────────────────
const stripHtmlToLines = (html) => {
  // Convert formatted HTML back to plain readable text for PDF
  return html
    .replace(/<strong>(.*?)<\/strong>/g, "$1")
    .replace(/<span class="mh[123]">(.*?)<\/span>/g, "\n$1\n")
    .replace(/<span class="mli">(.*?)<\/span>/g, "- $1")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
};

const exportToPDF = (messages, tripTitle) => {
  // ✅ get ONLY last bot response
  const lastBotMsg = [...messages].reverse().find(m => m.role === "bot");

  if (!lastBotMsg) {
    alert("No itinerary found!");
    return;
  }

  const element = document.createElement("div");

  element.style.padding = "24px";
  element.style.fontFamily = "Arial, sans-serif";
  element.style.color = "#0f172a";

  const formatBotText = (text) => {
    return text
      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
      .replace(/Day\s*(\d+)/gi, `<h3 style="margin-top:16px;">Day $1</h3>`)
      .replace(/\n/g, "<br/>");
  };

  element.innerHTML = `
    <div style="background:#0f172a;color:white;padding:16px;border-radius:10px;">
      <h2 style="margin:0;">✈ WandrAI Itinerary</h2>
      <p style="font-size:12px;opacity:0.7;">
        ${new Date().toLocaleDateString("en-IN")}
      </p>
    </div>

    <h1 style="margin-top:20px;">${tripTitle}</h1>

    <div style="
      margin-top:16px;
      background:#f8fafc;
      padding:16px;
      border-radius:10px;
      line-height:1.7;
    ">
      ${formatBotText(lastBotMsg.text)}
    </div>
  `;

  html2pdf()
    .set({
      margin: 10,
      filename: `WandrAI_${tripTitle.replace(/[^a-zA-Z0-9]/g, "_")}.pdf`,
      html2canvas: { scale: 2 },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" }
    })
    .from(element)
    .save();
};


// ─── Sub-components ───────────────────────────────────────────────────────────
function TypingIndicator() {
  return (
    <div className="msg-row bot">
      <div className="av bot-av">✈</div>
      <div className="bubble bot-b typing-b">
        <span className="td"/><span className="td"/><span className="td"/>
      </div>
    </div>
  );
}

function CopyButton({ text }) {
  const [done, setDone] = useState(false);
  return (
    <button className={`act-btn ${done ? "act-done" : ""}`} onClick={() => {
      navigator.clipboard.writeText(text);
      setDone(true); setTimeout(() => setDone(false), 2000);
    }}>
      {done ? "✓ Copied" : "📋 Copy"}
    </button>
  );
}

function SaveButton({ messages, onSave }) {
  const [done, setDone] = useState(false);
  return (
    <button className={`act-btn ${done ? "act-done" : ""}`} onClick={() => {
      onSave(messages); setDone(true); setTimeout(() => setDone(false), 2000);
    }}>
      {done ? "✓ Saved" : "🔖 Save trip"}
    </button>
  );
}

// ─── NEW: PDF Download Button ─────────────────────────────────────────────────
function PDFButton({ messages }) {
  const [done, setDone] = useState(false);

  const handleClick = () => {
    const title = extractTitle(messages);
    exportToPDF(messages, title);
    setDone(true);
    setTimeout(() => setDone(false), 2500);
  };

  return (
    <button
      className={`act-btn ${done ? "act-done" : ""}`}
      onClick={handleClick}
      title="Download full itinerary as PDF"
    >
      {done ? "✓ Downloaded" : "📄 Download PDF"}
    </button>
  );
}

function Message({ msg, isLast, messages, onSave }) {
  const isBot = msg.role === "bot";
  return (
    <div className={`msg-row ${isBot ? "bot" : "user"}`}>
      {isBot && <div className="av bot-av">✈</div>}
      <div className="msg-wrap">
        <div
          className={`bubble ${isBot ? "bot-b" : "user-b"}`}
          dangerouslySetInnerHTML={{ __html: isBot ? formatReply(msg.text) : msg.text }}
        />
        {isBot && isLast && (
          <div className="msg-acts">
            <CopyButton text={msg.text} />
            <SaveButton messages={messages} onSave={onSave} />
            {/* ↓ NEW PDF button added here */}
            <PDFButton messages={messages} />
          </div>
        )}
      </div>
      {!isBot && <div className="av user-av">You</div>}
    </div>
  );
}

function Sidebar({ sessions, activeId, onNew, onLoad, onDelete }) {
  const grouped = sessions.reduce((acc, s) => {
    const label = timeAgo(s.id);
    (acc[label] = acc[label] || []).push(s);
    return acc;
  }, {});

  return (
    <aside className="sidebar">
      <div className="sb-brand">
        <div className="sb-logo">✈</div>
        <div>
          <div className="sb-name">WandrAI</div>
          <div className="sb-tag">India Travel Concierge</div>
        </div>
      </div>

      <button className="sb-new" onClick={onNew}>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
        </svg>
        New Trip
      </button>

      <div className="sb-history">
        {sessions.length === 0 ? (
          <div className="sb-empty">
            <div style={{fontSize:32,marginBottom:8}}>🗺️</div>
            <p>Your trips appear here</p>
            <p style={{fontSize:11,opacity:.5,marginTop:4}}>Start planning to save history</p>
          </div>
        ) : (
          Object.entries(grouped).map(([label, items]) => (
            <div key={label} className="sb-group">
              <div className="sb-group-lbl">{label}</div>
              {items.map((s) => (
                <div
                  key={s.id}
                  className={`sb-item ${s.id === activeId ? "sb-item--on" : ""}`}
                  onClick={() => onLoad(s)}
                >
                  <span className="sb-item-ico">{s.emoji || "✈️"}</span>
                  <span className="sb-item-txt">{s.title}</span>
                  <button className="sb-del" onClick={(e) => { e.stopPropagation(); onDelete(s.id); }}>✕</button>
                </div>
              ))}
            </div>
          ))
        )}
      </div>

      <div className="sb-foot">
        <span className="sb-dot"/>
        <span>Groq · LLaMA 3.3 70B</span>
      </div>
    </aside>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [sessions, setSessions] = useState(loadSessions);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput]       = useState("");
  const [loading, setLoading]   = useState(false);
  const bottomRef = useRef(null);
  const inputRef  = useRef(null);
  const taRef     = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const persist = (msgs, sid) => {
    const firstUser = msgs.find(m => m.role === "user")?.text || "";
    const s = {
      id: sid,
      title: extractTitle(msgs),
      emoji: getEmoji(firstUser),
      messages: msgs,
    };
    setSessions(prev => {
      const updated = [s, ...prev.filter(x => x.id !== sid)];
      saveSessions(updated);
      return updated;
    });
  };

  const startNew = () => { setActiveId(null); setMessages([]); setInput(""); inputRef.current?.focus(); };
  const handleLoad = (s) => { setActiveId(s.id); setMessages(s.messages); };
  const handleDelete = (id) => {
    setSessions(prev => { const u = prev.filter(s => s.id !== id); saveSessions(u); return u; });
    if (activeId === id) startNew();
  };
  const handleSaveTrip = (msgs) => {
    const sid = activeId || Date.now();
    if (!activeId) setActiveId(sid);
    persist(msgs, sid);
  };

  const handleDownloadPDF = async () => {
  try {
    const res = await axios.post(
      "http://127.0.0.1:8000/generate-pdf",
      { messages },
      { responseType: "blob" }
    );

    const url = window.URL.createObjectURL(new Blob([res.data]));
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "WandrAI_Itinerary.pdf");
    document.body.appendChild(link);
    link.click();
  } catch (err) {
    console.error("PDF error:", err);
  }
};

  const handleKey = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } };
  const autoResize = (e) => {
    setInput(e.target.value);
    e.target.style.height = "auto";
    e.target.style.height = Math.min(e.target.scrollHeight, 140) + "px";
  };

  const lastBotIdx = messages.reduce((acc, m, i) => m.role === "bot" ? i : acc, -1);

  return (
    <div className="shell">
      <Sidebar sessions={sessions} activeId={activeId} onNew={startNew} onLoad={handleLoad} onDelete={handleDelete} />

      <main className="main">
        <div className="topbar">
          <div className="tb-title">{messages.length > 0 ? extractTitle(messages) : "New Trip"}</div>
          {messages.length > 0 && (
            <button className="tb-new" onClick={startNew}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
              </svg>
              New chat
            </button>
          )}
        </div>

        <div className="chat-area">
          {messages.length === 0 && !loading ? (
            <div className="welcome">
              <div className="w-orb">
                <div className="w-ring r1"/><div className="w-ring r2"/><div className="w-ring r3"/>
                <span className="w-plane">✈</span>
              </div>
              <h1 className="w-title">Where to next?</h1>
              <p className="w-sub">Tell me your destination, budget & travel dates.<br/>I'll build the perfect itinerary — day by day.</p>
              <div className="sugg-grid">
                {SUGGESTIONS.map((s) => (
                  <button key={s.text} className="sugg" onClick={() => send(s.text)}>
                    <span className="sugg-ico">{s.icon}</span>
                    <span className="sugg-txt">{s.text}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="msgs">
              {messages.map((msg, i) => (
                <Message key={i} msg={msg} isLast={i === lastBotIdx} messages={messages} onSave={handleSaveTrip} />
              ))}
              {loading && <TypingIndicator />}
              <div ref={bottomRef} style={{height:8}}/>
            </div>
          )}
        </div>

        <div className="ibar">
          <div className="ibox">
            <textarea
              ref={el => { inputRef.current = el; taRef.current = el; }}
              className="itxt"
              value={input}
              onChange={autoResize}
              onKeyDown={handleKey}
              placeholder="Describe your dream trip…"
              rows={1}
              disabled={loading}
            />
            <button
              className={`isend ${(!input.trim() || loading) ? "isend-off" : ""}`}
              onClick={() => send()}
              disabled={!input.trim() || loading}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13"/>
                <polygon points="22 2 15 22 11 13 2 9 22 2"/>
              </svg>
            </button>
          </div>
          <p className="ihint">Enter to send · Shift+Enter for new line · Powered by Groq</p>
        </div>
      </main>
    </div>
  );
}