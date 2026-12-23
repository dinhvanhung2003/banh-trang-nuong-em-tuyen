import './styles.css';
import { sound } from './game/audio';
import { GameEngine } from './game/engine';
import { HudOverlay } from './ui/hud';
import { initOrientation, requestLandscape } from './ui/orientation';

initOrientation();

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
const hudRoot = document.getElementById('hud-root');

if (!canvas || !hudRoot) {
  throw new Error('Không tìm thấy phần tử khởi tạo trò chơi.');
}

let hud: HudOverlay;
const engine = new GameEngine(
  canvas,
  (snap) => {
    hud?.render(snap);
  },
  (evt) => {
    hud?.addFloatingText(evt);
  },
);
hud = new HudOverlay(hudRoot, engine);

document.getElementById('btn-force-landscape')?.addEventListener('click', () => {
  sound.unlock();
  void requestLandscape();
});

// Keep Web Audio unlocked across user gestures on iOS/Chrome mobile
['touchend', 'click', 'keydown'].forEach((evt) => {
  window.addEventListener(evt, () => sound.unlock(), { passive: true });
});

// Clean up cleanly on HMR / unload
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    engine.dispose();
  });
}
