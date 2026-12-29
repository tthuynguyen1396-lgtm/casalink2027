import { useEffect, useState } from "react";

const Field = ({ value, onChange }) => (<>
  <textarea className="np" value={value || ""} onChange={(e) => onChange(e.target.value)} />
  <div className="po q">{value}</div></>);
const total = (rows) => Math.round((rows.reduce((n, r) => n + Number(r.points || 0), 0) / rows.length) * 100) / 10;
const status = (s) => !s ? "Chưa vào làm" : s.feedback ? (s.approved ? "Đã duyệt" : "Chờ GV duyệt")
  : s.submitted_at || new Date(s.deadline) < new Date() ? "Đã nộp, chưa chấm" : "Đang làm";
const ok = ({ error, data }) => { if (error) throw error; return data; };

export default function Results({ sb, call }) {
  const [exams, setExams] = useState([]), [exam, setExam] = useState(), [list, setList] = useState([]);
  const [qs, setQs] = useState([]), [open, setOpen] = useState([]), [msg, setMsg] = useState("");
  const [teacher, setTeacher] = useState(localStorage.getItem("gv") || "");
  const run = async (fn) => { setMsg("Đang xử lý..."); try { await fn(); } catch (e) { setMsg(e.message); } };
  const loadExams = () => run(async () => { setExams(ok(await sb.from("exams").select("*").order("created_at", { ascending: false }))); setMsg(""); });
  useEffect(() => { loadExams(); }, []);
  const load = async (e) => {
    const st = ok(await sb.from("students").select("*, submissions(*)").eq("exam_id", e.id).order("code"));
    const q = ok(await sb.from("questions").select("*, answer_keys(key,rubric)").eq("exam_id", e.id).order("n"));
    setList(st.map((s) => ({ ...s, sub: [s.submissions].flat()[0] })));
    setQs(q.map((x) => ({ ...x, ...[x.answer_keys].flat()[0] })));
  };
  const pick = (id) => run(async () => { const e = exams.find((x) => x.id === id); setExam(e); setOpen([]); if (e) await load(e); setMsg(""); });
  const detail = async (s) => {
    const got = ok(await sb.from("answers").select("*").eq("submission_id", s.sub.id));
    return { st: s, sub: s.sub, fb: s.sub.feedback, rows: qs.map((q) => ({ submission_id: s.sub.id, question_id: q.id, points: 0, ...got.find((a) => a.question_id === q.id) })) };
  };
  const view = (students) => run(async () => { setOpen(await Promise.all(students.map(detail))); setMsg(students.length ? "" : "Chưa có phiếu nào."); });
  const grade = async () => { let r; do { r = await call({ action: "grade", code: exam.code }); setMsg(`Đang chấm, còn ${r.left} bài...`); } while (r.left); await load(exam); setMsg("Đã chấm xong các bài đã nộp."); };
  const change = (i, patch) => setOpen((o) => o.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const save = (i) => run(async () => {
    const d = open[i];
    ok(await sb.from("answers").upsert(d.rows));
    ok(await sb.from("students").update({ name: d.st.name, class: d.st.class }).eq("id", d.st.id));
    ok(await sb.from("submissions").update({ score: total(d.rows), feedback: d.fb, approved: true }).eq("id", d.sub.id));
    change(i, { sub: { ...d.sub, approved: true } });
    await load(exam); setMsg(`Đã duyệt phiếu của ${d.st.name}.`);
  });
  const regrade = (d) => run(async () => {
    if (!confirm("Chấm lại sẽ thay điểm và nhận xét của bài này. Tiếp tục?")) return setMsg("");
    ok(await sb.from("submissions").update({ feedback: null, approved: false }).eq("id", d.sub.id));
    setOpen([]); await grade();
  });
  const csv = () => {
    const cell = (x) => `"${String(x ?? "").replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
    const rows = [["Lớp", "Mã HS", "Học sinh", "Điểm", "Trạng thái"], ...list.map((s) => [s.class, s.code, s.name, s.sub?.score, status(s.sub)])];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + rows.map((r) => r.map(cell).join(",")).join("\n")], { type: "text/csv" }));
    a.download = `ket-qua-${exam.code}.csv`; a.click();
  };
  return (<div className="results">
    <section className="np"><h2>4. Kết quả lớp</h2>
      <select value={exam?.id || ""} onChange={(e) => pick(e.target.value)}><option value="">Chọn bài kiểm tra</option>
        {exams.map((e) => <option key={e.id} value={e.id}>{e.title} ({e.code})</option>)}</select>
      <button onClick={loadExams}>Tải lại danh sách</button>
      <label>Tên giáo viên<input value={teacher} onChange={(e) => { setTeacher(e.target.value); localStorage.setItem("gv", e.target.value); }} /></label>
      {exam && <><button className="main" onClick={() => run(grade)}>Chấm bài đã nộp</button> <button onClick={() => run(async () => { await load(exam); setMsg(""); })}>Làm mới</button> <button onClick={csv}>Tải bảng Excel (CSV)</button> <button onClick={() => view(list.filter((s) => s.sub?.approved))}>Xem tất cả phiếu đã duyệt</button>
        <div className="scroll"><table><thead><tr><th>Lớp</th><th>Học sinh</th><th>Điểm</th><th>Trạng thái</th><th /></tr></thead>
          <tbody>{list.map((s) => <tr key={s.id}><td>{s.class}</td><td>{s.name}</td><td>{s.sub?.score ?? ""}</td><td>{status(s.sub)}</td>
            <td>{s.sub?.feedback && <button onClick={() => view([s])}>Xem</button>}</td></tr>)}</tbody></table></div></>}
      <p role="status">{msg}</p>
      {open.length > 0 && <button className="main" onClick={() => window.print()}>In / Lưu PDF {open.length} phiếu</button>}
    </section>
    {open.map((d, i) => <section className="rep" key={d.sub.id}>
      <img className="logo" src={import.meta.env.BASE_URL + "logo.png"} alt="Casalink" />
      <h2>Phiếu kết quả: {d.st.name}</h2>
      <div className="np">{["name", "class"].map((k) => <label key={k}>{k === "name" ? "Họ tên" : "Lớp"}<input value={d.st[k] || ""} onChange={(e) => change(i, { st: { ...d.st, [k]: e.target.value } })} /></label>)}</div>
      <p>Lớp: {d.st.class}<br />Đề: {exam.title} {exam.kind && `· ${exam.kind}`} · Mã đề {exam.paper_code || exam.code}<br />
        Ngày làm: {new Date(d.sub.submitted_at || d.sub.started_at).toLocaleDateString("vi-VN")}<br />Giáo viên: {teacher}</p>
      <h2>Điểm: {total(d.rows)}/10 {!d.sub.approved && "(gợi ý, chưa duyệt)"}</h2>
      {qs.map((q, k) => { const r = d.rows[k]; const set = (patch) => change(i, { rows: d.rows.map((x, m) => (m === k ? { ...x, ...patch } : x)) });
        const show = (L) => q.type === "mcq" && L ? `${L}. ${q.options["ABCDEFGHIJKL".indexOf(L)] ?? ""}` : L;
        return <div className="item" key={q.id}>
          <p className="q"><b>Câu {q.n}.</b> {q.prompt}</p>
          <p>{q.type === "mcq" && <b className={r.points == 1 ? "right" : "warn"}>{r.points == 1 ? "✔ Đúng" : "✘ Sai"}<br /></b>}
            Con trả lời: {show(r.value) || "(bỏ trống)"}<br />Đáp án đúng: <b>{show(q.key)}</b></p>
          {r.needs_review && <p className="np warn">⚠ GV cần kiểm tra lại đáp án</p>}
          {q.type === "mcq"
            ? <button className="np" onClick={() => set({ points: r.points == 1 ? 0 : 1 })}>Đổi thành {r.points == 1 ? "Sai" : "Đúng"}</button>
            : <label>Điểm (0 đến 1): <input className="pt" type="number" min="0" max="1" step="0.25" value={r.points ?? 0} onChange={(e) => set({ points: Math.min(1, Math.max(0, Number(e.target.value))) })} /></label>}
          <Field value={r.explain} onChange={(x) => set({ explain: x })} />
          <b>Ghi nhớ:</b><Field value={r.tip} onChange={(x) => set({ tip: x })} />
          {q.type === "text" && q.rubric && <p className="q"><b>Barem:</b> {q.rubric}</p>}
        </div>; })}
      {[["praise", "Thầy/Cô khen con"], ["practice", "Con luyện thêm nhé"], ["advice", "Thầy/Cô dặn con"]].map(([k, label]) =>
        <div key={k}><h3>{label}</h3><Field value={d.fb[k]} onChange={(x) => change(i, { fb: { ...d.fb, [k]: x } })} /></div>)}
      <p className="np"><button className="main" onClick={() => save(i)}>Duyệt & lưu</button> <button onClick={() => regrade(d)}>Chấm lại</button></p>
    </section>)}
  </div>);
}
