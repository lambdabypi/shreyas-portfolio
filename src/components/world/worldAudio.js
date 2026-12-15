// src/components/world/worldAudio.js
// Ambient sound for the 3D world, synthesised with WebAudio (no audio files):
//   - wind: filtered noise whose pitch and level drift slowly
//   - a low pad: a soft fifth through a lowpass, barely there
//   - a chime when the camera arrives at a station (a different note per station)
//   - a whoosh while the camera flies
// Off by default; the visitor turns it on with the speaker button. Browsers only allow
// audio after a click or key press, so start() must be called from one.

const NOTES = [392, 523.25, 587.33, 659.25, 783.99, 880, 1046.5]; // G4 then a C-major pentatonic run

const makeNoise = (ctx) => {
	const len = ctx.sampleRate * 2;
	const buf = ctx.createBuffer(1, len, ctx.sampleRate);
	const d = buf.getChannelData(0);
	let last = 0;
	for (let i = 0; i < len; i += 1) {
		last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; // brown-ish: softer than white noise
		d[i] = last * 3.5;
	}
	return buf;
};

export default function createWorldAudio() {
	let ctx = null;
	let master = null;
	let fx = null;
	let noiseBuf = null;
	const nodes = [];

	const build = () => {
		const AC = window.AudioContext || window.webkitAudioContext;
		if (!AC) return false;
		ctx = new AC();
		master = ctx.createGain();
		master.gain.value = 0;
		master.connect(ctx.destination);
		noiseBuf = makeNoise(ctx);

		// a little echo for the chimes
		fx = ctx.createDelay(1);
		fx.delayTime.value = 0.32;
		const fb = ctx.createGain();
		fb.gain.value = 0.35;
		const fxOut = ctx.createGain();
		fxOut.gain.value = 0.5;
		fx.connect(fb).connect(fx);
		fx.connect(fxOut).connect(master);

		// wind
		const wind = ctx.createBufferSource();
		wind.buffer = noiseBuf;
		wind.loop = true;
		const band = ctx.createBiquadFilter();
		band.type = 'bandpass';
		band.frequency.value = 420;
		band.Q.value = 0.7;
		const windGain = ctx.createGain();
		windGain.gain.value = 0.32;
		const lfo = ctx.createOscillator();
		lfo.frequency.value = 0.07;
		const lfoDepth = ctx.createGain();
		lfoDepth.gain.value = 220;
		lfo.connect(lfoDepth).connect(band.frequency);
		const lfo2 = ctx.createOscillator();
		lfo2.frequency.value = 0.045;
		const lfo2Depth = ctx.createGain();
		lfo2Depth.gain.value = 0.14;
		lfo2.connect(lfo2Depth).connect(windGain.gain);
		wind.connect(band).connect(windGain).connect(master);

		// pad
		const pad = ctx.createGain();
		pad.gain.value = 0.045;
		const low = ctx.createBiquadFilter();
		low.type = 'lowpass';
		low.frequency.value = 420;
		[[98, 'sine'], [146.83, 'sine'], [196.4, 'triangle']].forEach(([f, type]) => {
			const o = ctx.createOscillator();
			o.type = type;
			o.frequency.value = f;
			o.connect(low);
			nodes.push(o);
		});
		low.connect(pad).connect(master);

		[wind, lfo, lfo2, ...nodes].forEach((n) => n.start());
		nodes.push(wind, lfo, lfo2);
		return true;
	};

	return {
		/** Turn sound on. Call from a click or key handler. */
		start() {
			if (!ctx && !build()) return;
			ctx.resume();
			master.gain.cancelScheduledValues(ctx.currentTime);
			master.gain.setTargetAtTime(0.7, ctx.currentTime, 0.6);
		},
		stop() {
			if (!ctx) return;
			master.gain.cancelScheduledValues(ctx.currentTime);
			master.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
		},
		/** A soft bell for arriving at station `i`. */
		chime(i) {
			if (!ctx || ctx.state !== 'running') return;
			const t = ctx.currentTime;
			const f = NOTES[i % NOTES.length];
			[[f, 'sine', 0.16], [f * 2.01, 'sine', 0.05], [f * 3, 'triangle', 0.02]].forEach(([freq, type, level]) => {
				const o = ctx.createOscillator();
				o.type = type;
				o.frequency.value = freq;
				const g = ctx.createGain();
				g.gain.setValueAtTime(0, t);
				g.gain.linearRampToValueAtTime(level, t + 0.008);
				g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
				o.connect(g);
				g.connect(master);
				g.connect(fx);
				o.start(t);
				o.stop(t + 2.7);
			});
		},
		/** Rushing air for a flight lasting `ms`. */
		whoosh(ms) {
			if (!ctx || ctx.state !== 'running') return;
			const t = ctx.currentTime;
			const dur = Math.max(0.6, ms / 1000);
			const src = ctx.createBufferSource();
			src.buffer = noiseBuf;
			src.loop = true;
			const band = ctx.createBiquadFilter();
			band.type = 'bandpass';
			band.Q.value = 1.1;
			band.frequency.setValueAtTime(260, t);
			band.frequency.exponentialRampToValueAtTime(1300, t + dur * 0.5);
			band.frequency.exponentialRampToValueAtTime(300, t + dur);
			const g = ctx.createGain();
			g.gain.setValueAtTime(0, t);
			g.gain.linearRampToValueAtTime(0.5, t + dur * 0.45);
			g.gain.linearRampToValueAtTime(0, t + dur);
			src.connect(band).connect(g).connect(master);
			src.start(t);
			src.stop(t + dur + 0.05);
		},
		dispose() {
			if (!ctx) return;
			ctx.close(); // closing the context stops every node in it
			ctx = null;
		},
	};
}
