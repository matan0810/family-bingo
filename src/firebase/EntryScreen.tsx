import { Loading, NoConnection } from '../screens/Waiting';
import { Welcome } from '../screens/Welcome';
import type { EntryStage } from '../store/backend';
import { Code } from './Code';
import { Pick } from './Pick';

export function EntryScreen({ stage }: { stage: EntryStage }) {
  switch (stage) {
    case 'failed':
      return <NoConnection />;
    case 'code':
      return <Code />;
    case 'welcome':
      return <Welcome />;
    case 'pick':
      return <Pick />;
    default:
      return <Loading />;
  }
}
