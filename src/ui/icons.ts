import type { IngredientId } from '../game/types';

export function ingredientIcon(id: IngredientId): string {
  switch (id) {
    case 'egg':
      return `<svg viewBox="0 0 36 36" fill="none">
        <path d="M18 4C11 4 6 14 6 22c0 6.2 5.4 10 12 10s12-3.8 12-10C30 14 25 4 18 4Z" fill="#FFF8E7" stroke="#A67C52" stroke-width="2.2"/>
        <circle cx="18" cy="21" r="6.2" fill="#FFB703" stroke="#E07A00" stroke-width="1.6"/>
        <circle cx="15.8" cy="18.8" r="1.9" fill="#FFE599"/>
      </svg>`;
    case 'scallion':
      return `<svg viewBox="0 0 36 36" fill="none">
        <ellipse cx="11" cy="21" rx="5.5" ry="4" transform="rotate(-24 11 21)" fill="#4BB543" stroke="#1E6B24" stroke-width="2"/>
        <ellipse cx="11" cy="21" rx="2.5" ry="1.6" transform="rotate(-24 11 21)" fill="#B8F2A6"/>
        <ellipse cx="22" cy="14" rx="6" ry="4.2" transform="rotate(18 22 14)" fill="#5DD152" stroke="#1E6B24" stroke-width="2"/>
        <ellipse cx="22" cy="14" rx="2.6" ry="1.6" transform="rotate(18 22 14)" fill="#C8F7BA"/>
        <ellipse cx="21" cy="25" rx="5.5" ry="3.8" transform="rotate(-8 21 25)" fill="#3E9E39" stroke="#1E6B24" stroke-width="2"/>
        <ellipse cx="21" cy="25" rx="2.2" ry="1.4" transform="rotate(-8 21 25)" fill="#A9ED95"/>
      </svg>`;
    case 'sausage':
      return `<svg viewBox="0 0 36 36" fill="none">
        <ellipse cx="14" cy="22" rx="8" ry="6" transform="rotate(-20 14 22)" fill="#D94848" stroke="#8C2323" stroke-width="2"/>
        <ellipse cx="14" cy="22" rx="5.6" ry="3.8" transform="rotate(-20 14 22)" fill="#F29E8E"/>
        <circle cx="12" cy="21" r="1.2" fill="#FFF1EB"/>
        <circle cx="16.5" cy="22.8" r="1" fill="#FFF1EB"/>
        <ellipse cx="22" cy="14" rx="7.8" ry="5.6" transform="rotate(15 22 14)" fill="#E05555" stroke="#8C2323" stroke-width="2"/>
        <ellipse cx="22" cy="14" rx="5.4" ry="3.5" transform="rotate(15 22 14)" fill="#F6ACA0"/>
        <circle cx="20.5" cy="13.5" r="1.1" fill="#FFF1EB"/>
        <circle cx="24" cy="15" r="0.9" fill="#FFF1EB"/>
      </svg>`;
    case 'pork':
      return `<svg viewBox="0 0 36 36" fill="none">
        <circle cx="12" cy="21" r="5" fill="#B55B3D" stroke="#6E2D18" stroke-width="1.8"/>
        <circle cx="21" cy="14" r="4.8" fill="#C46B49" stroke="#6E2D18" stroke-width="1.8"/>
        <circle cx="23" cy="24" r="5.2" fill="#9E482C" stroke="#6E2D18" stroke-width="1.8"/>
        <circle cx="15" cy="13" r="3.6" fill="#D17B58" stroke="#6E2D18" stroke-width="1.6"/>
        <circle cx="17" cy="23" r="2.8" fill="#E39774"/>
      </svg>`;
    case 'beef':
      return `<svg viewBox="0 0 36 36" fill="none">
        <path d="M8 23c4-5 11-9 18-11l2 4c-6 3-13 7-17 10l-3-3Z" fill="#9E251B" stroke="#59110C" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M10 15c5-3 10-4 16-3l-1 4c-5-1-10 0-14 2l-1-3Z" fill="#B83227" stroke="#59110C" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M14 26c4-2 9-4 14-7l2 3c-5 4-10 6-15 7l-1-3Z" fill="#8C1D16" stroke="#59110C" stroke-width="1.8" stroke-linejoin="round"/>
        <circle cx="18" cy="16" r="1.1" fill="#FFE8A3"/>
        <circle cx="22" cy="21" r="1.1" fill="#FFE8A3"/>
      </svg>`;
    case 'corn':
      return `<svg viewBox="0 0 36 36" fill="none">
        <ellipse cx="12" cy="22" rx="4.5" ry="3.8" transform="rotate(-18 12 22)" fill="#FFD43B" stroke="#C97A00" stroke-width="1.8"/>
        <ellipse cx="19" cy="14" rx="4.5" ry="3.8" transform="rotate(14 19 14)" fill="#FFE066" stroke="#C97A00" stroke-width="1.8"/>
        <ellipse cx="24" cy="23" rx="4.6" ry="3.8" transform="rotate(-8 24 23)" fill="#FCC419" stroke="#C97A00" stroke-width="1.8"/>
        <circle cx="14" cy="15" r="3" fill="#FFD43B" stroke="#C97A00" stroke-width="1.5"/>
        <circle cx="17.5" cy="22" r="2.2" fill="#FFF3BF"/>
      </svg>`;
    case 'shrimp':
      return `<svg viewBox="0 0 36 36" fill="none">
        <path d="M25 11c-6-3-14 0-16 6s1 11 7 12c3 .5 6-.5 7-2.5-2.5.4-5.3-.7-6-3.2-.8-2.8.8-5.9 3.6-6.9 2.3-.8 4.4-.2 5.4-1.6 1-1.4.4-3-1-3.8Z" fill="#F2785C" stroke="#A63A26" stroke-width="2" stroke-linejoin="round"/>
        <path d="M13 15c1.5 1 2.2 2.4 2 4M17 12c.8 1.4 1.1 2.8.8 4.2" stroke="#FFD6C6" stroke-width="1.8" stroke-linecap="round"/>
        <circle cx="22.5" cy="13.2" r="1.2" fill="#3B1A14"/>
      </svg>`;
    case 'cheese':
      return `<svg viewBox="0 0 36 36" fill="none">
        <path d="M6 24L18 8l12 10-3 10H6v-4Z" fill="#FFE066" stroke="#C98A00" stroke-width="2" stroke-linejoin="round"/>
        <path d="M6 24l21 4 3-10H15L6 24Z" fill="#FCC419" stroke="#C98A00" stroke-width="1.6" stroke-linejoin="round"/>
        <circle cx="15" cy="16" r="2.2" fill="#D99B00"/>
        <circle cx="22" cy="22" r="2" fill="#D99B00"/>
        <circle cx="12" cy="23.5" r="1.5" fill="#D99B00"/>
      </svg>`;
    case 'floss':
      return `<svg viewBox="0 0 36 36" fill="none">
        <path d="M9 24c-2-3 0-7 3-7 0-4 4-7 7-5 3-3 8 0 8 4 3 1 4 5 1 8-2 2-6 3-10 3s-7-1-9-3Z" fill="#E3A857" stroke="#996124" stroke-width="2" stroke-linejoin="round"/>
        <path d="M12 20c2-2 4-1 5 1M17 15c2-1 4 0 5 2M15 24c3-1 6-1 8 0" stroke="#F8DFB4" stroke-width="1.8" stroke-linecap="round"/>
      </svg>`;
    case 'chili':
      return `<svg viewBox="0 0 36 36" fill="none">
        <path d="M15 6h6l2 5H13l2-5Z" fill="#FFD43B" stroke="#9C1D1D" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M18 3l2 3h-4l2-3Z" fill="#E03131"/>
        <rect x="11" y="11" width="14" height="20" rx="5" fill="#E03131" stroke="#8C1414" stroke-width="2"/>
        <rect x="14" y="16" width="8" height="9" rx="2" fill="#FFF4E6"/>
        <path d="M18 18c1.6 1.5 2 3.2 0 5-2-1.8-1.6-3.5 0-5Z" fill="#E03131"/>
      </svg>`;
    case 'mayo':
      return `<svg viewBox="0 0 36 36" fill="none">
        <path d="M15 6h6l2 5H13l2-5Z" fill="#E03131" stroke="#B08938" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M18 3l2 3h-4l2-3Z" fill="#FFF3BF"/>
        <rect x="11" y="11" width="14" height="20" rx="5" fill="#FFF6D6" stroke="#B08938" stroke-width="2"/>
        <rect x="14" y="16" width="8" height="9" rx="2" fill="#4C9AFF"/>
        <circle cx="18" cy="20.5" r="2.2" fill="#FFE066"/>
      </svg>`;
    case 'pepper':
      return `<svg viewBox="0 0 36 36" fill="none">
        <path d="M13 8c0-2 2-3.5 5-3.5s5 1.5 5 3.5h-10Z" fill="#CBD5E1" stroke="#475569" stroke-width="1.8"/>
        <rect x="11.5" y="8" width="13" height="21" rx="4" fill="#E2E8F0" stroke="#475569" stroke-width="2"/>
        <path d="M12.5 16h11v10a2.5 2.5 0 0 1-2.5 2.5h-6a2.5 2.5 0 0 1-2.5-2.5V16Z" fill="#4B423A"/>
        <circle cx="16" cy="20" r="1.2" fill="#1C1917"/>
        <circle cx="20" cy="22" r="1.3" fill="#A8A29E"/>
        <circle cx="15" cy="25" r="1.1" fill="#1C1917"/>
        <circle cx="20.5" cy="18.5" r="1" fill="#D6D3D1"/>
      </svg>`;
    case 'sate':
      return `<svg viewBox="0 0 36 36" fill="none">
        <path d="M23 5l5 2-6 10" stroke="#CBD5E1" stroke-width="2.2" stroke-linecap="round"/>
        <rect x="10" y="9" width="16" height="4" rx="1.5" fill="#94A3B8" stroke="#475569" stroke-width="1.6"/>
        <rect x="9" y="13" width="18" height="17" rx="4.5" fill="#FF7B3B" stroke="#7F1D1D" stroke-width="2"/>
        <path d="M10.5 18h15v8.5a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3V18Z" fill="#B91C1C"/>
        <circle cx="15" cy="23" r="1.4" fill="#FACC15"/>
        <circle cx="20" cy="21" r="1.2" fill="#FACC15"/>
        <circle cx="18" cy="26.5" r="1.3" fill="#FDE047"/>
      </svg>`;
  }
}

