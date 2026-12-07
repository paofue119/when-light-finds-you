import { createMediaTrack } from './media-track';

export const ambientStart = 42;
const ambientEnd = 56;

type SoundState = 'idle' | 'loading' | 'playing' | 'muted' | 'paused' | 'unavailable';

export function createSoundtrack(onState: (state: SoundState, muted: boolean) => void) {
  const controller = new AbortController();
  const audioFile = `${import.meta.env.BASE_URL}audio/aquamarine-starlight`;
  const WebAudio = globalThis.AudioContext
    ?? (globalThis as typeof globalThis & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  let context: AudioContext | undefined;
  let gain: GainNode | undefined;
  let buffer: AudioBuffer | undefined;
  let decodeStarted = false;
  let unsupported = false;
  let paused = false;
  let muted = false;
  let disposed = false;
  let position: (() => number) | undefined;
  let current: { source: AudioBufferSourceNode; fade: GainNode } | undefined;
  let media: ReturnType<typeof createMediaTrack> | undefined;

  function notify() {
    if (disposed) return;
    const alternative = media?.state();
    const state = unsupported || alternative === 'unavailable' ? 'unavailable' : muted ? 'muted' : paused ? 'paused'
      : alternative ?? (context && !buffer ? 'loading' : current && context?.state === 'running' ? 'playing' : 'idle');
    onState(state, muted);
  }

  const bytesFor = async (extension: 'mp3' | 'wav') => {
    const response = await fetch(`${audioFile}.${extension}`, { signal: controller.signal });
    if (!response.ok) throw new Error(`Soundtrack response: ${response.status}`);
    return response.arrayBuffer();
  };
  const encoded = WebAudio ? bytesFor('mp3').catch(() => undefined) : Promise.resolve(undefined);

  async function decode(target: AudioContext) {
    const bytes = await encoded;
    if (disposed) return undefined;
    if (bytes) {
      try {
        return await target.decodeAudioData(bytes);
      } catch {
        if (disposed) return undefined;
      }
    }
    return target.decodeAudioData(await bytesFor('wav'));
  }

  function connect() {
    if (disposed || unsupported || media || paused || !buffer || !position || !context || !gain
      || context.state !== 'running' || current) return;
    const offset = Math.min(buffer.duration - 0.05, Math.max(0, position()));
    const source = context.createBufferSource();
    const fade = context.createGain();
    source.buffer = buffer;
    source.loop = buffer.duration >= ambientEnd - 0.03;
    source.loopStart = ambientStart;
    source.loopEnd = Math.min(ambientEnd, buffer.duration);
    source.connect(fade).connect(gain);
    const now = context.currentTime;
    fade.gain.setValueAtTime(0, now);
    fade.gain.linearRampToValueAtTime(1, now + 0.28);
    current = { source, fade };
    source.start(now, offset);
    source.onended = () => {
      source.disconnect();
      fade.disconnect();
      if (current?.source === source) {
        current = undefined;
        notify();
      }
    };
  }

  function useMedia() {
    if (disposed || media) return;
    try {
      media = createMediaTrack(audioFile, ambientStart, ambientEnd, controller.signal, notify);
      media.mute(muted);
      media.suspend(paused);
      if (position) media.follow(position);
    } catch {
      unsupported = true;
    }
    notify();
  }

  function unlock() {
    if (disposed || unsupported) return;
    if (media) {
      media.play();
      return;
    }
    if (!WebAudio) {
      useMedia();
      return;
    }
    if (!context) {
      try {
        context = new WebAudio({ latencyHint: 'playback' });
        gain = context.createGain();
        gain.gain.value = muted ? 0 : 0.8;
        gain.connect(context.destination);
        context.addEventListener('statechange', () => {
          connect();
          notify();
        });
      } catch {
        useMedia();
        return;
      }
    }
    const unlocked = context;
    // A direct call inside the form or button gesture also unlocks sound on mobile browsers.
    if (!paused) void unlocked.resume().then(() => { connect(); notify(); }, notify);
    if (!decodeStarted) {
      decodeStarted = true;
      void decode(unlocked).then(decoded => {
        if (!decoded || disposed) return;
        buffer = decoded;
        connect();
        notify();
      }).catch(() => {
        // A media element can play on browser builds that lack Web Audio decoding.
        useMedia();
      });
    }
    notify();
  }

  function stop() {
    if (!current || !context) return;
    const { source, fade } = current;
    current = undefined;
    const at = context.currentTime;
    if (context.state === 'running') {
      fade.gain.cancelScheduledValues(at);
      fade.gain.setTargetAtTime(0, at, 0.036);
      source.stop(at + 0.16);
    } else {
      source.stop();
    }
  }

  return {
    unlock,
    follow(offset: () => number) {
      stop();
      position = offset;
      media?.follow(offset);
      connect();
      notify();
    },
    suspend(shouldPause: boolean) {
      if (shouldPause === paused) return;
      paused = shouldPause;
      if (media) media.suspend(paused);
      else if (context) {
        const change = paused ? context.suspend() : context.resume();
        void change.then(() => { connect(); notify(); }, notify);
      }
      notify();
    },
    toggle() {
      muted = !muted;
      media?.mute(muted);
      if (gain && context) gain.gain.setTargetAtTime(muted ? 0 : 0.8, context.currentTime, 0.06);
      if (!muted) unlock();
      notify();
    },
    dispose() {
      disposed = true;
      controller.abort();
      stop();
      media?.dispose();
      if (context && context.state !== 'closed') void context.close().catch(() => {});
    },
  };
}
