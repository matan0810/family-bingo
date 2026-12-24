import { useI18n } from '../i18n/context';
import { answerNudge } from '../store/marks';
import { itemsById, shownText, who } from '../store/select';
import { useGame } from '../store/store';

/** Another player marked a cell I have too: one tap marks it here. */
export function NudgeBar() {
  const s = useGame();
  const { t } = useI18n();
  const now = s.nudges[0];
  const item = now && itemsById(s).get(now.id);
  if (!now || !item) return null;
  return (
    <div id="nudge" role="status">
      <div>{t.nudgeWho(who(s, now.player))}</div>
      <div className="nt" dir="auto">
        {shownText(s, item, t)}
      </div>
      <div className="muted">{t.nudgeMine}</div>
      <div className="row">
        <button type="button" data-nudge="yes" onClick={() => answerNudge(true)}>
          {t.nudgeYes}
        </button>
        <button type="button" className="ghost" data-nudge="no" onClick={() => answerNudge(false)}>
          {t.nudgeNo}
        </button>
      </div>
    </div>
  );
}