export const UI_ICONS = {
  coin: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9.5" fill="#FFC83D" stroke="#A66500" stroke-width="2"/><circle cx="12" cy="12" r="6" stroke="#FFE999" stroke-width="1.6"/><path d="M12 7.5v9M9.8 10h4.4" stroke="#8F5400" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  star: `<svg viewBox="0 0 24 24" fill="#FFC83D" stroke="#A66500" stroke-width="1.6"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9L12 2.5Z" stroke-linejoin="round"/></svg>`,
  fan: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 21v-4" stroke="#7A4820" stroke-width="2.4" stroke-linecap="round"/><path d="M3 12c0-5 4-9 9-9s9 4 9 9c0 3-2 5-5 5H8c-3 0-5-2-5-5Z" fill="#E9B872" stroke="#8A5422" stroke-width="1.9"/><path d="M12 3v14M7 6l5 11M17 6l-5 11" stroke="#B87A35" stroke-width="1.4"/></svg>`,
  rotate: `<svg viewBox="0 0 24 24" fill="none"><path d="M20 12a8 8 0 1 1-2.3-5.7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M20 4v5h-5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  serve: `<svg viewBox="0 0 24 24" fill="none"><path d="M4 15a8 8 0 0 1 16 0H4Z" fill="#F2BE68" stroke="#8F5319" stroke-width="2" stroke-linejoin="round"/><path d="M7 14c1.5-2 4-2.5 5-2M13 12c1.5 0 3 .8 4 2" stroke="#E03131" stroke-width="1.8" stroke-linecap="round"/><path d="M6 19h12" stroke="#8F5319" stroke-width="2" stroke-linecap="round"/></svg>`,
  trash: `<svg viewBox="0 0 24 24" fill="none"><path d="M5 7h14M9 7V5h6v2M7 7l1 13h8l1-13" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  soundOn: `<svg viewBox="0 0 24 24" fill="none"><path d="M4 10v4h4l5 4V6L8 10H4Z" fill="currentColor"/><path d="M16 9.5a4 4 0 0 1 0 5M18.5 7a7.5 7.5 0 0 1 0 10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  soundOff: `<svg viewBox="0 0 24 24" fill="none"><path d="M4 10v4h4l5 4V6L8 10H4Z" fill="currentColor" opacity="0.65"/><path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  music: `<svg viewBox="0 0 24 24" fill="none"><path d="M9 17V6l11-2v11" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.5" cy="17.5" r="2.5" fill="currentColor"/><circle cx="17.5" cy="15.5" r="2.5" fill="currentColor"/></svg>`,
  playlist: `<svg viewBox="0 0 24 24" fill="none"><path d="M4 6h11M4 11h11M4 16h7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M17 9v8.5M17 9l4-1.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="15.5" cy="17.5" r="2" fill="currentColor"/></svg>`,
  next: `<svg viewBox="0 0 24 24" fill="none"><path d="M4 6l7 6-7 6V6ZM11 6l7 6-7 6V6Z" fill="currentColor"/><rect x="18.5" y="6" width="2.2" height="12" rx="1" fill="currentColor"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" fill="none"><rect x="6" y="5" width="4.5" height="14" rx="1.5" fill="currentColor"/><rect x="13.5" y="5" width="4.5" height="14" rx="1.5" fill="currentColor"/></svg>`,
  paper: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" fill="#FFF7DF" stroke="#B68B4C" stroke-width="1.8"/><path d="M5 10h14M5 14h14M10 5v14M14 5v14" stroke="#E5D1A8" stroke-width="1.2"/></svg>`,
};
