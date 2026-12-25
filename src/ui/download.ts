/** Saves a file made here on the device. */
export function save(name: string, file: Blob) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
export const download = (name: string, content: unknown) =>
  save(name, new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' }));
