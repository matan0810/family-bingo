/** Whether the phone's sharing was closed without choosing whom to send it to. */
export const isCancelled = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';
