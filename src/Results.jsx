// Render từng câu trong nhóm Part/Section:
<div className={`result-row ${isCorrect ? "is-correct" : "is-wrong"}`}>
  <div className="result-q-head">
    <strong>{q.itemLabel}</strong>
    {isCorrect ? (
      <span className="tick-green" aria-label="Đúng">✓</span>
    ) : (
      <span className="badge-wrong">Cần xem lại</span>
    )}
  </div>
  {!isCorrect && (
    <p className="wrong-note">
      Đáp án của con: <strong>{userAns || "Bỏ trống"}</strong> · Đáp án đúng: <strong>{q.correctAnswer}</strong>
    </p>
  )}
</div>

// Nhận xét tổng kết (ít nhất 3 dòng/ý mỗi mục):
<div className="teacher-feedback-box">
  <div className="feedback-section">
    <h4>Lời khen của {pronoun}</h4>
    <ul className="feedback-lines">
      {praiseLines.map((line, i) => <li key={i}>{line}</li>)}
    </ul>
  </div>
  <div className="feedback-section">
    <h4>{pronoun.charAt(0).toUpperCase() + pronoun.slice(1)} dặn dò con ôn tập</h4>
    <ul className="feedback-lines">
      {adviceLines.map((line, i) => <li key={i}>{line}</li>)}
    </ul>
  </div>
</div>
