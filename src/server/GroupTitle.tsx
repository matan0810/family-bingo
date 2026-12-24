import { useState } from 'react';
import { MAX_LENGTH } from '../../shared/game/config';
import { useI18n } from '../i18n/context';
import { setTitle } from './manage';

export function GroupTitle({ title }: { title: string }) {
  const { t } = useI18n();
  const [typed, setTyped] = useState(title);
  const next = typed.trim();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void setTitle(next);
      }}
    >
      <label className="label" htmlFor="grpTitle">
        {t.group.title}
      </label>
      <div className="row">
        <input
          className="field"
          id="grpTitle"
          required
          dir="auto"
          autoComplete="off"
          maxLength={MAX_LENGTH.title}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
        />
        {next && next !== title && <button type="submit">{t.save}</button>}
      </div>
    </form>
  );
}
