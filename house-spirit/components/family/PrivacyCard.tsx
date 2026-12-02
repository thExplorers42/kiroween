import { Disclosure } from "./Disclosure";

export function PrivacyCard() {
  return (
    <Disclosure id="privacy" title="What is stored">
      <div className="privacy-cols">
        <div>
          <h3 className="subhead">What is stored</h3>
          <ul className="ticks">
            <li>Doses confirmed with &ldquo;I took it&rdquo;</li>
            <li>Counts of voice activity, per minute</li>
            <li>How many chats happened each day</li>
            <li>The messages you leave on the tablet</li>
          </ul>
        </div>
        <div>
          <h3 className="subhead">What is not</h3>
          <ul className="crosses">
            <li>No recordings from the house</li>
            <li>No conversation text</li>
            <li>No camera, no location</li>
          </ul>
        </div>
      </div>
      <p className="hint">
        Alerts are checked whenever the tablet checks in or this page is open, and once a day by the server.
      </p>
    </Disclosure>
  );
}
