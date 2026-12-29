const [studentCode, setStudentCode] = useState("");
const [verifiedStudent, setVerifiedStudent] = useState(null);
const [loginError, setLoginError] = useState("");

const handleVerifyCode = () => {
  const found = verifyStudentCode(studentCode, roster);
  if (!found) {
    setVerifiedStudent(null);
    setLoginError("Cô/Thầy chưa tìm thấy mã học sinh này trong danh sách lớp. Con kiểm tra lại nhé!");
    return;
  }
  setLoginError("");
  setVerifiedStudent(found);
};
// Chỉ render nút "Bắt đầu làm bài" khi verifiedStudent !== null
