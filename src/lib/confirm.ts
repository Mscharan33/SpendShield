/** Asks before a change to the user's data. Returns true when they agree (or when confirm is unavailable). */
export function confirmAction(title: string, message: string): boolean {
  const fn = (globalThis as { confirm?: (text: string) => boolean }).confirm;
  return !fn || fn(`${title}\n\n${message}`);
}
