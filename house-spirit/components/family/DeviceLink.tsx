"use client";

import { useEffect, useState } from "react";
import { prettyCode } from "@/lib/client/format";

/** Her phone's link, a copy button, the QR code and the 8-number pairing code. */
export function DeviceLink({ code }: { code: string }) {
  const [url, setUrl] = useState("");
  const [svg, setSvg] = useState<string | null>(null);
  const [qrFailed, setQrFailed] = useState(false);
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");

  useEffect(() => {
    setUrl(`${window.location.origin}/home/${code}`);
  }, [code]);

  useEffect(() => {
    if (!url) return;
    let alive = true;
    import("qrcode")
      .then((QRCode) => QRCode.toString(url, { type: "svg", margin: 1, color: { dark: "#1f1a24", light: "#ffffff" } }))
      .then((s) => alive && setSvg(s))
      .catch(() => alive && setQrFailed(true));
    return () => {
      alive = false;
    };
  }, [url]);

  useEffect(() => {
    if (copied === "idle") return;
    const t = setTimeout(() => setCopied("idle"), 2500);
    return () => clearTimeout(t);
  }, [copied]);

  const copy = async () => {
    try {
      await Promise.race([
        navigator.clipboard.writeText(url),
        new Promise((_, no) => setTimeout(() => no(new Error("timeout")), 2000)),
      ]);
      setCopied("done");
    } catch {
      setCopied("failed");
    }
  };

  const pretty = prettyCode(code);

  return (
    <div className="devlink">
      <div className="devlink-qr">
        {svg ? (
          <div
            className="qr"
            role="img"
            aria-label={`QR code for her phone's link ${url}`}
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        ) : qrFailed ? (
          <div className="qr qr-empty">
            <span className="muted">QR code unavailable. Use the link or the code.</span>
          </div>
        ) : (
          <div className="qr skeleton" aria-hidden="true" />
        )}
      </div>
      <div className="devlink-body">
        <div className="field">
          <span className="label" id={`devlink-${code}`}>
            Link for her phone
          </span>
          <div className="copyrow">
            <input
              className="input mono"
              readOnly
              value={url}
              aria-labelledby={`devlink-${code}`}
              onFocus={(e) => e.currentTarget.select()}
            />
            <button type="button" className="btn" onClick={copy} disabled={!url}>
              {copied === "done" ? "Copied" : "Copy"}
            </button>
          </div>
          <p className="hint" aria-live="polite">
            {copied === "done" ? "Link copied. Send it to her phone by message." : copied === "failed" ? "Could not copy. Select the link and copy it by hand." : ""}
          </p>
        </div>
        <div>
          <span className="label">Pairing code</span>
          <p className="paircode" aria-label={`Pairing code ${code.split("").join(" ")}`}>
            {pretty}
          </p>
        </div>
        <p className="devlink-note">
          On her phone: scan the QR code with the camera, open the link, or go to <b>{url ? new URL(url).host : ""}/pair</b> and
          type the 8 numbers. No account, no password.
        </p>
      </div>
    </div>
  );
}
