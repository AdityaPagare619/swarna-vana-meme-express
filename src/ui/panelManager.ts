// Single-panel manager: opening one floating panel (Tools, Train FM, …)
// closes every other registered panel — never stack popovers.
type Closer = () => void;
const closers = new Map<string, Closer>();
let current: string | null = null;

export function registerPanel(name: string, close: Closer): void {
  closers.set(name, close);
}

/** Mark `name` as the open panel, closing all others first. */
export function openPanelExclusive(name: string): void {
  for (const [n, close] of closers) {
    if (n !== name) close();
  }
  current = name;
}

export function closePanelExclusive(name: string): void {
  closers.get(name)?.();
  if (current === name) current = null;
}

export function closeAllPanels(): void {
  for (const close of closers.values()) close();
  current = null;
}

export function currentPanel(): string | null {
  return current;
}

/** Test hook. */
export function resetPanelManager(): void {
  closers.clear();
  current = null;
}
