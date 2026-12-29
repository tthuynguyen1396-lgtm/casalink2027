import { useEffect, useRef, useState } from "react";
import { post } from "./api.js";
const api = (b) => post("student", b);
export default function Student() {
  const [f, setF] = useState({ examCode: "", studentId: "" });
  const [who, setWho] = useState(), [exam, setExam] = useState(), [ans, setAns] = useState({});
  const [left, setLeft] = useState(0), [msg, setMsg] = useState(""), [tip, setTip] = useState(true), [help, setHelp] = useState(false);
  const ref = useRef({}), end = useRef(0), dirty = useRef(false);
  ref.current = ans;
  const draft = exam && "draft-" + exam.token;
  const run = (fn) => fn().catch((e) => setMsg(e.message));
  const start = () => run(async () => {
    const d = await api({ action: "start", ...f });
    let local = {};
    try { local = JSON.parse(localStorage.getItem("draft-" + d.token)) || {}; } catch {}
    end.current = Date.now() + d.remaining * 1000; dirty.current = true;
    setLeft(Math.ceil(d.remaining)); setAns({ ...d.answers, ...local }); setExam(d); setMsg(""); setTip(true);
    setTimeout(() => setTip(false), 5000);
  });
  const send = async (action) => {
    const answers = ref.current;
    await api({ action, token: exam.token, answers });
  };
  const submit = () => run(async () => { await send("submit"); setExam(); setWho(); setMsg("Con đã nộp bài. Con giỏi lắm!"); });
  useEffect(() => {
    if (!exam) return;
    let n = 0, busy = false;
    const t = setInterval(async () => {
      const s = Math.max(0, Math.ceil((end.current - Date.now()) / 1000));
      setLeft(s);
      if (busy) return;
      busy = true;
      try {
        if (!s) { await send("submit"); setExam(); setWho(); setMsg("Hết giờ, bài của con đã được nộp."); }
        else if (dirty.current && ++n % 3 === 0) { dirty.current = false; await send("save"); setMsg("Đã lưu"); }
      } catch { dirty.current = true; setMsg("Đang chờ mạng"); }
      busy = false;
    }, 1000);
    return () => clearInterval(t);
  }, [exam]);
  const set = (id, v) => {
    const next = { ...ref.current, [id]: v };
    setAns(next); dirty.current = true;
    try { localStorage.setItem(draft, JSON.stringify(next)); } catch {}
  };
  const speak = (id) => {
    const R = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!R) return setMsg("Máy này chưa hỗ trợ nói, con gõ nhé.");
    const r = new R(); r.lang = "en-US";
    r.onresult = (e) => set(id, `${ref.current[id] || ""} ${e.results[0][0].transcript}`.trim());
    r.start();
  };
  if (!exam) return (
    <section>
      <label>Mã đề<input value={f.examCode} onChange={(e) => { setF({ examCode: e.target.value, studentId: "" }); setWho(); }} /></label>
      {who ? <><label>Con là ai?<select value={f.studentId} onChange={(e) => setF({ ...f, studentId: e.target.value })}>
          <option value="">Chọn tên của con</option>
          {who.students.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.class}</option>)}</select></label>
          <button className="main" disabled={!f.studentId} onClick={start}>Đúng là con, bắt đầu</button></>
        : <button className="main" onClick={() => run(async () => { setWho(await api({ action: "join", ...f })); setMsg(""); })}>Tiếp tục</button>}
      <p role="status">{msg}</p>
    </section>);
  const done = exam.questions.filter((q) => ans[q.id]?.trim()).length;
  return (<>
    <header>
      <b className="time">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</b>
      <span>Đã làm: {done}/{exam.questions.length} câu · {msg}</span>
      <progress value={done} max={exam.questions.length} />
    </header>
    {exam.questions.map((q) => (
      <section key={q.id}><p className="q"><b>Câu {q.n}.</b> {q.prompt}</p>
        {q.type === "mcq" ? q.options.map((o, i) => { const L = "ABCDEFGHIJKL"[i]; return (
          <button key={L} className="opt" aria-pressed={ans[q.id] === L} onClick={() => set(q.id, L)}>{L}. {o}</button>); })
          : <><textarea aria-label={`Câu ${q.n}`} value={ans[q.id] || ""} onChange={(e) => set(q.id, e.target.value)} />
              <button onClick={() => speak(q.id)}>🎤 Nói đáp án</button></>}
      </section>))}
    <button onClick={() => run(async () => { await send("save"); setExam(); setWho(); setMsg("Đã lưu. Đồng hồ vẫn chạy con nhé."); })}>Lưu & thoát</button>{" "}
    <button className="main" onClick={() => confirm(`Con đã làm ${done}/${exam.questions.length} câu. Nộp bài nhé?`) && submit()}>Nộp bài</button>
    <div className="dog">{tip && <span>Bấm vào tớ để xem cách làm nhé!</span>}<button aria-label="Hướng dẫn" onClick={() => setHelp(!help)}><i>?</i>🐶</button></div>
    {help && <div className="guide" onClick={() => setHelp(false)}>Trắc nghiệm: bấm 1 đáp án. Câu viết: gõ hoặc bấm 🎤 rồi đọc lại, sửa nếu cần. Bấm vào đây để đóng.</div>}
  </>);
}
