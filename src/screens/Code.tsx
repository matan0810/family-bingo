import { useState } from 'react';
import { useI18n } from '../i18n/context';
import { join } from '../store/data';
import { useGame } from '../store/store';

/** The family code, once on each device. */
export function Code() {
  const { wrongCode } = useGame();
  const { t } = useI18n();
  const [code, setCode] = useState('');
  return (
    <>
      <h2>{t.codeTitle}</h2>
      <form
        id="join"
        className="panel"
        onSubmit={(e) => {
          e.preventDefault();
          void join(code.trim());
        }}
      >
        <div className="muted">{t.codeNote}</div>
        <div className="row">
          <input
            className="field"
            id="code"
            required
            autoComplete="off"
            aria-label={t.code}
            placeholder={t.code}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <button type="submit">{t.enter}</button>
        </div>
        <p className="muted" id="err" role="alert">
          {wrongCode && t.wrongCode}
        </p>
      </form>
    </>
  );
}
