import { useState, type SubmitEvent } from 'react';

/** Something on its way to the server: the button that sends it rests until it is done. */
export function useSending() {
  const [busy, setBusy] = useState(false);
  const run = async (work: () => unknown) => {
    setBusy(true);
    try {
      await work();
    } finally {
      setBusy(false);
    }
  };
  /** For a form's `onSubmit`. */
  const submit = (work: () => unknown) => (e: SubmitEvent) => {
    e.preventDefault();
    void run(work);
  };
  return { busy, run, submit };
}
