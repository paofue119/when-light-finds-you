import { MathUtils } from 'three';
import { ambientStart, createSoundtrack } from '../audio/soundtrack';
import { createFilm, duration, openingFrame, openingLight, shots, viewingLight, type Dedication } from '../cinematic/film';
import { attachInspector } from '../cinematic/inspector';
import { createInstallation, type GraphicsState } from '../scene/installation';

type Mode = 'opening' | 'film' | 'viewing';
const allText: Dedication = { wish: 1, to: 1, name: 1, from: 1 };
const staticShots = [2.15, 6.8, 12.85, 19.3, 25.33, 33, 38];

export function mountExperience() {
  const query = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
  const root = query('#installation');
  const stage = query('#stage');
  const canvas = query<HTMLCanvasElement>('#scene');
  const still = query<HTMLImageElement>('#still');
  const motionShade = query('#motion-shade');
  const form = query<HTMLFormElement>('#journey-form');
  const opening = query('#opening');
  const nameField = query<HTMLInputElement>('#your-name');
  const nameError = query('#name-error');
  const begin = query<HTMLButtonElement>('#begin');
  const greeting = query('#greeting');
  const name = query('#recipient-name');
  const text = { wish: query('#wish'), to: query('#to'), name, from: query('#signature') };
  const tools = query('#viewer-tools');
  const hint = query('#viewer-hint');
  const status = query('#scene-status');
  const announcer = query('#announcer');
  const reset = query<HTMLButtonElement>('#reset-view');
  const replay = query<HTMLButtonElement>('#replay');
  const skip = query<HTMLButtonElement>('#skip');
  const sound = query<HTMLButtonElement>('#sound');
  const soundLabel = query('#sound-label');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const visibleViewport = window.visualViewport;
  const film = createFilm();
  const abort = new AbortController();
  const events = { signal: abort.signal };
  const music = createSoundtrack((state, muted) => {
    root.dataset.sound = state;
    sound.disabled = state === 'unavailable';
    sound.setAttribute('aria-pressed', String(!muted && state !== 'unavailable'));
    soundLabel.textContent = state === 'unavailable' ? 'Sound unavailable' : muted ? 'Sound off' : 'Sound on';
  });

  let graphics: GraphicsState = 'still';
  let sculpture: ReturnType<typeof createInstallation> = null;
  let mode: Mode = 'opening';
  let shotIndex = -1;
  let playRequested = false;
  let clockRunning = false;
  let playhead = 0;
  let clockEdge = 0;
  let ambient = 0;
  let viewAge = 0;
  let previous = 0;
  let raf = 0;
  let recovery = 0;
  let stillAvailable = true;
  let gentleArrival = false;

  function time(at = performance.now()) {
    return MathUtils.clamp(playhead + (clockRunning ? (at - clockEdge) / 1000 : 0), 0, duration);
  }

  function setName(value: string) {
    name.textContent = value;
    const length = typeof Intl.Segmenter === 'function'
      ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(value)].length
      : Array.from(value).length;
    const scale = MathUtils.clamp(Math.pow(11 / Math.max(11, length), 0.54), 0.33, 1);
    greeting.style.setProperty('--name-scale', scale.toFixed(3));
  }

  function showText(reveal: Dedication) {
    for (const key of ['wish', 'to', 'name', 'from'] as const) {
      text[key].style.setProperty('--reveal', reveal[key].toFixed(3));
      text[key].setAttribute('aria-hidden', String(reveal[key] < 0.12));
    }
  }

  function visibility() {
    const viewing = mode === 'viewing';
    const interactive = viewing && graphics === 'live';
    stage.dataset.state = graphics;
    stage.setAttribute('aria-label', viewing ? 'Aquamarine stardust Christmas tree' : 'Three-dimensional starlight');
    stage.tabIndex = interactive ? 0 : -1;
    if (interactive) stage.setAttribute('aria-describedby', 'keyboard-hint');
    else stage.removeAttribute('aria-describedby');
    canvas.hidden = graphics !== 'live';
    still.hidden = !viewing || graphics === 'live' || !stillAvailable;
    if (!still.hidden && !still.getAttribute('src')) {
      still.src = `${import.meta.env.BASE_URL}fallback/aquamarine.webp`;
    }
    hint.hidden = !interactive;
    reset.hidden = !interactive;
    skip.hidden = mode !== 'film';
    replay.hidden = !viewing;
    tools.hidden = mode === 'opening';
    status.hidden = graphics === 'live' || (mode === 'opening' && graphics === 'still');
    status.textContent = graphics === 'restoring' ? 'Restoring starlight…'
      : stillAvailable ? 'Still view' : 'Your Christmas greeting is ready.';
  }

  function setMode(next: Mode) {
    mode = next;
    root.dataset.mode = next;
    opening.inert = next !== 'opening';
    greeting.hidden = next !== 'viewing';
    if (next !== 'film') {
      shotIndex = -1;
      delete root.dataset.shot;
      motionShade.hidden = true;
    }
    fitKeyboard();
    visibility();
  }

  function fitKeyboard() {
    const present = mode === 'opening' && document.activeElement === nameField && visibleViewport
      && visibleViewport.scale < 1.05 && visibleViewport.height < window.innerHeight - 75;
    if (present) {
      root.dataset.keyboard = 'open';
      root.style.setProperty('--keyboard-height', `${visibleViewport.height}px`);
      root.style.setProperty('--keyboard-top', `${visibleViewport.offsetTop}px`);
    } else {
      delete root.dataset.keyboard;
      root.style.removeProperty('--keyboard-height');
      root.style.removeProperty('--keyboard-top');
    }
  }

  function wake() {
    if (raf || document.hidden || graphics === 'restoring') return;
    if ((sculpture && graphics === 'live') || (mode === 'viewing' && viewAge < 2.0)) raf = requestAnimationFrame(frame);
  }

  function synchronize() {
    const now = performance.now();
    const running = mode === 'film' && playRequested && !document.hidden && graphics === 'live';
    if (clockRunning && !running) playhead = time(now);
    if (!clockRunning && running) clockEdge = now;
    clockRunning = running;
    music.suspend(document.hidden || graphics === 'restoring' || mode === 'film' && !playRequested);
    if (document.hidden || graphics === 'restoring') {
      cancelAnimationFrame(raf);
      raf = 0;
      previous = 0;
    } else wake();
  }

  function arrive(natural: boolean) {
    playhead = duration;
    playRequested = false;
    clockRunning = false;
    viewAge = 0;
    gentleArrival = !natural && !reduced.matches;
    if (gentleArrival) root.dataset.arrival = 'gentle';
    else delete root.dataset.arrival;
    showText(gentleArrival ? { wish: 0, to: 0, name: 0, from: 0 } : allText);
    setMode('viewing');
    if (!natural) music.follow(() => ambientStart);
    synchronize();
    greeting.focus({ preventScroll: true });
    announcer.textContent = 'Your Christmas greeting is ready.';
  }

  function start() {
    delete root.dataset.arrival;
    music.unlock();
    if (graphics === 'still') {
      arrive(false);
      return;
    }
    playhead = 0;
    clockRunning = false;
    playRequested = true;
    shotIndex = -1;
    film.sample(0);
    setMode('film');
    music.follow(() => time());
    synchronize();
    skip.focus({ preventScroll: true });
    announcer.textContent = 'Your film has begun.';
  }

  function onGraphics(next: GraphicsState) {
    clearTimeout(recovery);
    graphics = next;
    visibility();
    synchronize();
    if (next === 'restoring') {
      recovery = window.setTimeout(() => {
        graphics = 'still';
        if (mode === 'film') arrive(false);
        else {
          visibility();
          synchronize();
        }
      }, 4200);
    }
  }

  function seek(moment: number) {
    if (graphics !== 'live') return;
    if (!name.textContent) setName(nameField.value.trim() || 'Starlight');
    clockRunning = false;
    playRequested = false;
    playhead = MathUtils.clamp(moment, 0, duration);
    delete root.dataset.arrival;
    setMode('film');
    music.follow(() => time());
    synchronize();
  }

  const inspector = import.meta.env.DEV && new URLSearchParams(location.search).get('debug') === '1'
    ? attachInspector(root, seek, () => {
      if (mode !== 'film' || time() === duration) start();
      else {
        if (!playRequested) music.unlock();
        playRequested = !playRequested;
        synchronize();
      }
    }) : undefined;

  function frame(now: number) {
    raf = 0;
    const delta = previous ? (now - previous) / 1000 : 0;
    previous = now;
    const step = Math.min(delta, 0.05);
    if (mode === 'film' && clockRunning && time(now) >= duration) arrive(true);
    if (mode === 'viewing') {
      viewAge += step;
      if (gentleArrival) {
        const reveal = (at: number) => MathUtils.smoothstep(viewAge, at, at + 0.7);
        showText({ wish: reveal(0.03), to: reveal(0.18), name: reveal(0.28), from: reveal(0.54) });
        if (viewAge >= 1.26) gentleArrival = false;
      }
    }

    if (sculpture && graphics === 'live') {
      const { width, height, finalView } = sculpture.layout();
      if (!reduced.matches && mode !== 'film') ambient += step;
      let view = mode === 'opening' ? openingFrame(width, height) : finalView;
      let light = mode === 'opening' ? openingLight : viewingLight;
      let clock = reduced.matches ? 0 : mode === 'opening' ? ambient : duration + viewAge;
      if (mode === 'film') {
        const moment = time(now);
        film.sample(moment);
        const index = moment === duration ? shots.length - 1 : shots.findIndex(shot => moment < shot.end);
        if (index !== shotIndex) {
          shotIndex = index;
          root.dataset.shot = String(index + 1);
        }
        greeting.hidden = moment < 34;
        showText(film.text);
        const lessMotion = reduced.matches && !inspector;
        view = film.camera(lessMotion ? staticShots[index] : moment, width, height, finalView);
        if (lessMotion) view = { ...view, velocity: undefined };
        light = lessMotion ? { ...film.light, flight: film.light.flight * 0.52, wave: film.light.wave * 0.58 } : film.light;
        clock = lessMotion ? 0 : moment;
        motionShade.hidden = !lessMotion;
        if (lessMotion) {
          const shot = shots[index];
          const boundary = Math.min(index > 0 ? moment - shot.start : 1, index < 6 ? shot.end - moment : 1);
          motionShade.style.opacity = String(1 - MathUtils.smoothstep(boundary, -0.01, 0.22));
        }
        if (inspector) {
          view = inspector.adjust(view);
          inspector.update(moment, index, clockRunning, view);
        }
      }
      sculpture.render({ at: now, delta, clock, light, view, interactive: mode === 'viewing' });
    }
    wake();
  }

  still.addEventListener('error', () => {
    stillAvailable = false;
    visibility();
  }, events);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const value = nameField.value.trim();
    if (!value) {
      nameError.textContent = 'Enter your name to begin.';
      nameField.setAttribute('aria-invalid', 'true');
      nameField.focus();
      return;
    }
    setName(value);
    nameField.blur();
    start();
  }, events);
  nameField.addEventListener('input', () => {
    nameError.textContent = '';
    nameField.removeAttribute('aria-invalid');
  }, events);
  nameField.addEventListener('focus', fitKeyboard, events);
  nameField.addEventListener('blur', fitKeyboard, events);
  visibleViewport?.addEventListener('resize', fitKeyboard, events);
  visibleViewport?.addEventListener('scroll', fitKeyboard, events);
  replay.addEventListener('click', start, events);
  skip.addEventListener('click', () => arrive(false), events);
  reset.addEventListener('click', () => sculpture?.reset(), events);
  sound.addEventListener('click', music.toggle, events);
  document.addEventListener('visibilitychange', synchronize, events);

  try {
    sculpture = createInstallation(stage, canvas, reduced, onGraphics);
  } catch (error) {
    console.error('The sculpture could not start.', error);
  }
  if (sculpture) onGraphics('live');
  else onGraphics('still');
  begin.disabled = false;

  return () => {
    abort.abort();
    clearTimeout(recovery);
    cancelAnimationFrame(raf);
    music.dispose();
    film.dispose();
    inspector?.dispose();
    sculpture?.dispose();
  };
}
