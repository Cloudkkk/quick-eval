export const TITLE_EMBLEM_SVG = `
<svg viewBox="0 0 420 154" width="380" height="140" aria-label="PLANET COIL!" role="img">
  <defs>
    <filter id="comicDrop" x="-10%" y="-10%" width="130%" height="130%">
      <feDropShadow dx="6" dy="6" stdDeviation="0" flood-color="#18181b" />
    </filter>
  </defs>
  <polygon
    points="210,4 244,28 294,10 310,42 368,26 358,64 408,76 364,104 390,140 328,128 308,150 256,128 210,148 164,128 112,150 92,128 30,140 56,104 12,76 62,64 52,26 110,42 126,10 176,28"
    fill="#ffe14d"
    stroke="#18181b"
    stroke-width="6"
    stroke-linejoin="round"
    filter="url(#comicDrop)"
  />
  <g transform="rotate(-3 210 78)">
    <text x="210" y="69" text-anchor="middle" font-family="'Arial Black', 'Trebuchet MS', system-ui, sans-serif" font-weight="900" font-size="44" letter-spacing="2" fill="#18181b" stroke="#18181b" stroke-width="11" stroke-linejoin="round">PLANET</text>
    <text x="210" y="69" text-anchor="middle" font-family="'Arial Black', 'Trebuchet MS', system-ui, sans-serif" font-weight="900" font-size="44" letter-spacing="2" fill="#ff5c4d">PLANET</text>
    <text x="210" y="116" text-anchor="middle" font-family="'Arial Black', 'Trebuchet MS', system-ui, sans-serif" font-weight="900" font-size="48" letter-spacing="3" fill="#18181b" stroke="#18181b" stroke-width="11" stroke-linejoin="round">COIL!</text>
    <text x="210" y="116" text-anchor="middle" font-family="'Arial Black', 'Trebuchet MS', system-ui, sans-serif" font-weight="900" font-size="48" letter-spacing="3" fill="#4ce06c">COIL!</text>
  </g>
</svg>
`;

export const ICONS = {
  day: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#18181b" stroke-width="2.3" stroke-linecap="round"><circle cx="12" cy="12" r="4.5" fill="#ffd43b"/><path d="M12 2.5v2.3M12 19.2v2.3M4.6 4.6l1.7 1.7M17.7 17.7l1.7 1.7M2.5 12h2.3M19.2 12h2.3M4.6 19.4l1.7-1.7M17.7 6.3l1.7-1.7"/></svg>`,
  sunset: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#18181b" stroke-width="2.3" stroke-linecap="round"><path d="M4 17h16"/><path d="M6.5 17a5.5 5.5 0 0 1 11 0" fill="#ff8c42"/><path d="M12 4.5v3M6.2 7.5l2 2M17.8 7.5l-2 2M7 20.5h10"/></svg>`,
  night: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#18181b" stroke-width="2.2" stroke-linecap="round"><path d="M19.5 14.2A7.5 7.5 0 0 1 9.8 4.5a7.5 7.5 0 1 0 9.7 9.7Z" fill="#ffe066"/><circle cx="17.5" cy="6.2" r="1.1" fill="#18181b"/></svg>`,
  soundOn: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#18181b" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h4.2L13.5 5v14l-5.3-4.5H4z" fill="#38bdf8"/><path d="M16.8 8.8a4.5 4.5 0 0 1 0 6.4M19.5 6.3a8 8 0 0 1 0 11.4"/></svg>`,
  soundOff: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#18181b" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h4.2L13.5 5v14l-5.3-4.5H4z" fill="#cbd5e1"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/></svg>`,
  ink: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#18181b" stroke-width="2" stroke-linejoin="round"><polygon points="12,2 14.8,7.8 21,6.5 17.5,12 21.5,17.2 15,16.5 12,22 9,16.5 2.5,17.2 6.5,12 3,6.5 9.2,7.8" fill="#ff6b6b"/></svg>`,
  globe: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#18181b" stroke-width="2.1"><circle cx="12" cy="12" r="8.5" fill="#4cc9f0"/><path d="M7.5 6.5c1.5 2 1.2 4.5-.5 6.2M15 5.2c-.8 2.2.8 4.4 2.8 5.2M6 15.5c3-1.2 6.5-1.2 11.5.2" stroke="#22c55e" stroke-width="3.2" stroke-linecap="round"/><circle cx="12" cy="12" r="8.5"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" width="20" height="20" fill="#18181b"><rect x="6" y="5" width="4.2" height="14" rx="1.4"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.4"/></svg>`,
  play: `<svg viewBox="0 0 24 24" width="20" height="20" fill="#18181b"><polygon points="7,4.5 20,12 7,19.5"/></svg>`,
  star: `<svg viewBox="0 0 24 24" width="18" height="18" fill="#ffd43b" stroke="#18181b" stroke-width="2" stroke-linejoin="round"><polygon points="12,2.5 15,8.6 21.6,9.5 16.8,14.1 18,20.7 12,17.5 6,20.7 7.2,14.1 2.4,9.5 9,8.6"/></svg>`,
  apple: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#18181b" stroke-width="2"><path d="M12 7c-3.5-1.5-7 1.3-6.5 6.2.5 4.2 3.2 7.3 6.5 7.3s6-3.1 6.5-7.3C19 8.3 15.5 5.5 12 7z" fill="#ef233c"/><path d="M12 6.5c.3-2 1.4-3.3 3-3.5" stroke-linecap="round"/><ellipse cx="15.3" cy="5.5" rx="2.4" ry="1.3" transform="rotate(-20 15.3 5.5)" fill="#4ade80"/></svg>`,
  trophy: `<svg viewBox="0 0 24 24" width="18" height="18" fill="#ffd43b" stroke="#18181b" stroke-width="2" stroke-linejoin="round"><path d="M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" fill="none"/><path d="M12 14v4M8.5 20h7"/></svg>`,
  bolt: `<svg viewBox="0 0 24 24" width="16" height="16" fill="#38bdf8" stroke="#18181b" stroke-width="2" stroke-linejoin="round"><polygon points="13,2 4.5,13.5 11.5,13.5 10.5,22 19.5,10.5 12.5,10.5"/></svg>`,
};

