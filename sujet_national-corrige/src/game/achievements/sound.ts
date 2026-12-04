import type { EraId } from './eras';

/**
 * Tiny synthesized unlock sounds (no audio files): one voice per era.
 * Muting is remembered per browser.
 */
const KEY = 'chronicle-sound';
let ctx: AudioContext | null = null;

export const isSoundOn = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export const setSoundOn = (on: boolean) => { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* ignore */ } };

function audio() {
    if (!ctx) {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
}

function tone(ac: AudioContext, out: AudioNode, type: OscillatorType, freq: number, start: number, dur: number, peak: number, endFreq?: number) {
    const osc = ac.createOscillator(); const gain = ac.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, start);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + dur);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain).connect(out); osc.start(start); osc.stop(start + dur + 0.05);
}

const VOICES: Record<EraId, (ac: AudioContext, out: AudioNode, t: number) => void> = {
    // A low bronze gong with slow-beating partials.
    ancient: (ac, out, t) => { [98, 196.6, 293, 412].forEach((f, i) => tone(ac, out, 'sine', f, t, 2.6 - i * 0.4, 0.5 / (i + 1))); },
    // A quick square-wave arpeggio, like an early console chime.
    digital: (ac, out, t) => { [523, 659, 784, 1046].forEach((f, i) => tone(ac, out, 'square', f, t + i * 0.07, 0.16, 0.12)); },
    // Two soft glass bells a fifth apart.
    modern: (ac, out, t) => { tone(ac, out, 'sine', 880, t, 1.2, 0.35); tone(ac, out, 'sine', 1318, t + 0.09, 1.0, 0.22); tone(ac, out, 'triangle', 1760, t + 0.09, 0.4, 0.06); },
    // A rising shimmer with a high crystalline tail.
    future: (ac, out, t) => { tone(ac, out, 'sawtooth', 220, t, 0.7, 0.06, 880); tone(ac, out, 'sine', 1568, t + 0.35, 1.2, 0.22); tone(ac, out, 'sine', 2093, t + 0.5, 1.0, 0.14); },
};

export function playUnlock(era: EraId) {
    if (!isSoundOn()) return;
    const ac = audio(); if (!ac) return;
    const master = ac.createGain(); master.gain.value = 0.18;
    const filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = era === 'digital' ? 3200 : 6000;
    master.connect(filter).connect(ac.destination);
    VOICES[era](ac, master, ac.currentTime + 0.02);
}
