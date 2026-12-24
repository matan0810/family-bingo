import { useI18n } from '../i18n/context';
import { Loading } from '../screens/Waiting';
import { Welcome } from '../screens/Welcome';
import type { EntryStage } from '../store/backend';
import { useGame } from '../store/store';
import { GroupsScreen } from './GroupsScreen';
import { JoinScreen } from './JoinScreen';
import { SignedScreen } from './SignedScreen';
import { SignInScreen } from './SignInScreen';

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
    case 'groups':
      return <GroupsScreen />;
    case 'welcome':
      return <Welcome />;
    default:
      // It goes on trying by itself (live.ts).
      return offline ? <p className="panel">{t.group.refused.none}</p> : <Loading />;
  }
}
