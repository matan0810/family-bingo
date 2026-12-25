import { Avatar } from '../components/Avatar';
import { colorOf } from '../store/select';
import { useGame } from '../store/store';

export function PlayerChip(props: {
  name: string;
  player: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const s = useGame();
  return (
    <label className="chip" style={{ '--c': colorOf(s, props.player) }}>
      <input
        type="checkbox"
        name={props.name}
        value={props.player}
        checked={props.checked}
        onChange={(e) => props.onChange(e.target.checked)}
      />
      <Avatar player={props.player} />
      {props.player}
    </label>
  );
}
