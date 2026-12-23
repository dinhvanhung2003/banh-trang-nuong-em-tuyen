import { formatVND, INGREDIENT_MAP, INGREDIENTS, UPGRADES } from '../game/constants';
import type { GameEngine } from '../game/engine';
import { PIANO_TRACKS } from '../game/music';
import type { FloatingTextEvent, HudSnapshot } from '../game/types';
import { ingredientIcon, UI_ICONS } from './icons';

export class HudOverlay {
  private readonly root: HTMLElement;
  private readonly engine: GameEngine;
  private readonly bubblesLayer: HTMLDivElement;
  private readonly floatsLayer: HTMLDivElement;
  private readonly topLayer: HTMLDivElement;
  private readonly dockLayer: HTMLDivElement;
  private readonly actionLayer: HTMLDivElement;
  private readonly sideLayer: HTMLDivElement;
  private readonly joyLayer: HTMLDivElement;
  private readonly overlayLayer: HTMLDivElement;
  private readonly musicLayer: HTMLDivElement;
  private readonly tipEl: HTMLDivElement;

  private lastPhase = '';
  private lastTopKey = '';
  private lastDockKey = '';
  private lastSideKey = '';
  private lastOverlayKey = '';
  private lastBubblesSig = '';
  private musicPanelOpen = false;
  private lastMusicKey = '';
  private lastSnap: HudSnapshot | null = null;
  private readonly isTouch = window.matchMedia('(pointer: coarse)').matches;

  constructor(root: HTMLElement, engine: GameEngine) {
    this.root = root;
    this.engine = engine;

    this.bubblesLayer = el('div', 'bubbles-layer');
    this.floatsLayer = el('div', 'bubbles-layer');
    this.topLayer = el('div');
    this.tipEl = el('div', 'tip-toast');
    this.dockLayer = el('div', 'bottom-dock');
    this.actionLayer = el('div', 'action-dock');
    this.sideLayer = el('div');
    this.joyLayer = el('div', 'joystick-layer');
    this.overlayLayer = el('div');
    this.musicLayer = el('div', 'music-panel-layer');

    this.dockLayer.append(this.tipEl);
    this.root.append(
      this.bubblesLayer,
      this.floatsLayer,
      this.topLayer,
      this.dockLayer,
      this.actionLayer,
      this.sideLayer,
      this.joyLayer,
      this.overlayLayer,
      this.musicLayer,
    );

    this.joyLayer.innerHTML = '<div class="joystick"><div class="joy-knob"></div></div>';
    this.joyLayer.style.display = 'none';
    const joy = this.joyLayer.querySelector<HTMLDivElement>('.joystick')!;
    const knob = this.joyLayer.querySelector<HTMLDivElement>('.joy-knob')!;
    let joyId: number | null = null;
    const R = 40;
    const updateJoy = (e: PointerEvent): void => {
      const rect = joy.getBoundingClientRect();
      const sx = e.clientX - (rect.left + rect.width / 2);
      const sy = e.clientY - (rect.top + rect.height / 2);
      const forced = document.documentElement.classList.contains('force-landscape');
      let lx = forced ? sy : sx;
      let ly = forced ? -sx : sy;
      const len = Math.hypot(lx, ly);
      if (len > R) {
        lx = (lx / len) * R;
        ly = (ly / len) * R;
      }
      knob.style.transform = `translate(${lx}px, ${ly}px)`;
      this.engine.setMoveInput(lx / R, -ly / R);
    };
    const endJoy = (e: PointerEvent): void => {
      if (joyId !== e.pointerId) return;
      joyId = null;
      knob.style.transform = 'translate(0px, 0px)';
      this.engine.setMoveInput(0, 0);
    };
    joy.addEventListener('pointerdown', (e) => {
      joyId = e.pointerId;
      joy.setPointerCapture(e.pointerId);
      updateJoy(e);
      e.preventDefault();
    });
    joy.addEventListener('pointermove', (e) => {
      if (joyId === e.pointerId) updateJoy(e);
    });
    joy.addEventListener('pointerup', endJoy);
    joy.addEventListener('pointercancel', endJoy);
  }

