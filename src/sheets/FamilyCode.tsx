import { useEffect, useState } from 'react';
import { Fold } from '../components/Fold';
import { MAX_LENGTH } from '../../shared/game/config';
import { useI18n } from '../i18n/context';
import { readCode } from '../store/backup';

/** The code in force, and a new one. */
export function FamilyCode(props: { code: string; onChange: (code: string) => void }) {
  const { t } = useI18n();
  const [now, setNow] = useState<{ code: string | null } | null>(null);
  useEffect(() => {
    let here = true;
    void readCode().then((code) => {
      if (here) setNow({ code });
    });
    return () => {
      here = false;
    };
  }, []);
  const note = now && (now.code === null ? t.codeFromRules : t.codeNow(now.code));
  return (
    <Fold id="cfgCodeBox" title={t.codeTitle}>
      <p className="muted" id="cfgCodeNote">
        {note ? `${note} ${t.codeConnected}` : t.loading}
      </p>
      <input
        className="field"
        id="cfgCode"
        autoComplete="off"
        maxLength={MAX_LENGTH.code}
        aria-label={t.newCode}
        placeholder={t.newCode}
        value={props.code}
        onChange={(e) => props.onChange(e.target.value)}
      />
    </Fold>
  );
}
