const root = document.documentElement;
const PREF_KEY = 'btet-force-landscape';
let pref = false;
try {
  pref = localStorage.getItem(PREF_KEY) === '1';
} catch {
  /* ignore */
}
if (new URLSearchParams(location.search).has('xoay')) pref = true;

export function isForcedLandscape(): boolean {
  return root.classList.contains('force-landscape');
}

function apply(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const forced = pref && h > w;
  root.classList.toggle('force-landscape', forced);
  const appW = forced ? h : w;
  const appH = forced ? w : h;
  root.style.setProperty('--app-w', `${appW}px`);
  root.style.setProperty('--app-h', `${appH}px`);
  root.classList.toggle('compact', appH < 520);
  root.classList.toggle('narrow', appW < 760);
}

export function enableForcedLandscape(): void {
  pref = true;
  try {
    localStorage.setItem(PREF_KEY, '1');
  } catch {
    /* ignore */
  }
  apply();
  window.dispatchEvent(new Event('resize'));
}

export async function requestLandscape(): Promise<void> {
  try {
    const el = document.documentElement;
    if (el.requestFullscreen) {
      await el.requestFullscreen({ navigationUI: 'hide' });
      const o = screen.orientation as ScreenOrientation & { lock?: (x: string) => Promise<void> };
      if (o?.lock) {
        await o.lock('landscape');
        return;
      }
    }
  } catch {
    /* iPhone / bị từ chối */
  }
  enableForcedLandscape();
}

export function initOrientation(): void {
  apply();
  window.addEventListener('resize', apply);
  window.visualViewport?.addEventListener('resize', apply);
  window.addEventListener('orientationchange', () => window.setTimeout(apply, 200));
}
