import { useEffect } from 'react';
import { Confetti } from './components/Confetti';
import { Header } from './components/Header';
import { NudgeBar } from './components/NudgeBar';
import { Toast } from './components/Toast';
import { useI18n } from './i18n/context';
import { useRoute } from './router/route';
import { Screen } from './screens/Screen';
import { CellDialog } from './sheets/CellDialog';
import { EmojiDialog } from './sheets/EmojiDialog';
import { HowDialog } from './sheets/HowDialog';
import { SettingsSheet } from './sheets/SettingsSheet';
import { WordingDialog } from './sheets/WordingDialog';
import { colorOf, stageOf, titleOf } from './store/select';
import { useGame } from './store/store';

/** The game's screen, by how far this device has come, and what opens over it by address. */
export function App() {
  const s = useGame();
  const { t } = useI18n();
  const screen = useRoute().parts[0];
  const own = stageOf(s);
  const stage = screen === 'welcome' && s.member && own !== 'failed' ? 'welcome' : own;
  const playing = s.me !== null && s.live && stage === s.game.status;

  const title = titleOf(s, t);
  useEffect(() => {
    document.title = title;
  }, [title]);
  // The player's colour runs through the page.
  const color = s.me === null ? null : colorOf(s, s.me);
  useEffect(() => {
    document.documentElement.style.setProperty('--me', color);
  }, [color]);
  // Opening the welcome screen or leaving it starts at the top.
  const welcome = stage === 'welcome';
  useEffect(() => {
    // In braces: newer browsers answer with a promise, which React would take for a cleanup.
    window.scrollTo(0, 0);
  }, [welcome]);

  return (
    <>
      {!welcome && <Header />}
      <main id="app" data-stage={stage}>
        <Screen stage={stage} />
      </main>
      <Toast />
      {playing && (
        <>
          <NudgeBar />
          <CellDialog />
          <WordingDialog />
          <EmojiDialog />
          <SettingsSheet open={screen === 'settings'} />
        </>
      )}
      <HowDialog open={screen === 'how'} />
      <Confetti />
    </>
  );
}
