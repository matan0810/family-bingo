import { Loading } from '../components/Loading';
import { useI18n } from '../i18n/context';
import { useGame } from '../store/store';
import { HomeScreen } from './HomeScreen';
import { JoinScreen } from './JoinScreen';
import { SignedScreen } from './SignedScreen';
import { SignInScreen } from './SignInScreen';
import type { EntryStage } from './stage';

export function EntryScreen({ stage }: { stage: EntryStage }) {
  const { offline } = useGame();
  const { t } = useI18n();
  switch (stage) {
    case 'signin':
      return <SignInScreen />;
    case 'signed':
      return <SignedScreen />;
    case 'join':
      return <JoinScreen />;
    case 'home':
      return <HomeScreen />;
    default:
      // It goes on trying by itself (live.ts).
      return offline ? <p className="panel">{t.group.refused.none}</p> : <Loading />;
  }
}
