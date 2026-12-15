import { BellRing, RefreshCw, Settings2, TimerReset, Volume2, VolumeX } from 'lucide-react';
import { REFRESH_OPTIONS } from '../lib/storage';
import type { Prefs } from '../lib/types';

interface SettingsCardProps {
  prefs: Prefs;
  onChange: (patch: Partial<Prefs>) => void;
  onRequestNotifications: () => void;
  notificationPermission: NotificationPermission | 'unsupported';
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`toggle${checked ? ' is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="toggle-knob" />
    </button>
  );
}

export function SettingsCard({
  prefs,
  onChange,
  onRequestNotifications,
  notificationPermission,
}: SettingsCardProps) {
  const notifyDenied = notificationPermission === 'denied';
  const notifyUnsupported = notificationPermission === 'unsupported';

  return (
    <section className="card card-settings glass" id="settings" aria-label="Inbox settings">
      <div className="card-head">
        <span className="card-kicker">
          <Settings2 size={15} /> SETTINGS
        </span>
      </div>

      <div className="setting-row">
        <div className="setting-text">
          <strong>
            <RefreshCw size={14} /> Auto-refresh inbox
          </strong>
          <span>Check for new mail automatically while this tab is open.</span>
        </div>
        <Toggle checked={prefs.autoRefresh} onChange={(v) => onChange({ autoRefresh: v })} label="Auto-refresh inbox" />
      </div>

      {prefs.autoRefresh && (
        <div className="setting-row setting-row-stack">
          <div className="setting-text">
            <strong>Refresh every</strong>
            <span>How often BILIONMAIL asks for new messages.</span>
          </div>
          <div className="seg-control" role="group" aria-label="Refresh interval">
            {REFRESH_OPTIONS.map((sec) => (
              <button
                key={sec}
                type="button"
                className={`seg-btn${prefs.intervalSec === sec ? ' is-active' : ''}`}
                aria-pressed={prefs.intervalSec === sec}
                onClick={() => onChange({ intervalSec: sec })}
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="setting-row">
        <div className="setting-text">
          <strong>
            {prefs.sound ? <Volume2 size={14} /> : <VolumeX size={14} />} New-mail chime
          </strong>
          <span>A soft ding when a new email arrives.</span>
        </div>
        <Toggle checked={prefs.sound} onChange={(v) => onChange({ sound: v })} label="New-mail chime" />
      </div>

      <div className="setting-row">
        <div className="setting-text">
          <strong>
            <BellRing size={14} /> Desktop notifications
          </strong>
          <span>
            {notifyUnsupported
              ? 'Not supported in this browser.'
              : notifyDenied
                ? 'Blocked — allow notifications in your browser settings.'
                : notificationPermission === 'granted'
                  ? 'On — you will be notified when mail lands.'
                  : 'Ask once for permission to notify you.'}
          </span>
        </div>
        {notificationPermission === 'granted' ? (
          <Toggle checked={prefs.notify} onChange={(v) => onChange({ notify: v })} label="Desktop notifications" />
        ) : (
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            disabled={notifyDenied || notifyUnsupported}
            onClick={onRequestNotifications}
          >
            {notifyDenied ? 'Blocked' : 'Enable'}
          </button>
        )}
      </div>

      <div className="setting-row">
        <div className="setting-text">
          <strong>
            <TimerReset size={14} /> Keep address alive
          </strong>
          <span>Automatically extend your inbox lifetime while the tab stays open.</span>
        </div>
        <Toggle checked={prefs.keepAlive} onChange={(v) => onChange({ keepAlive: v })} label="Keep address alive" />
      </div>
    </section>
  );
}
