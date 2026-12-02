export function PrivacyCard() {
  return (
    <section className="card section privacy" aria-labelledby="privacy-title">
      <div className="section-head">
        <h2 id="privacy-title">Privacy and limits</h2>
      </div>
      <div className="privacy-cols">
        <div>
          <h3 className="subhead">What is stored</h3>
          <ul className="ticks">
            <li>Doses confirmed with &ldquo;I took it&rdquo;</li>
            <li>Counts of voice activity, per minute</li>
            <li>How many chats happened each day</li>
            <li>The messages you leave on the machine</li>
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
      <p className="privacy-note">
        <strong>Not a medical device.</strong> Reminders do not replace a carer, a doctor or emergency services.
      </p>
      <p className="hint">
        Alerts are checked whenever the machine checks in or this page is open, and once a day by the server.
      </p>
    </section>
  );
}
