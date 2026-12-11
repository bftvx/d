import { useState } from "react";
import { PAGE_PASSWORD } from "../api";

export default function LockScreen({ onUnlock, title = "This site is locked" }) {
  const [pw, setPw] = useState("");
  const [shake, setShake] = useState(false);

  function submit(e) {
    e.preventDefault();
    if (pw === PAGE_PASSWORD) {
      onUnlock();
    } else {
      setShake(true);
      setPw("");
      setTimeout(() => setShake(false), 500);
    }
  }

  return (
    <div className="lock-screen lock-screen--full">
      <div className={"lock-box" + (shake ? " shake" : "")}>
        <div className="lock-icon">🔒</div>
        <h2>{title}</h2>
        <p className="muted">
          Enter the password to open the site. You only need to do this once per
          visit.
        </p>
        <form onSubmit={submit}>
          <input
            type="password"
            placeholder="Enter password"
            value={pw}
            autoFocus
            onChange={(e) => setPw(e.target.value)}
          />
          <button type="submit" className="btn-primary">
            Unlock
          </button>
        </form>
      </div>
    </div>
  );
}
