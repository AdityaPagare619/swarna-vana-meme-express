// Home navigation + browser-history contract (28 Dec user bug):
// in the train there was no visible way back to the homepage, and the
// browser Back button exited the site entirely (SPA never pushed state).
//
// Contract:
//  - Boot/homepage is the base history entry { sveView: 'home' }.
//  - Boarding pushes { sveView: 'train', routeId }.
//  - 🏠 Home (or browser Back) from the train pops to homepage,
//    preserving saved progress; re-boarding restores it.
//  - Back from the homepage is untouched (normal browser behaviour).
//  - Browser Forward back into a train entry re-boards that route.
export type SveView = 'home' | 'train';

export interface SveHistoryState {
  sveView: SveView;
  routeId?: string;
}

export function isSveHistoryState(v: unknown): v is SveHistoryState {
  return !!v && typeof v === 'object'
    && ((v as SveHistoryState).sveView === 'home' || (v as SveHistoryState).sveView === 'train');
}

/** What a popstate should do, given where the UI currently is. */
export type PopAction = 'go-home' | 'reboard' | 'none';
export function popAction(current: SveView, popped: unknown): PopAction {
  if (!isSveHistoryState(popped)) return 'none'; // foreign entry — leave it
  if (popped.sveView === 'home' && current === 'train') return 'go-home';
  if (popped.sveView === 'train' && current === 'home') return 'reboard';
  return 'none';
}

/**
 * Home button behaviour: if the current history entry is the train,
 * delegate to history.back() so the popstate handler performs the
 * transition (keeps Forward working). Otherwise navigate directly.
 */
export function homeButtonAction(currentEntry: unknown): 'history-back' | 'direct' {
  return isSveHistoryState(currentEntry) && currentEntry.sveView === 'train'
    ? 'history-back'
    : 'direct';
}
