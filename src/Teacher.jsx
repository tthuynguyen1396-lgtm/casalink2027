const [approvedAll, setApprovedAll] = useState(false);

// ... ở cuối bước Review đề:
<div className="approve-all-bar">
  <label className="approve-all-checkbox">
    <input
      type="checkbox"
      checked={approvedAll}
      onChange={(e) => setApprovedAll(e.target.checked)}
    />
    <span>Cô/Thầy xác nhận đã kiểm tra và duyệt toàn bộ cấu trúc đề &amp; đáp án</span>
  </label>
  <button
    className="btn-primary"
    disabled={!approvedAll}
    onClick={handleNextStep}
  >
    Duyệt &amp; Tiếp tục
  </button>
</div>