  public addFloatingText(evt: FloatingTextEvent): void {
    const node = document.createElement('div');
    node.className = 'float-pop';
    node.style.left = `${evt.x}px`;
    node.style.top = `${evt.y}px`;
    node.innerHTML = `
      <div class="float-pop-main" style="color:${evt.color}">${evt.text}</div>
      ${evt.subText ? `<div class="float-pop-sub">${evt.subText}</div>` : ''}
    `;
    this.floatsLayer.appendChild(node);
    window.setTimeout(() => node.remove(), 1400);
  }

  private toggleMusicPanel(open?: boolean): void {
    this.musicPanelOpen = open ?? !this.musicPanelOpen;
    this.lastMusicKey = '';
    if (this.lastSnap) this.renderMusicPanel(this.lastSnap);
  }

  private renderMusicPanel(snap: HudSnapshot): void {
    const key = `${this.musicPanelOpen}|${snap.currentTrack}|${snap.musicMuted}|${snap.muted}`;
    if (key === this.lastMusicKey) return;
    this.lastMusicKey = key;
    if (!this.musicPanelOpen) {
      this.musicLayer.innerHTML = '';
      return;
    }
    const playing = !snap.musicMuted && !snap.muted;
    const group = (g: 'classic' | 'xmas') =>
      PIANO_TRACKS.map((t, i) =>
        t.group !== g
          ? ''
          : `
      <button class="music-track ${i === snap.currentTrack ? 'active' : ''}" data-track="${i}">
        <span class="mt-title">${t.title}</span>
        <span class="mt-sub">${t.composer}</span>
        ${i === snap.currentTrack && playing ? '<span class="mt-eq">♪</span>' : ''}
      </button>`,
      ).join('');
    this.musicLayer.innerHTML = `
      <div class="music-panel-backdrop" data-close="1"></div>
      <div class="music-panel">
        <div class="music-panel-head"><span>Chọn nhạc nền</span><button class="music-close" data-close="1">✕</button></div>
        <div class="music-group-title">🎹 Piano huyền thoại</div>
        ${group('classic')}
        <div class="music-group-title">🎄 Nhạc Giáng sinh</div>
        ${group('xmas')}
        <button class="music-off-btn" id="music-toggle-btn">${snap.musicMuted ? 'Bật nhạc nền' : 'Tắt nhạc nền'}</button>
      </div>`;
    this.musicLayer.querySelectorAll<HTMLElement>('[data-track]').forEach((b) =>
      b.addEventListener('click', () => this.engine.selectMusicTrack(Number(b.dataset.track))),
    );
    this.musicLayer.querySelectorAll<HTMLElement>('[data-close]').forEach((b) =>
      b.addEventListener('click', () => this.toggleMusicPanel(false)),
    );
    this.musicLayer.querySelector('#music-toggle-btn')?.addEventListener('click', () => this.engine.toggleMusic());
  }

