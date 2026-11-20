import { SoundEngine } from './audio/sound.js';
import { PlanetSnakeEngine, MODE_CONFIGS, SNAKE_SKINS } from './game/engine.js';
import { TITLE_EMBLEM_SVG, ICONS, renderSkinBadgeSvg } from './ui/svgArt.js';

function bootstrap() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div id="canvas-wrap"></div>
    <div id="popup-layer"></div>

    <div id="hud-layer" class="hud-layer hidden">
      <div class="hud-top">
        <div class="hud-left-group">
          <div class="stat-bar">
            <div class="stat-chip">${ICONS.trophy}<span class="label">Score</span><span id="hud-score" class="val">0</span></div>
            <div class="stat-divider"></div>
            <div class="stat-chip"><span class="label">Best</span><span id="hud-best" class="val">0</span></div>
            <div class="stat-divider"></div>
            <div class="stat-chip">${ICONS.star}<span id="hud-stars" class="val">0</span></div>
            <div class="stat-divider"></div>
            <div class="stat-chip"><span class="label">Len</span><span id="hud-len" class="val">10</span></div>
          </div>
          <div class="status-badges">
            <div id="badge-combo" class="mini-pill hidden">COMBO x2!</div>
            <div id="badge-magnet" class="mini-pill magnet hidden">MAGNET 5s</div>
          </div>
        </div>

        <div id="orbit-banner" class="orbit-banner hidden">
          <span>GLOBE VIEW — Drag to orbit · Scroll to zoom</span>
          <button id="btn-orbit-resume" class="pill-btn selected">Resume</button>
        </div>

        <div class="toolbar">
          <button id="btn-orbit" class="icon-btn" title="Whole Planet Orbit View (Esc)">${ICONS.globe}</button>
          <button id="btn-time" class="icon-btn" title="Switch Day / Sunset / Night (T)">${ICONS.day}</button>
          <button id="btn-ink" class="icon-btn active" title="Toggle Comic Ink & Halftone (I)">${ICONS.ink}</button>
          <button id="btn-sound" class="icon-btn active" title="Toggle Sound (M)">${ICONS.soundOn}</button>
          <button id="btn-pause" class="icon-btn" title="Pause (P)">${ICONS.pause}</button>
        </div>
      </div>

      <div class="hud-bottom">
        <div class="radar-card">
          <canvas id="radar-canvas" width="128" height="128"></canvas>
          <div class="radar-caption">PLANET RADAR</div>
        </div>

        <div class="controls-center">
          <div class="boost-wrap">
            ${ICONS.bolt}
            <div class="boost-track"><div id="boost-fill" class="boost-fill"></div></div>
          </div>
          <div class="touch-controls">
            <button id="ctrl-left" class="ctrl-btn">◀ Left</button>
            <button id="ctrl-boost" class="ctrl-btn boost-btn">⚡ Boost</button>
            <button id="ctrl-right" class="ctrl-btn">Right ▶</button>
          </div>
        </div>

        <div class="legend-card">
          <div class="legend-row"><span class="dot apple"></span>Apple · +10 &amp; Grow</div>
          <div class="legend-row"><span class="dot star"></span>Star-Fruit · +35 &amp; Full Boost</div>
          <div class="legend-row"><span class="dot berry"></span>Sky Berry · Fruit Magnet</div>
          <div class="legend-row"><span class="dot donut"></span>Honey Donut · +45 &amp; Trim</div>
        </div>
      </div>
    </div>

    <div id="title-overlay" class="overlay">
      <div class="title-shell">
        <div class="emblem-box">${TITLE_EMBLEM_SVG}</div>
        <div class="subtitle-pill">
          Glide across a pocket-sized comic planet of islands, lighthouses, sheep &amp; starry skies.
          Drag the globe behind to inspect — or dive right in!
        </div>

        <div class="picker-panel">
          <div>
            <div class="picker-row-title">Choose Your Serpent</div>
            <div id="skin-grid" class="skin-grid"></div>
          </div>
          <div class="controls-row">
            <div>
              <div class="picker-row-title">Mode</div>
              <div id="mode-pills" class="mode-pills"></div>
            </div>
            <button id="btn-play" class="play-btn">${ICONS.play} PLAY!</button>
          </div>
        </div>

        <div class="option-strip">
          <button id="title-time" class="toggle-chip">${ICONS.day} <span>Daylight</span></button>
          <button id="title-ink" class="toggle-chip active">${ICONS.ink} <span>Comic Ink: ON</span></button>
          <button id="title-sound" class="toggle-chip active">${ICONS.soundOn} <span>Sound: ON</span></button>
        </div>

        <div class="key-hint">
          Steer <span class="kbd">A</span><span class="kbd">D</span> or <span class="kbd">←</span><span class="kbd">→</span>
          · Boost <span class="kbd">Space</span>
          · Orbit Globe <span class="kbd">Esc</span>
          · Day/Night <span class="kbd">T</span>
        </div>
      </div>
    </div>

    <div id="pause-overlay" class="overlay hidden">
      <div class="modal-card">
        <h2 class="modal-title">PAUSED</h2>
        <p class="modal-reason">Catch your breath — the clouds keep drifting.</p>
        <div class="modal-actions">
          <button id="btn-resume" class="play-btn" style="font-size:17px;padding:10px 24px;">▶ RESUME</button>
          <button id="btn-pause-title" class="pill-btn">Menu</button>
        </div>
      </div>
    </div>

    <div id="gameover-overlay" class="overlay hidden">
      <div class="modal-card">
        <h2 class="modal-title" style="color:#ff5c4d;">BONK!</h2>
        <p id="go-reason" class="modal-reason">Tangled in your own tail!</p>
        <div class="score-grid">
          <div class="score-tile"><div class="k">Score</div><div id="go-score" class="v">0</div></div>
          <div class="score-tile"><div class="k">Best</div><div id="go-best" class="v">0</div></div>
          <div class="score-tile"><div class="k">Stars</div><div id="go-stars" class="v">0</div></div>
          <div class="score-tile"><div class="k">Length</div><div id="go-len" class="v">10</div></div>
        </div>
        <div class="modal-actions">
          <button id="btn-replay" class="play-btn" style="font-size:18px;padding:10px 26px;">▶ PLAY AGAIN</button>
          <button id="btn-go-title" class="pill-btn">Customize</button>
        </div>
      </div>
    </div>
  `;

  const container = document.getElementById('canvas-wrap');
  const popupLayer = document.getElementById('popup-layer');
  const radarCanvas = document.getElementById('radar-canvas');
  const hudLayer = document.getElementById('hud-layer');
  const titleOverlay = document.getElementById('title-overlay');
  const pauseOverlay = document.getElementById('pause-overlay');
  const gameoverOverlay = document.getElementById('gameover-overlay');
  const orbitBanner = document.getElementById('orbit-banner');

  const hudScore = document.getElementById('hud-score');
  const hudBest = document.getElementById('hud-best');
  const hudStars = document.getElementById('hud-stars');
  const hudLen = document.getElementById('hud-len');
  const badgeCombo = document.getElementById('badge-combo');
  const badgeMagnet = document.getElementById('badge-magnet');
  const boostFill = document.getElementById('boost-fill');

  const btnOrbit = document.getElementById('btn-orbit');
  const btnTime = document.getElementById('btn-time');
  const btnInk = document.getElementById('btn-ink');
  const btnSound = document.getElementById('btn-sound');
  const btnPause = document.getElementById('btn-pause');
  const titleTime = document.getElementById('title-time');
  const titleInk = document.getElementById('title-ink');
  const titleSound = document.getElementById('title-sound');

  const sound = new SoundEngine();
  let engine;

  function spawnPopup({ text, color, x, y }) {
    const el = document.createElement('div');
    el.className = 'comic-popup';
    el.textContent = text;
    el.style.left = `${Math.max(70, Math.min(window.innerWidth - 70, x))}px`;
    el.style.top = `${Math.max(70, Math.min(window.innerHeight - 70, y))}px`;
    el.style.background = color || '#ffe14d';
    popupLayer.appendChild(el);
    window.setTimeout(() => el.remove(), 980);
  }

  function timeIcon(mode) {
    return mode === 'night' ? ICONS.night : mode === 'sunset' ? ICONS.sunset : ICONS.day;
  }

  function timeLabel(mode) {
    return mode === 'night' ? 'Starry Night' : mode === 'sunset' ? 'Golden Sunset' : 'Sunny Day';
  }

  function updateHud(data) {
    hudScore.textContent = String(data.score);
    hudBest.textContent = String(data.bestScore);
    hudStars.textContent = String(data.stars);
    hudLen.textContent = String(data.length);
    boostFill.style.width = `${data.boost}%`;

    if (data.combo >= 2) {
      badgeCombo.textContent = `COMBO x${data.combo}!`;
      badgeCombo.classList.remove('hidden');
    } else {
      badgeCombo.classList.add('hidden');
    }

    if (data.magnet > 0.1) {
      badgeMagnet.textContent = `MAGNET ${data.magnet.toFixed(1)}s`;
      badgeMagnet.classList.remove('hidden');
    } else {
      badgeMagnet.classList.add('hidden');
    }

    btnTime.innerHTML = timeIcon(data.timeOfDay);
    titleTime.innerHTML = `${timeIcon(data.timeOfDay)} <span>${timeLabel(data.timeOfDay)}</span>`;

    btnInk.classList.toggle('active', data.comicInk);
    titleInk.classList.toggle('active', data.comicInk);
    titleInk.innerHTML = `${ICONS.ink} <span>Comic Ink: ${data.comicInk ? 'ON' : 'OFF'}</span>`;

    btnSound.classList.toggle('active', data.soundOn);
    btnSound.innerHTML = data.soundOn ? ICONS.soundOn : ICONS.soundOff;
    titleSound.classList.toggle('active', data.soundOn);
    titleSound.innerHTML = `${data.soundOn ? ICONS.soundOn : ICONS.soundOff} <span>Sound: ${data.soundOn ? 'ON' : 'OFF'}</span>`;

    document.querySelectorAll('.skin-card').forEach((card) => {
      card.classList.toggle('selected', card.dataset.skin === data.skinId);
    });
    document.querySelectorAll('#mode-pills .pill-btn').forEach((pill) => {
      pill.classList.toggle('selected', pill.dataset.mode === data.modeId);
    });
  }

  function updateState(info) {
    titleOverlay.classList.toggle('hidden', info.state !== 'title');
    pauseOverlay.classList.toggle('hidden', info.state !== 'paused');
    gameoverOverlay.classList.toggle('hidden', info.state !== 'gameover');
    hudLayer.classList.toggle('hidden', info.state === 'title');
    orbitBanner.classList.toggle('hidden', info.state !== 'orbit');
    btnOrbit.classList.toggle('active', info.state === 'orbit');

    if (info.state === 'gameover') {
      document.getElementById('go-reason').textContent = info.reason || 'Bonked!';
      document.getElementById('go-score').textContent = String(info.score);
      document.getElementById('go-best').textContent = String(info.bestScore);
      document.getElementById('go-stars').textContent = String(info.stars);
      document.getElementById('go-len').textContent = String(info.length);
    }
  }

  const skinGrid = document.getElementById('skin-grid');
  for (const skin of SNAKE_SKINS) {
    const card = document.createElement('button');
    card.className = 'skin-card';
    card.dataset.skin = skin.id;
    card.innerHTML = `${renderSkinBadgeSvg(skin.id)}<div class="skin-name">${skin.name}</div><div class="skin-tag">${skin.tagline}</div>`;
    card.addEventListener('click', () => engine.setSkin(skin.id));
    skinGrid.appendChild(card);
  }

  const modePills = document.getElementById('mode-pills');
  for (const mode of Object.values(MODE_CONFIGS)) {
    const pill = document.createElement('button');
    pill.className = 'pill-btn';
    pill.dataset.mode = mode.id;
    pill.textContent = mode.label;
    pill.addEventListener('click', () => engine.setMode(mode.id));
    modePills.appendChild(pill);
  }

  engine = new PlanetSnakeEngine({
    container,
    radarCanvas,
    sound,
    callbacks: {
      onHud: updateHud,
      onStateChange: updateState,
      onPopup: spawnPopup,
    },
  });
  window.__planetCoil = engine;

  document.getElementById('btn-play').addEventListener('click', () => engine.startGame());
  document.getElementById('btn-replay').addEventListener('click', () => engine.startGame());
  document.getElementById('btn-resume').addEventListener('click', () => engine.togglePause());
  document.getElementById('btn-pause').addEventListener('click', () => engine.togglePause());
  document.getElementById('btn-pause-title').addEventListener('click', () => engine.returnToTitle());
  document.getElementById('btn-go-title').addEventListener('click', () => engine.returnToTitle());
  document.getElementById('btn-orbit').addEventListener('click', () => engine.toggleOrbitView());
  document.getElementById('btn-orbit-resume').addEventListener('click', () => engine.toggleOrbitView());

  btnTime.addEventListener('click', () => engine.cycleTimeOfDay());
  titleTime.addEventListener('click', () => engine.cycleTimeOfDay());
  btnInk.addEventListener('click', () => engine.toggleComicInk());
  titleInk.addEventListener('click', () => engine.toggleComicInk());
  btnSound.addEventListener('click', () => engine.toggleSound());
  titleSound.addEventListener('click', () => engine.toggleSound());

  function bindHoldButton(element, onChange) {
    const down = (ev) => {
      ev.preventDefault();
      element.classList.add('pressed');
      onChange(true);
    };
    const up = () => {
      element.classList.remove('pressed');
      onChange(false);
    };
    element.addEventListener('pointerdown', down);
    element.addEventListener('pointerup', up);
    element.addEventListener('pointerleave', up);
    element.addEventListener('pointercancel', up);
  }

  bindHoldButton(document.getElementById('ctrl-left'), (down) => {
    engine.input.left = down;
  });
  bindHoldButton(document.getElementById('ctrl-right'), (down) => {
    engine.input.right = down;
  });
  bindHoldButton(document.getElementById('ctrl-boost'), (down) => {
    engine.input.boost = down;
  });

  window.addEventListener('keydown', (ev) => {
    const code = ev.code;
    if (code === 'ArrowLeft' || code === 'KeyA') {
      engine.input.left = true;
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      engine.input.right = true;
    } else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight' || code === 'ArrowUp' || code === 'KeyW') {
      if (engine.state === 'title' || engine.state === 'gameover') {
        if (code === 'Space') {
          ev.preventDefault();
          engine.startGame();
        }
      } else {
        if (code === 'Space') ev.preventDefault();
        engine.input.boost = true;
      }
    } else if (code === 'Enter') {
      if (engine.state === 'title' || engine.state === 'gameover') {
        engine.startGame();
      }
    } else if (code === 'Escape') {
      if (engine.state === 'playing' || engine.state === 'paused' || engine.state === 'orbit') {
        engine.toggleOrbitView();
      }
    } else if (code === 'KeyP') {
      engine.togglePause();
    } else if (code === 'KeyT') {
      engine.cycleTimeOfDay();
    } else if (code === 'KeyI') {
      engine.toggleComicInk();
    } else if (code === 'KeyM') {
      engine.toggleSound();
    }
  });

  window.addEventListener('keyup', (ev) => {
    const code = ev.code;
    if (code === 'ArrowLeft' || code === 'KeyA') {
      engine.input.left = false;
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      engine.input.right = false;
    } else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight' || code === 'ArrowUp' || code === 'KeyW') {
      engine.input.boost = false;
    }
  });
}

bootstrap();
