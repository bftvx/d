import { useRef, useState } from "react";
import { PAGE_PASSWORD } from "../api";

// Shared by the site-wide lock and the LG page lock. `check` lets a caller
// verify against a value other than the default password (e.g. the hash of a
// credential injected at build time).
export default function LockScreen({
  onUnlock,
  title = "This site is locked",
  message = "Enter the password to open the site. You only need to do this once per visit.",
  check = (value) => value === PAGE_PASSWORD,
}) {
  const [pw, setPw] = useState("");
  const [shake, setShake] = useState(false);
  // Guards against a double submit: onUnlock may await something, and a second
  // click while it runs must not unlock twice.
  const busy = useRef(false);

  async function submit(e) {
    e.preventDefault();
    if (busy.current) return;
    if (!(await check(pw))) {
      setShake(true);
      setPw("");
      setTimeout(() => setShake(false), 500);
      return;
    }
    busy.current = true;
    try {
      await onUnlock();
    } finally {
      busy.current = false;
    }
  }

  return (
    <div className="lock-screen lock-screen--full">
      <div className={"lock-box" + (shake ? " shake" : "")}>
        <div className="lock-icon">🔒</div>
        <h2>{title}</h2>
        <p className="muted">{message}</p>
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
