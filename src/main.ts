import './styles.css';
import { GameEngine } from './game/engine';
import { HudOverlay } from './ui/hud';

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

// Clean up cleanly on HMR / unload
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    engine.dispose();
  });
}
