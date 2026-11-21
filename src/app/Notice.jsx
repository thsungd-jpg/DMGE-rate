import React, { useEffect } from "react";
import { IconAlert, IconCross } from "../icons";

// One message at a time, on a paper piece just under the top bar: what happened, in the app's own words, and what you can do about it (Try again,
// Undo, Reload). It stands in for the browser's alert() and confirm() boxes, which wear none of the app's look and stop the whole page until dismissed.
// Both live regions are always in the page, so a screen reader hears what lands in them: an error at once (role=alert), anything else when it is free
// (role=status). A message with no action leaves by itself after a while; one with an action stays until it is used or closed (an Undo that runs out on a
// timer is a time limit, WCAG 2.2.1).
export default function Notice({ notice, onClose }) {
  useEffect(() => {
    if (!notice || notice.action || notice.tone === "error") return undefined;
    const t = setTimeout(onClose, 7000);
    return () => clearTimeout(t);
  }, [notice, onClose]);

  const piece = notice && (
    <div key={notice.id} className={"app-notice" + (notice.tone === "error" ? " app-notice--error" : "")}>
      {notice.tone === "error" && <IconAlert size={20} />}
      <p>{notice.text}</p>
      {notice.action && (
        <button type="button" className="app-notice-act" onClick={() => { onClose(); notice.action.run(); }}>{notice.action.label}</button>
      )}
      <button type="button" className="app-notice-x" aria-label="Close this message" onClick={onClose}><IconCross size={18} /></button>
    </div>
  );
  return (
    <div className="app-notice-region">
      <div role="status">{notice && notice.tone !== "error" ? piece : null}</div>
      <div role="alert">{notice && notice.tone === "error" ? piece : null}</div>
    </div>
  );
}