export function renderSkinBadgeSvg(skinId) {
  if (skinId === 'emerald') {
    return `<svg viewBox="0 0 64 48" width="54" height="40"><ellipse cx="32" cy="27" rx="21" ry="15" fill="#35c759" stroke="#18181b" stroke-width="3"/><polygon points="20,14 25,4 28,15" fill="#ffd43b" stroke="#18181b" stroke-width="2.4"/><polygon points="44,14 39,4 36,15" fill="#ffd43b" stroke="#18181b" stroke-width="2.4"/><circle cx="24" cy="24" r="5" fill="#fff" stroke="#18181b" stroke-width="2.2"/><circle cx="40" cy="24" r="5" fill="#fff" stroke="#18181b" stroke-width="2.2"/><circle cx="25" cy="24" r="2.3" fill="#18181b"/><circle cx="41" cy="24" r="2.3" fill="#18181b"/><ellipse cx="18" cy="31" rx="3.4" ry="2" fill="#ff7aa2"/><ellipse cx="46" cy="31" rx="3.4" ry="2" fill="#ff7aa2"/><path d="M27 33q5 4 10 0" fill="none" stroke="#18181b" stroke-width="2.4" stroke-linecap="round"/></svg>`;
  }
  if (skinId === 'aviator') {
    return `<svg viewBox="0 0 64 48" width="54" height="40"><ellipse cx="32" cy="28" rx="21" ry="14.5" fill="#ff5c4d" stroke="#18181b" stroke-width="3"/><rect x="13" y="13" width="38" height="8" rx="4" fill="#18181b"/><circle cx="23" cy="17" r="6.5" fill="#38bdf8" stroke="#facc15" stroke-width="3"/><circle cx="41" cy="17" r="6.5" fill="#38bdf8" stroke="#facc15" stroke-width="3"/><circle cx="24" cy="29" r="3.2" fill="#18181b"/><circle cx="40" cy="29" r="3.2" fill="#18181b"/><path d="M27 35q5 3.5 10 0" fill="none" stroke="#18181b" stroke-width="2.4" stroke-linecap="round"/></svg>`;
  }
  return `<svg viewBox="0 0 64 48" width="54" height="40"><ellipse cx="32" cy="27" rx="21" ry="15" fill="#fff9ed" stroke="#18181b" stroke-width="3"/><ellipse cx="22" cy="20" rx="8" ry="5" fill="#ff5d2a"/><ellipse cx="43" cy="31" rx="7" ry="4.5" fill="#232946"/><polygon points="27,13 32,4 37,13" fill="#ffd43b" stroke="#18181b" stroke-width="2.4"/><circle cx="24" cy="25" r="4.6" fill="#fff" stroke="#18181b" stroke-width="2.2"/><circle cx="40" cy="25" r="4.6" fill="#fff" stroke="#18181b" stroke-width="2.2"/><circle cx="25" cy="25" r="2.2" fill="#18181b"/><circle cx="41" cy="25" r="2.2" fill="#18181b"/><path d="M27 34q5 3.5 10 0" fill="none" stroke="#18181b" stroke-width="2.4" stroke-linecap="round"/></svg>`;
}
