import { useState } from 'react';
import { SymbolPicker } from '../components/SymbolPicker';
import { setSymbols } from './manage';

/** The trip's symbols, kept as they are chosen. */
export function GroupSymbols({ symbols }: { symbols: readonly string[] }) {
  // Ahead of the server: two taps in a row count both.
  const [chosen, setChosen] = useState(symbols);
  return (
    <SymbolPicker
      chosen={chosen}
      onChange={(next) => {
        setChosen(next);
        void setSymbols(next).then((kept) => {
          if (!kept) setChosen(symbols);
        });
      }}
    />
  );
}
