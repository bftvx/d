import { useState } from "react";
import { PAGE_PASSWORD } from "../api";

export default function LockScreen({ collection, onUnlock }) {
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
    <div className="lock-screen">
      <div className={"lock-box" + (shake ? " shake" : "")}>
        <div className="lock-icon">🔒</div>
        <h2>{collection.title} is locked</h2>
        <p className="muted">Enter the password to continue.</p>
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
