import type { WhisperUi } from '../lib/whisper'
import { copy } from '../copy'

/** The one-time ask, in Morsel's voice, plus the settings card that explains local whispers. */
export function DeviceAsk({ w, persistent = false }: { w: WhisperUi; persistent?: boolean }) {
  const offer = w.installOffer || w.iosHint
  const showAsk = w.ask && !offer
  if (!persistent && !offer && !showAsk) return null

  return (
    <section className="card device-ask" aria-label={persistent ? copy.installTitle : offer ? copy.installTitle : copy.whisperTitle}>
      {offer && (
        <>
          <h3>{copy.installTitle}</h3>
          <p>{w.iosHint ? copy.installIos : copy.installAsk}</p>
          <div className="device-actions">
            {w.installOffer && (
              <button type="button" className="btn small primary" onClick={() => void w.install()}>
                {copy.installYes}
              </button>
            )}
            <button type="button" className="btn small" onClick={w.dismissInstall}>
              {copy.installNo}
            </button>
          </div>
        </>
      )}
      {(persistent || showAsk) && (
        <>
          <h3>{copy.whisperTitle}</h3>
          <p>{copy.whisperAsk}</p>
          <p className="muted">{copy.whisperOnly}</p>
          {persistent && <p className="muted">{copy.whisperBody}</p>}
          {persistent && w.installed && <p className="muted">{copy.installDone}</p>}
          {persistent && w.permission === 'granted' && <p className="muted">{copy.whisperOn}</p>}
          {persistent && w.permission === 'denied' && <p className="muted">{copy.whisperBlocked}</p>}
          {persistent && w.permission === 'unsupported' && <p className="muted">{copy.whisperNone}</p>}
          {(showAsk || (persistent && w.permission === 'default')) && (
            <div className="device-actions">
              <button type="button" className="btn small primary" onClick={() => void w.allow()}>
                {copy.whisperYes}
              </button>
              {showAsk && (
                <button type="button" className="btn small" onClick={w.dismissAsk}>
                  {copy.whisperNo}
                </button>
              )}
            </div>
          )}
        </>
      )}
    </section>
  )
}
