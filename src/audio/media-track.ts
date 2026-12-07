export function createMediaTrack(base: string, loopStart: number, loopEnd: number, signal: AbortSignal, notify: () => void) {
  const audio = new Audio();
  audio.preload = 'auto';
  audio.volume = 0.8;
  let position: (() => number) | undefined;
  let paused = false;
  let seeking = false;
  let usingWave = false;
  let failed = false;

  function align() {
    if (!position || !seeking || audio.readyState < HTMLMediaElement.HAVE_METADATA) return;
    audio.currentTime = Math.min(Math.max(0, audio.duration - 0.05), Math.max(0, position()));
    seeking = false;
  }

  function play() {
    if (paused || !position || failed) return;
    align();
    void audio.play().then(notify, notify);
  }

  audio.addEventListener('loadedmetadata', align, { signal });
  for (const event of ['playing', 'pause', 'waiting']) audio.addEventListener(event, notify, { signal });
  audio.addEventListener('timeupdate', () => {
    if (audio.currentTime >= loopEnd) audio.currentTime = loopStart;
  }, { signal });
  audio.addEventListener('ended', () => {
    audio.currentTime = loopStart;
    play();
  }, { signal });
  audio.addEventListener('error', () => {
    if (usingWave) {
      failed = true;
      notify();
      return;
    }
    usingWave = true;
    seeking = true;
    audio.src = `${base}.wav`;
    play();
  }, { signal });
  audio.src = `${base}.mp3`;

  return {
    play,
    state() {
      if (failed) return 'unavailable';
      if (!position) return 'idle';
      if (audio.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) return 'loading';
      return audio.paused ? 'idle' : 'playing';
    },
    follow(offset: () => number) {
      position = offset;
      seeking = true;
      play();
    },
    suspend(shouldPause: boolean) {
      paused = shouldPause;
      if (paused) audio.pause();
      else play();
    },
    mute(muted: boolean) { audio.muted = muted; },
    dispose() {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    },
  };
}
