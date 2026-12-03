// Input: keyboard (arrows/WASD, space handbrake, P pause, R restart,
// M mute, Enter confirm) plus a click/tap on the canvas to start.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'handbrake',
};

export function createInput(canvas, onAction) {
  const keys = new Set();
  const pressed = new Set();

  function onKeyDown(event) {
    if (event.repeat) return;
    const action = KEYMAP[event.code];
    if (action) {
      keys.add(action);
      event.preventDefault();
    }
    if (event.code === 'Enter') onAction(ACTION_CONFIRM);
    if (event.code === 'KeyP') onAction(ACTION_PAUSE);
    if (event.code === 'KeyR') onAction(ACTION_RESTART);
    if (event.code === 'KeyM') onAction(ACTION_MUTE);
    pressed.add(event.code);
  }

  function onKeyUp(event) {
    const action = KEYMAP[event.code];
    if (action) keys.delete(action);
    pressed.delete(event.code);
  }

  function onPointer(event) {
    event.preventDefault();
    onAction(ACTION_CONFIRM);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointer);

  return {
    /** Driving input this frame: steer -1..1, throttle/brake 0..1. */
    readDrive() {
      return {
        steer: (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0),
        throttle: keys.has('up') ? 1 : 0,
        brake: keys.has('down') ? 1 : 0,
        handbrake: keys.has('handbrake'),
      };
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointer);
    },
  };
}
