import { close } from '../router/route';

interface Props {
  name: string;
  label: string;
  className?: string;
  run: () => void;
}

/** A line of the settings that closes them and then acts. */
export function MenuItem({ name, label, className = 'ghost', run }: Props) {
  return (
    <button
      type="button"
      className={className}
      data-set={name}
      onClick={() => {
        close();
        run();
      }}
    >
      {label}
    </button>
  );
}
