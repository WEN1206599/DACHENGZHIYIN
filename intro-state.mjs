export const SWIPE_DEGREES_PER_PIXEL = 0.72;
export const UNLOCK_ROTATION = 72;
export const SPIN_DURATION_MS = 2000;
export const SPIN_ROTATION = 720;

export function createIntroState() {
  return {
    phase: 'idle',
    dragRotation: 0,
    ringRotation: 0,
    spinElapsedMs: 0,
  };
}

export function applyDrag(state, deltaX, deltaY) {
  if (state.phase !== 'idle') return state;

  const distance = Math.hypot(deltaX, deltaY);
  state.dragRotation += distance * SWIPE_DEGREES_PER_PIXEL;
  state.ringRotation = state.dragRotation;
  return state;
}

export function releaseDrag(state) {
  if (state.phase !== 'idle') return state;

  if (state.dragRotation >= UNLOCK_ROTATION) {
    state.phase = 'spinning';
    state.spinElapsedMs = 0;
  }

  return state;
}

export function advanceSpin(state, elapsedMs) {
  if (state.phase !== 'spinning') return false;

  state.spinElapsedMs = Math.min(Math.max(elapsedMs, 0), SPIN_DURATION_MS);
  const progress = state.spinElapsedMs / SPIN_DURATION_MS;
  const easedProgress = 1 - Math.pow(1 - progress, 3);

  state.ringRotation = state.dragRotation + easedProgress * SPIN_ROTATION;

  if (state.spinElapsedMs >= SPIN_DURATION_MS) {
    state.phase = 'scattering';
    return true;
  }

  return false;
}

export function resetIntroState(state) {
  Object.assign(state, createIntroState());
  return state;
}

