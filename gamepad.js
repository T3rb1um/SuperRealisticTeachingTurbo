/* Gamepad (Xbox/PlayStation/Switch-Pro im Browser, "Standard"-Belegung).
   Im Spiel: linker Stick / Steuerkreuz laufen, A = E (tippen/halten), X = Arbeitsform wechseln,
   LB/RB = Arbeitsform zurück/vor, Y = Klangschale, Start = Menü, Select = Musik.
   In Menüs, Shop und Karten: Steuerkreuz/Stick bewegt einen Auswahl-Rahmen, A wählt, B = zurück. */
const PAD = { dead: 0.3, repeatDelay: 0.4, repeatEvery: 0.15 };   // Stick-Totzone, Wiederholung beim Halten (s)
const PAD_BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, SELECT: 8, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const PAD_CLICK = '[data-menu],[data-buy],[data-build],[data-prep],[data-pick],[data-teacher],[data-room],[data-load],[data-save],[data-title],.go';
const padState = { prev: [], focus: null, navDir: null, navT: 0, seen: false };

function padKey(code, down) {                        // nutzt die vorhandene Tastatur-Logik
  const key = /^Digit\d$/.test(code) ? code.slice(5) : code === 'Enter' ? 'Enter' : code === 'Escape' ? 'Escape' : '';
  window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key, bubbles: true }));
}
function padTargets() {
  const ov = $('overlay'); if (!ov || ov.hidden || getComputedStyle(ov).display === 'none') return [];
  return [...ov.querySelectorAll(PAD_CLICK)].filter(el => el.offsetParent !== null && !el.closest('[disabled]'));
}
function padSetFocus(el) {
  if (padState.focus && padState.focus !== el) padState.focus.classList.remove('padfocus');
  padState.focus = el;
  if (el) { el.classList.add('padfocus'); el.scrollIntoView({ block: 'nearest' }); }
}
function padMove(dx, dy) {                            // nächstes Ziel in Blickrichtung
  const L = padTargets(); if (!L.length) return;
  const cur = padState.focus && L.includes(padState.focus) ? padState.focus : null;
  if (!cur) { padSetFocus(L[0]); return; }
  const c = cur.getBoundingClientRect(), cx = c.x + c.width / 2, cy = c.y + c.height / 2;
  let best = null, bs = 1e9;
  for (const el of L) {
    if (el === cur) continue;
    const r = el.getBoundingClientRect(), ex = r.x + r.width / 2 - cx, ey = r.y + r.height / 2 - cy;
    const along = ex * dx + ey * dy, side = Math.abs(ex * dy - ey * dx);
    if (along <= 2) continue;
    const s = along + side * 2.5; if (s < bs) { bs = s; best = el; }
  }
  if (!best) {                                        // am Rand: in Listenreihenfolge weiter (rundum)
    const i = L.indexOf(cur), n = dx + dy > 0 ? 1 : -1; best = L[(i + n + L.length) % L.length];
  }
  padSetFocus(best);
}
function padClick(el) {
  const o = { bubbles: true, pointerType: 'mouse', isPrimary: true };
  el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new PointerEvent('pointerup', o));
}

function pollGamepad(dt) {
  const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(g => g && g.connected) : null;
  if (!gp) { pad.active = false; pad.x = pad.y = 0; return; }
  const b = i => !!(gp.buttons[i] && gp.buttons[i].pressed);
  const now = gp.buttons.map((x, i) => b(i)), was = padState.prev;
  const down = i => now[i] && !was[i], up = i => !now[i] && was[i];
  padState.prev = now;

  let ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
  if (Math.hypot(ax, ay) < PAD.dead) ax = ay = 0;
  const dx = (b(PAD_BTN.RIGHT) ? 1 : 0) - (b(PAD_BTN.LEFT) ? 1 : 0) || Math.round(ax);
  const dy = (b(PAD_BTN.DOWN) ? 1 : 0) - (b(PAD_BTN.UP) ? 1 : 0) || Math.round(ay);

  if (state === 'play') {
    padSetFocus(null);
    const sx_ = (b(PAD_BTN.RIGHT) ? 1 : 0) - (b(PAD_BTN.LEFT) ? 1 : 0), sy_ = (b(PAD_BTN.DOWN) ? 1 : 0) - (b(PAD_BTN.UP) ? 1 : 0);
    pad.x = sx_ || ax; pad.y = sy_ || ay; pad.active = !!(pad.x || pad.y);
    if (down(PAD_BTN.A)) padKey('KeyE', true); if (up(PAD_BTN.A)) padKey('KeyE', false);
    if (down(PAD_BTN.X)) { padKey('KeyQ', true); padKey('KeyQ', false); }
    if (down(PAD_BTN.RB)) { padKey('KeyQ', true); padKey('KeyQ', false); }
    if (down(PAD_BTN.LB) && G && typeof selectForm === 'function') selectForm(G.formSel - 1);
    if (down(PAD_BTN.Y)) { padKey('KeyG', true); padKey('KeyG', false); }
    if (down(PAD_BTN.START)) { padKey('Escape', true); padKey('Escape', false); }
    if (down(PAD_BTN.SELECT)) { padKey('KeyM', true); padKey('KeyM', false); }
    return;
  }
  pad.active = false; pad.x = pad.y = 0;
  if (up(PAD_BTN.A)) padKey('KeyE', false);          // falls A beim Stundenende noch gehalten war
  // Menüs und Karten: Auswahl-Rahmen
  const dir = dx || dy ? dx + ',' + dy : null;
  if (dir !== padState.navDir) { padState.navDir = dir; padState.navT = PAD.repeatDelay; if (dir) padMove(dx, dy); }
  else if (dir && (padState.navT -= dt) <= 0) { padState.navT = PAD.repeatEvery; padMove(dx, dy); }
  if (down(PAD_BTN.A)) {
    const L = padTargets();
    if (padState.focus && L.includes(padState.focus)) padClick(padState.focus);
    else if (L.length) padSetFocus(L.find(el => el.classList.contains('go')) || L[0]);
    else { padKey('Enter', true); padKey('Enter', false); }
  }
  if (down(PAD_BTN.B) || down(PAD_BTN.START)) { padKey('Escape', true); padKey('Escape', false); }
  if (down(PAD_BTN.SELECT)) { padKey('KeyM', true); padKey('KeyM', false); }
}

window.addEventListener('gamepadconnected', () => {
  if (!padState.seen) toast('Gamepad erkannt: Stick laufen · A = E · X = Arbeitsform · Start = Menü · in Menüs: Steuerkreuz + A');
  padState.seen = true;
});
(function padLoop() {
  let last = performance.now();
  const step = now => { const dt = Math.min(0.1, (now - last) / 1000); last = now; try { pollGamepad(dt); } catch (e) { /* Gamepad darf das Spiel nie anhalten */ } requestAnimationFrame(step); };
  requestAnimationFrame(step);
})();