  public render(snap: HudSnapshot): void {
    this.lastSnap = snap;
    this.renderMusicPanel(snap);

    // 1. Title Screen
    if (snap.phase === 'title') {
      this.topLayer.innerHTML = '';
      this.tipEl.style.display = 'none';
      this.dockLayer.innerHTML = '';
      this.actionLayer.innerHTML = '';
      this.sideLayer.innerHTML = '';
      this.bubblesLayer.innerHTML = '';
      this.joyLayer.style.display = 'none';
      document.documentElement.classList.remove('walk-mode');
      this.lastTopKey = '';
      this.lastDockKey = '';
      this.lastSideKey = '';
      this.lastOverlayKey = '';
      this.lastBubblesSig = '';

      if (this.lastPhase !== 'title') {
        this.lastPhase = 'title';
        this.overlayLayer.innerHTML = `
          <div class="title-overlay">
            <div class="title-plaque">
              <div class="title-badge">Quán Hẻm Xưa • 3D</div>
              <h1 class="title-heading">Bánh Tráng Nướng Em Tuyền</h1>
              <p class="title-sub">Nướng than hồng, tráng trứng, nựng Cậu Vàng & đón khách vui vẻ!</p>
            </div>
            <div class="title-actions">
              <button class="btn-primary" id="btn-start-shift">Mở Hàng Ngay</button>
              <button class="btn-secondary" id="btn-start-free">Chơi Tự Do</button>
              <button class="btn-secondary" id="btn-title-music">♪ Chọn nhạc</button>
            </div>
          </div>
        `;
        this.overlayLayer.querySelector('#btn-start-shift')?.addEventListener('click', () => {
          this.engine.startGame('shift', true);
        });
        this.overlayLayer.querySelector('#btn-start-free')?.addEventListener('click', () => {
          this.engine.startGame('free', true);
        });
        this.overlayLayer.querySelector('#btn-title-music')?.addEventListener('click', () => {
          this.toggleMusicPanel(true);
        });
      }
      return;
    }

    this.lastPhase = snap.phase;

    const walk = snap.phase === 'playing' && snap.viewMode !== 'counter';
    document.documentElement.classList.toggle('walk-mode', walk);
    const showJoy = walk && this.isTouch;
    if ((this.joyLayer.style.display !== 'none') !== showJoy) {
      this.joyLayer.style.display = showJoy ? '' : 'none';
      if (!showJoy) this.engine.setMoveInput(0, 0);
    }
    const sideKey = `${snap.phase}|${snap.viewMode}|${snap.dogHungry}`;
    if (sideKey !== this.lastSideKey) {
      this.lastSideKey = sideKey;
      if (snap.phase !== 'playing') {
        this.sideLayer.innerHTML = '';
      } else {
        const viewLabel = snap.viewMode === 'counter' ? 'Quầy' : snap.viewMode === 'first' ? 'Thứ 1' : 'Thứ 3';
        this.sideLayer.innerHTML = `
          <div class="side-dock">
            <button class="side-btn" id="btn-view" title="Đổi góc nhìn (V)">🎥<span>${viewLabel}</span></button>
            <button class="side-btn" id="btn-pet" title="Nựng Cậu Vàng (G)">🐾<span>Nựng</span></button>
            <button class="side-btn ${snap.dogHungry ? 'alert' : ''}" id="btn-feed" title="Cho Cậu Vàng ăn (H)">🦴<span>Cho ăn</span></button>
            <button class="side-btn" id="btn-bark" title="Bảo Cậu Vàng sủa (B)">🐶<span>Sủa</span></button>
          </div>`;
        this.sideLayer.querySelector('#btn-view')?.addEventListener('click', () => this.engine.cycleViewMode());
        this.sideLayer.querySelector('#btn-pet')?.addEventListener('click', () => this.engine.petDog());
        this.sideLayer.querySelector('#btn-feed')?.addEventListener('click', () => this.engine.feedDog());
        this.sideLayer.querySelector('#btn-bark')?.addEventListener('click', () => this.engine.dogBark());
      }
    }

    // 2. Top Status Bar (only rebuild when values actually change so clicks are never dropped)
    const topKey = `${snap.mode}|${snap.day}|${snap.timeLabel}|${snap.coins}|${snap.rating.toFixed(1)}|${snap.combo}|${snap.muted}|${snap.musicMuted}|${snap.nowPlaying}`;
    if (topKey !== this.lastTopKey) {
      this.lastTopKey = topKey;
      this.topLayer.innerHTML = `
        <div class="top-bar">
          <div class="hud-group">
            <div class="stat-pill day">
              <span>${snap.mode === 'free' ? 'Bán Vui Vẻ' : `Ngày ${snap.day}`}</span>
              <span style="opacity:0.65">•</span>
              <span>${snap.timeLabel}</span>
            </div>
            <div class="stat-pill money">
              ${UI_ICONS.coin}
              <span>${formatVND(snap.coins)}</span>
            </div>
            <div class="stat-pill">
              ${UI_ICONS.star}
              <span>${snap.rating.toFixed(1)}</span>
            </div>
            ${
              snap.combo > 1
                ? `<div class="stat-pill combo"><span>Chuỗi x${snap.combo}</span></div>`
                : ''
            }
          </div>
          <div class="hud-group">
            ${snap.nowPlaying ? `<button class="now-playing" id="btn-now-playing" title="Chọn nhạc">♪ ${snap.nowPlaying}</button>` : ''}
            <button class="icon-btn ${snap.musicMuted ? 'off' : ''}" id="btn-music" title="Nhạc nền">
              ${UI_ICONS.music}
            </button>
            <button class="icon-btn" id="btn-music-list" title="Chọn nhạc">
              ${UI_ICONS.playlist}
            </button>
            <button class="icon-btn" id="btn-next-track" title="Bài tiếp theo">
              ${UI_ICONS.next}
            </button>
            <button class="icon-btn ${snap.muted ? 'off' : ''}" id="btn-mute" title="Âm thanh">
              ${snap.muted ? UI_ICONS.soundOff : UI_ICONS.soundOn}
            </button>
            <button class="icon-btn" id="btn-pause" title="Tạm dừng">
              ${UI_ICONS.pause}
            </button>
          </div>
        </div>
      `;
      this.topLayer.querySelector('#btn-now-playing')?.addEventListener('click', () => this.toggleMusicPanel());
      this.topLayer.querySelector('#btn-music')?.addEventListener('click', () => this.engine.toggleMusic());
      this.topLayer.querySelector('#btn-music-list')?.addEventListener('click', () => this.toggleMusicPanel());
      this.topLayer.querySelector('#btn-next-track')?.addEventListener('click', () => this.engine.nextMusicTrack());
      this.topLayer.querySelector('#btn-mute')?.addEventListener('click', () => this.engine.toggleMute());
      this.topLayer.querySelector('#btn-pause')?.addEventListener('click', () => this.engine.togglePause());
    }

    // 3. Concise live hint toast
    if (snap.phase === 'playing') {
      this.tipEl.style.display = '';
      this.tipEl.textContent = snap.statusTip;
    } else {
      this.tipEl.style.display = 'none';
    }

    // 4. 3D-Projected Customer Order Bubbles & Grill Cook Gauges
    let bHtml = '';
    if (snap.phase === 'playing') {
      for (const order of snap.orders) {
        if (!order.screenPos.visible) continue;
        const left = Math.round(order.screenPos.x);
        const top = Math.round(order.screenPos.y);
        const scale = Math.max(0.05, order.bubbleScale).toFixed(2);
        const cls = [
          'order-bubble',
          order.isVip ? 'vip' : '',
          order.state === 'happy' ? 'happy' : '',
          order.state === 'angry' ? 'angry' : '',
        ]
          .filter(Boolean)
          .join(' ');

        if (order.state === 'happy' || order.state === 'angry') {
          bHtml += `
            <div class="${cls}" style="left:${left}px;top:${top}px;transform:translate(-50%,-100%) scale(${scale})">
              <div class="reaction-pill">${order.reactionText}</div>
            </div>
          `;
        } else {
          const pct = Math.max(0, Math.min(100, Math.round(order.patience * 100)));
          const patClass = pct > 55 ? '' : pct > 28 ? 'mid' : 'low';
          const chips = order.required
            .map(
              (id) =>
                `<div class="order-chip ${order.matched[id] ? 'done' : ''}" title="${INGREDIENT_MAP[id].name}">${ingredientIcon(id)}</div>`,
            )
            .join('');
          bHtml += `
            <div class="${cls}" style="left:${left}px;top:${top}px;transform:translate(-50%,-100%) scale(${scale})">
              <div class="order-header">
                <span>${order.name}${order.isVip ? ' <span class="vip-tag">VIP</span>' : ''}</span>
                <span>${formatVND(order.price)}</span>
              </div>
              ${order.speechLine ? `<div class="order-quote">“${order.speechLine}”</div>` : ''}
              <div class="order-icons">${chips}</div>
              ${
                snap.mode === 'shift'
                  ? `<div class="patience-track"><div class="patience-fill ${patClass}" style="width:${pct}%"></div></div>`
                  : ''
              }
            </div>
          `;
        }
      }

      for (const g of snap.grills) {
        if (!g.unlocked || !g.hasPaper || !g.screenPos.visible) continue;
        const left = Math.round(g.screenPos.x);
        const top = Math.round(g.screenPos.y);
        const pct = Math.min(100, Math.round((g.cookProgress / 1.04) * 100));
        const lbl =
          g.status === 'burnt'
            ? 'Cháy!'
            : g.status === 'burning'
              ? 'Sắp cháy!'
              : g.status === 'golden'
                ? 'Giòn rồi!'
                : g.status === 'cooking'
                  ? 'Đang chín'
                  : 'Mới đặt';
        const lCls =
          g.status === 'golden'
            ? 'golden'
            : g.status === 'burning' || g.status === 'burnt'
              ? 'burning'
              : '';
        const fillCol =
          g.status === 'burnt' || g.status === 'burning'
            ? '#ff5252'
            : g.status === 'golden'
              ? '#69f0ae'
              : '#ffd43b';
        bHtml += `
          <div class="grill-badge ${snap.selectedGrill === g.index ? 'selected' : ''}"
               data-grill="${g.index}"
               style="left:${left}px;top:${top}px">
            <div class="cook-bar-wrap">
              <div class="cook-sweet-zone"></div>
              <div class="cook-bar-fill" style="width:${pct}%;background:${fillCol}"></div>
            </div>
            <span class="cook-label ${lCls}">${lbl}</span>
          </div>
        `;
      }
    }
    if (bHtml !== this.lastBubblesSig) {
      this.lastBubblesSig = bHtml;
      this.bubblesLayer.innerHTML = bHtml;
      this.bubblesLayer.querySelectorAll<HTMLElement>('[data-grill]').forEach((node) => {
        node.addEventListener('click', () => {
          this.engine.selectGrill(Number(node.dataset.grill));
        });
      });
    }

    // 5. Bottom Tactile Dock (rebuild only when state relevant to dock buttons changes)
    const dockKey = `${snap.phase}|${snap.activeTool}|${snap.fanActive}|${snap.unlockedIngredients.join(',')}|${snap.selectedGrill}`;
    if (snap.phase === 'playing' && dockKey !== this.lastDockKey) {
      this.lastDockKey = dockKey;
      const unlockedSet = new Set(snap.unlockedIngredients);
      const ingButtons = INGREDIENTS.map((ing) => {
        const isUnlocked = unlockedSet.has(ing.id);
        const active = snap.activeTool === ing.id;
        return `
          <button class="ing-btn ${active ? 'active' : ''} ${isUnlocked ? '' : 'locked'}"
                  data-tool="${ing.id}"
                  title="${isUnlocked ? `${ing.name} (${ing.hotkey}) — ${ing.hint}` : `Mở khóa vào Ngày ${ing.unlockDay}`}">
            <span class="hotkey">${ing.hotkey}</span>
            ${ingredientIcon(ing.id)}
            <span>${ing.shortName}</span>
          </button>
        `;
      }).join('');

      this.dockLayer.innerHTML = `
        <div class="dock-row">
          <button class="ing-btn ${snap.activeTool === 'paper' ? 'active' : ''}" data-tool="paper" title="Đặt bánh tráng mới (0)">
            <span class="hotkey">0</span>
            ${UI_ICONS.paper}
            <span>Đặt bánh</span>
          </button>
          <div class="dock-divider"></div>
          ${ingButtons}
        </div>
      `;
      this.dockLayer.prepend(this.tipEl);

      this.actionLayer.innerHTML = `
        <button class="action-btn trash" id="act-trash" title="Bỏ bánh hỏng (Backspace)">
          ${UI_ICONS.trash}
          <span>Bỏ</span>
        </button>
        <button class="action-btn rotate" id="act-rotate" title="Xoay đều bánh (R)">
          ${UI_ICONS.rotate}
          <span>Xoay</span>
        </button>
        <button class="action-btn fan ${snap.fanActive ? 'boosting' : ''}" id="act-fan" title="Quạt than hồng (F)">
          ${UI_ICONS.fan}
          <span>Quạt</span>
        </button>
        <button class="action-btn serve" id="act-serve" title="Gấp đôi & Giao khách (Space)">
          ${UI_ICONS.serve}
          <span>Gấp &amp; Giao</span>
        </button>
      `;

      this.dockLayer.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.engine.selectTool(btn.dataset.tool as never);
        });
      });
      this.actionLayer.querySelector('#act-fan')?.addEventListener('click', () => this.engine.triggerFan());
      this.actionLayer.querySelector('#act-rotate')?.addEventListener('click', () => this.engine.rotateSelectedGrill());
      this.actionLayer.querySelector('#act-serve')?.addEventListener('click', () => this.engine.serveSelectedGrill());
      this.actionLayer.querySelector('#act-trash')?.addEventListener('click', () => this.engine.trashSelectedGrill());
    } else if (snap.phase !== 'playing') {
      this.dockLayer.innerHTML = '';
      this.actionLayer.innerHTML = '';
      this.dockLayer.appendChild(this.tipEl);
      this.lastDockKey = '';
    }

    // 6. Pause / Day-End Upgrade Shop Modals
    const ovKey =
      snap.phase === 'dayEnd'
        ? `end|${snap.day}|${snap.coins}|${JSON.stringify(snap.upgrades)}`
        : snap.phase;
    if (ovKey === this.lastOverlayKey) return;
    this.lastOverlayKey = ovKey;

    if (snap.phase === 'paused') {
      this.overlayLayer.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-card" style="max-width:420px;text-align:center">
            <h2 class="modal-title">Tạm Dừng</h2>
            <p style="margin:10px 0 20px;color:rgba(255,238,204,0.85);font-size:14px;line-height:1.5">
              Phím tắt: <b>0</b> đặt bánh • <b>1–8</b> nhân & sốt • <b>F</b> quạt • <b>R</b> xoay • <b>Space</b> gấp & giao • <b>V</b> đổi góc nhìn • <b>WASD</b> đi lại • <b>Q/E</b> xoay người • <b>G</b> nựng • <b>H</b> cho ăn • <b>B</b> sủa
            </p>
            <div class="modal-actions">
              <button class="btn-primary" id="btn-resume">Tiếp Tục Bán</button>
              <button class="btn-secondary" id="btn-home">Về Trang Chủ</button>
            </div>
          </div>
        </div>
      `;
      this.overlayLayer.querySelector('#btn-resume')?.addEventListener('click', () => this.engine.togglePause());
      this.overlayLayer.querySelector('#btn-home')?.addEventListener('click', () => this.engine.returnToTitle());
      return;
    }

    if (snap.phase === 'dayEnd' && snap.lastSummary) {
      const s = snap.lastSummary;
      const starsHtml = [1, 2, 3]
        .map((n) => `<span>${n > s.stars ? UI_ICONS.star.replace('<svg', '<svg class="dim"') : UI_ICONS.star}</span>`)
        .join('');

      const upgradesHtml = UPGRADES.map((u) => {
        const owned = snap.upgrades[u.id];
        const canBuy = !owned && snap.coins >= u.cost;
        return `
          <div class="upgrade-item">
            <div>
              <div class="upgrade-name">${u.name}<span class="upgrade-tag">${u.benefitTag}</span></div>
              <div class="upgrade-desc">${u.desc}</div>
            </div>
            <button class="buy-btn ${owned ? 'owned' : ''}" data-buy="${u.id}" ${owned || !canBuy ? 'disabled' : ''}>
              ${owned ? 'Đã sở hữu' : formatVND(u.cost)}
            </button>
          </div>
        `;
      }).join('');

      this.overlayLayer.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-card">
            <h2 class="modal-title">Tổng Kết Ngày ${s.day}</h2>
            <div class="stars-row">${starsHtml}</div>
            <div class="summary-grid">
              <div class="summary-box">
                <div class="val">${s.served}</div>
                <div class="lbl">Khách đã phục vụ</div>
              </div>
              <div class="summary-box">
                <div class="val">${s.perfectCount}</div>
                <div class="lbl">Bánh hoàn hảo</div>
              </div>
              <div class="summary-box">
                <div class="val">${formatVND(s.totalCoins)}</div>
                <div class="lbl">Doanh thu + boa</div>
              </div>
            </div>
            <div class="shop-title">
              <span>Nâng cấp xe bánh tráng</span>
              <span style="color:#ffe066">${formatVND(snap.coins)}</span>
            </div>
            <div class="upgrade-list">${upgradesHtml}</div>
            <div class="modal-actions">
              <button class="btn-primary" id="btn-next-day">Mở Hàng Ngày ${s.day + 1}</button>
              <button class="btn-secondary" id="btn-end-free">Chơi Tự Do</button>
            </div>
          </div>
        </div>
      `;
      this.overlayLayer.querySelectorAll<HTMLButtonElement>('[data-buy]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.engine.buyUpgrade(btn.dataset.buy as never);
        });
      });
      this.overlayLayer.querySelector('#btn-next-day')?.addEventListener('click', () => this.engine.startNextDay());
      this.overlayLayer.querySelector('#btn-end-free')?.addEventListener('click', () => this.engine.startGame('free', false));
      return;
    }

    this.overlayLayer.innerHTML = '';
  }
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}
