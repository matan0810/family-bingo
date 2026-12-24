import { useRef, useState } from 'react';
import { Fold } from '../components/Fold';
import { useI18n } from '../i18n/context';
import { downloadBackup, restoreBackup, wipeHistory, wipeTrip } from '../store/backup';
import { removePlayer } from '../store/settings';
import { useGame } from '../store/store';

/** Acts at once, apart from the draft: every action asks, and deleting takes a typed word. */
export function DangerZone({ dirty }: { dirty: boolean }) {
  const { config, game } = useGame();
  const { t } = useI18n();
  const [leaving, setLeaving] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const writing = game.status === 'entry';
  const removable = config.players.filter((p) => !config.founders.includes(p));
  const chosen = removable.includes(leaving) ? leaving : '';
  const button = (name: string, label: string, run: () => unknown, warn = true) => (
    <button
      type="button"
      className={`ghost${warn ? ' warn' : ''}`}
      data-cfg={name}
      onClick={() => void run()}
    >
      {label}
    </button>
  );
  return (
    <Fold className="danger" title={t.danger}>
      <p className="muted">{t.dangerNote}</p>
      <div className="row">
        {button('backup', t.backup, downloadBackup, false)}
        {button('restore', t.restore, () => file.current?.click(), false)}
        <input
          ref={file}
          type="file"
          id="cfgFile"
          accept="application/json,.json"
          aria-label={t.restore}
          hidden
          onChange={(e) => {
            const chosenFile = e.target.files?.[0];
            e.target.value = '';
            if (chosenFile) void restoreBackup(chosenFile);
          }}
        />
      </div>
      <p className="muted">{t.removeNote}</p>
      <div className="row">
        <select
          className="field"
          id="cfgDel"
          aria-label={t.choosePlayer}
          disabled={!writing}
          value={chosen}
          onChange={(e) => setLeaving(e.target.value)}
        >
          <option value="">{t.choosePlayer}</option>
          {removable.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <button
          type="button"
          className="ghost warn"
          data-cfg="del"
          disabled={!writing}
          onClick={() => void removePlayer(chosen, dirty)}
        >
          {t.removePlayer}
        </button>
      </div>
      <p className="muted">{t.wipeNote}</p>
      <div className="row">
        {button('wipe', t.wipe, wipeTrip)}
        {button('wipeHist', t.wipeHistory, wipeHistory)}
      </div>
    </Fold>
  );
}
