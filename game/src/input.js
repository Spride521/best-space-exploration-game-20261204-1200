// input.js — keyboard + mouse, in one place. One job: turn player intent into
// a plain control object the game loop reads every frame.

export function createInput(canvas, minimap) {
  const keys = new Set();
  const pressed = new Set(); // keydown edge: survives a fast keyup before the next frame reads it
  const state = {
    waypoint: null, // {x, y} world coords, or null
    mouseWorld: null,
    clicked: false,
  };
  const codeOf = (e) => e.code;

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!keys.has(codeOf(e))) pressed.add(codeOf(e));
    keys.add(codeOf(e));
  }
  function onKeyUp(e) { keys.delete(codeOf(e)); }
  function onMouseDown(e) {
    if (e.button !== 0) return;
    state.clicked = true;
    state.clickSource = 'canvas';
    state.clickX = e.clientX;
    state.clickY = e.clientY;
  }
  function onMinimapMouseDown(e) {
    if (e.button !== 0) return;
    state.clicked = true;
    state.clickSource = 'minimap';
    state.clickX = e.clientX;
    state.clickY = e.clientY;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  // A stuck held key (e.g. a synthetic keydown with no keyup) must never
  // survive the window losing focus: clear the held set on blur.
  window.addEventListener('blur', () => { keys.clear(); });
  canvas.addEventListener('mousedown', onMouseDown);
  if (minimap) minimap.addEventListener('mousedown', onMinimapMouseDown);

  function held(...codes) { return codes.some((c) => keys.has(c)); }
  function pressedOnce(code) {
    if (!pressed.has(code)) return false;
    pressed.delete(code);
    return true;
  }
  return {
    keys,
    state,
    read() {
      return {
        thrust: held('KeyW', 'ArrowUp'),
        brake: held('KeyS', 'ArrowDown'),
        turnLeft: held('KeyA', 'ArrowLeft'),
        turnRight: held('KeyD', 'ArrowRight'),
        scan: held('KeyE'),
        harvest: held('KeyF'),
        convert: pressedOnce('KeyH'),
        mute: pressedOnce('KeyM'),
        confirm: pressedOnce('Enter') || pressedOnce('Space'),
        cancel: pressedOnce('Escape'),
      };
    },
    consumeClick() {
      if (!state.clicked) return null;
      state.clicked = false;
      return { x: state.clickX, y: state.clickY, source: state.clickSource || 'canvas' };
    },
    // One-shot confirm for the DOM buttons: adds a single Enter edge without
    // touching the held-keys set, so a click can never leave Enter stuck.
    pressConfirm() { pressed.add('Enter'); },
    setWaypoint(w) { state.waypoint = w; },
    clearWaypoint() { state.waypoint = null; },
    get waypoint() { return state.waypoint; },
  };
}
