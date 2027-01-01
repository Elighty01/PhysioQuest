// How the page looks for this reader: larger letters, no movement, light or dark.
import { S } from './store.js';
export function look() {
  const d = document.documentElement;
  d.toggleAttribute('data-big', !!S.set.big);
  d.toggleAttribute('data-calm', !!S.set.calm);
  if (window.claude) return; // there the colours follow the app around the page
  if (S.set.theme) d.dataset.theme = S.set.theme;
  else delete d.dataset.theme;
}
