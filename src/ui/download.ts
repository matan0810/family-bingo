/** Saves a file made here on the device. */
export function download(name: string, content: unknown) {
  const link = document.createElement('a');
  const file = new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' });
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
