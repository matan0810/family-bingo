import { useI18n } from '../i18n/context';
import { OpenLine } from './Line';
import { SymbolGrid } from './SymbolGrid';

interface Props {
  chosen: readonly string[];
  onChange: (symbols: string[]) => void;
}

/** A trip's symbols as one line of a form, which opens to all there are. */
export function SymbolPicker({ chosen, onChange }: Props) {
  const { t } = useI18n();
  return (
    <div className="lines">
      <OpenLine
        id="symbols"
        icon="🗺️"
        color="#ffb703"
        label={t.symbols.label}
        value={chosen.join(' ') || t.symbols.none}
      >
        <SymbolGrid chosen={chosen} onChange={onChange} />
      </OpenLine>
    </div>
  );
}
