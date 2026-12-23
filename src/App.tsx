import { useEffect, useRef, useState } from "react";
import { Bot, BookOpen, GraduationCap, Send, ShieldCheck, Sparkles, Users, Wallet, BarChart3, Settings2, Plus, Menu } from "lucide-react";

type Message = { role: "user" | "assistant"; content: string; agent?: string; approvalRequired?: boolean };
const api = import.meta.env.VITE_API_BASE_URL || "http://localhost:8787";

const suggestions = [
  { icon: BookOpen, title: "إعداد درس", text: "ساعدني في إعداد خطة درس تفاعلية عن..." },
  { icon: Users, title: "شؤون الطلاب", text: "ما أفضل طريقة لإعداد تقرير متابعة الطلاب؟" },
  { icon: Wallet, title: "مساعدة مالية", text: "اشرح لي طريقة إعداد تقرير مالي شهري." },
  { icon: BarChart3, title: "تحليل النتائج", text: "كيف أحلل نتائج الاختبارات وأحدد جوانب التحسين؟" },
];

export default function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [active, setActive] = useState("المساعد العام");
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => bottom.current?.scrollIntoView({ behavior: "smooth" }), [messages, busy]);

  async function send(text = input) {
    const value = text.trim();
    if (!value || busy) return;
    const next = [...messages, { role: "user" as const, content: value }];
    setMessages(next); setInput(""); setBusy(true); setError("");
    try {
      const response = await fetch(`${api}/api/chat`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: value, history: messages.slice(-10).map(({ role, content }) => ({ role, content })) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "حدث خطأ أثناء الاتصال.");
      setMessages([...next, { role: "assistant", content: data.reply, agent: data.agent, approvalRequired: data.approvalRequired }]);
      setActive(data.agent || "المساعد العام");
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر الاتصال بالخادم.");
    } finally { setBusy(false); }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark"><GraduationCap size={25} /></div><div><b>مدرستي AI</b><small>المساعد المدرسي الذكي</small></div></div>
        <button className="new-chat" onClick={() => { setMessages([]); setError(""); }}><Plus size={17} /> محادثة جديدة</button>
        <div className="side-label">مساحات العمل</div>
        <button className="nav-item selected"><Bot size={18} /> المساعد الذكي</button>
        <button className="nav-item"><BookOpen size={18} /> التعليم والتعلّم</button>
        <button className="nav-item"><Users size={18} /> شؤون الطلاب</button>
        <button className="nav-item"><Wallet size={18} /> الإدارة المالية</button>
        <button className="nav-item"><BarChart3 size={18} /> التقارير والتحليلات</button>
        <div className="sidebar-bottom"><div className="secure"><ShieldCheck size={17} /><span>وضع تجريبي آمن<small>لا تعديلات على بيانات المدرسة</small></span></div><button className="nav-item"><Settings2 size={18} /> الإعدادات</button></div>
      </aside>

      <main className="main">
        <header className="topbar"><button className="mobile-menu"><Menu /></button><div><span className="eyebrow">منظومة الإدارة المدرسية</span><h1>المساعد الذكي</h1></div><div className="top-status"><span className="status-dot" /> نموذج محلي</div></header>
        <section className="workspace">
          {messages.length === 0 ? <div className="welcome">
            <div className="sparkle"><Sparkles size={24} /></div>
            <p className="welcome-kicker">مرحباً بك في مدرستي AI</p>
            <h2>مدرستك، بذكاء أكبر.</h2>
            <p className="welcome-desc">مساعد واحد يفهم احتياجات الإدارة والمعلمين والطلاب، ويساعدك على إنجاز العمل المدرسي خطوة بخطوة.</p>
            <div className="suggestions">{suggestions.map(({ icon: Icon, title, text }) => <button className="suggestion" key={title} onClick={() => send(text)}><span><Icon size={19} /></span><b>{title}</b><small>{text}</small></button>)}</div>
          </div> : <div className="conversation">{messages.map((m, i) => <article className={`message ${m.role}`} key={i}><div className="avatar">{m.role === "assistant" ? <Bot size={19} /> : "أ"}</div><div className="message-body">{m.role === "assistant" && <div className="message-meta">{m.agent || "مدرستي AI"} {m.approvalRequired && <span className="approval">يتطلب موافقة</span>}</div>}<p>{m.content}</p></div></article>)}{busy && <div className="typing"><span /><span /><span /> يفكر المساعد...</div>}<div ref={bottom} /></div>}
          {error && <div className="error-banner">{error}</div>}
          <div className="composer-wrap"><form className="composer" onSubmit={e => { e.preventDefault(); void send(); }}><textarea value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }} placeholder="اكتب سؤالك أو المهمة التي تريد إنجازها..." rows={2} /><button className="send" disabled={!input.trim() || busy} aria-label="إرسال"><Send size={19} /></button></form><div className="composer-foot"><span><ShieldCheck size={13} /> لا يتم تعديل بيانات المدرسة في هذه النسخة</span><span>{active}</span></div></div>
        </section>
      </main>
    </div>
  );
}
