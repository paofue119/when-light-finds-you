import type { ViewFrame } from '../camera/framing';
import { duration, shots } from './film';
import './inspector.css';

export function attachInspector(root: HTMLElement, seek: (time: number) => void, toggle: () => void) {
  const panel = document.createElement('aside');
  panel.className = 'film-inspector';
  panel.setAttribute('aria-label', 'Film inspector');
  panel.innerHTML = `
    <div class="inspector-row">
      <label>Shot <select id="inspect-shot"></select></label>
      <button type="button" id="inspect-play">Play</button>
    </div>
    <label class="inspector-row">Time
      <input id="inspect-time" type="range" min="0" max="${duration}" step="0.01" value="0">
      <output id="inspect-seconds">0.00 s</output>
    </label>
    <div class="inspector-row">
      <label>FOV Δ <input id="inspect-fov" type="number" min="-20" max="20" step="1" value="0"></label>
      <label>X shift <input id="inspect-x" type="number" min="-25" max="25" step="1" value="0"></label>
      <label>Y shift <input id="inspect-y" type="number" min="-25" max="25" step="1" value="0"></label>
    </div>
    <output id="inspect-eye"></output>`;
  root.append(panel);
  const query = <T extends HTMLElement>(id: string) => panel.querySelector<T>(id)!;
  const select = query<HTMLSelectElement>('#inspect-shot');
  const range = query<HTMLInputElement>('#inspect-time');
  const play = query<HTMLButtonElement>('#inspect-play');
  const seconds = query<HTMLOutputElement>('#inspect-seconds');
  const eye = query<HTMLOutputElement>('#inspect-eye');
  const fov = query<HTMLInputElement>('#inspect-fov');
  const x = query<HTMLInputElement>('#inspect-x');
  const y = query<HTMLInputElement>('#inspect-y');
  shots.forEach((shot, index) => select.add(new Option(`${index + 1}. ${shot.title}`, String(index))));
  select.addEventListener('change', () => seek(shots[Number(select.value)].start));
  range.addEventListener('input', () => seek(range.valueAsNumber));
  play.addEventListener('click', toggle);
  const limit = (field: HTMLInputElement) =>
    Math.min(Number(field.max), Math.max(Number(field.min), field.valueAsNumber || 0));
  return {
    adjust(frame: ViewFrame): ViewFrame {
      return {
        ...frame,
        fov: frame.fov + limit(fov),
        shiftX: frame.shiftX + limit(x) / 100,
        shiftY: frame.shiftY + limit(y) / 100,
      };
    },
    update(time: number, shot: number, running: boolean, frame: ViewFrame) {
      if (document.activeElement !== range) range.value = time.toFixed(2);
      if (document.activeElement !== select) select.value = String(shot);
      seconds.value = `${time.toFixed(2)} s`;
      play.textContent = running ? 'Pause' : 'Play';
      eye.value = `Eye ${frame.eye.toArray().map(value => value.toFixed(2)).join(' / ')} · ${frame.fov.toFixed(1)}°`;
    },
    dispose() { panel.remove(); },
  };
}
