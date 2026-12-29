import { createRoot } from "react-dom/client";
import Student from "./Student.jsx";
import Teacher from "./Teacher.jsx";
import "./style.css";
createRoot(document.getElementById("root")).render(
  <main><img className="logo" src={import.meta.env.BASE_URL + "logo.png"} alt="Casalink" />{location.hash === "#gv" ? <Teacher /> : <Student />}</main>);
