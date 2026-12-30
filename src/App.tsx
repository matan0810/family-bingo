import { useEffect } from 'react';
import { AskDialog } from './components/AskDialog';
import { Confetti } from './components/Confetti';
import { Header } from './components/Header';
import { NudgeBar } from './components/NudgeBar';
import { SiteMessage } from './components/SiteMessage';
import { Toast } from './components/Toast';
import { useI18n } from './i18n/context';
import { useAnywhere, useRoute } from './router/route';
import { Screen } from './screens/Screen';
import { EntryScreen } from './server/EntryScreen';
import { entryStage } from './server/stage';
import { BoardDialog } from './sheets/BoardDialog';
import { CellDialog } from './sheets/CellDialog';
import { HowDialog } from './sheets/HowDialog';
import { MeDialog } from './sheets/MeDialog';
import { again } from './load/again';
import { lateDialog } from './load/LateDialog';
import { WordingDialog } from './sheets/WordingDialog';
import { useView } from './server/group';
import { WriteDialog } from './sheets/WriteDialog';
import { colorOf, titleOf } from './store/select';
import { useGame } from './store/store';

const settings = again(() => import('./sheets/SettingsSheet'), 'SettingsSheet');
const SettingsSheet = lateDialog(async () => (await settings()).SettingsSheet);

const aboutPage = again(() => import('./about/AboutDialog'), 'AboutDialog');
const AboutDialog = lateDialog(async () => (await aboutPage()).AboutDialog);
const privacyPage = again(() => import('./privacy/PrivacyDialog'), 'PrivacyDialog');
const PrivacyDialog = lateDialog(async () => (await privacyPage()).PrivacyDialog);

/** The screens with a title of their own, big, in place of the header. */
const BARE = new Set<string>(['signin', 'signed', 'join']);

/** The game's screen, by how far this device has come, and what opens over it by address. */
export function App() {
  const s = useGame();
  const { t } = useI18n();
  const { parts } = useRoute();
  const reading = useAnywhere();
  const member = useView()?.me ?? '';
  const [screen] = parts;
  const how =
    screen === 'how' || ((screen === 'account' || screen === 'settings') && parts[1] === 'how');
  const before = entryStage(s, parts);
  const stage = before ?? s.game.status;

  const title = stage === 'home' ? t.brand : titleOf(s, t);
  useEffect(() => {
    document.title = title;
  }, [title]);
  // The player's colour runs through the page.
  const color = s.me === null ? null : colorOf(s, s.me);
  useEffect(() => {
    document.documentElement.style.setProperty('--me', color);
  }, [color]);
  // Another screen starts at its top.
  const bare = BARE.has(stage);
  useEffect(() => {
    // In braces: newer browsers answer with a promise, which React would take for a cleanup.
    window.scrollTo(0, 0);
  }, [bare, stage]);

  return (
    <>
      <SiteMessage />
      {!bare && <Header home={stage === 'home'} making={stage === 'home' && screen === 'new'} />}
      <main id="app" data-stage={stage}>
        {before && <EntryScreen stage={before} />}
        {!before && s.me !== null && <Screen status={s.game.status} me={s.me} />}
      </main>
      <Toast />
      {!before && (
        <>
          <NudgeBar />
          <CellDialog />
          <BoardDialog />
          <WriteDialog key={member} member={member} />
          <WordingDialog />
          <SettingsSheet open={screen === 'settings' && !how} />
          {s.me !== null && <MeDialog me={s.me} open={screen === 'me'} />}
        </>
      )}
      <HowDialog open={how} />
      <AboutDialog open={reading === 'about'} />
      <PrivacyDialog open={reading === 'privacy'} />
      <AskDialog />
      <Confetti />
    </>
  );
}
