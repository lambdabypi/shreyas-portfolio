// src/components/effects/ParticlePortrait.js
// Effect 1 + 2: particle portrait with a depth map, overlaid on the real photo.
// At rest the real <img> is shown and this canvas draws nothing. When the portrait
// explodes, the photo crossfades out over the first quarter of the dissolve while ~11k
// WebGL points, sampled from the same photo, take over exactly where its pixels were.
// They fly out into a 3D cloud that follows the cursor, using a procedural depth map
// (head ellipsoid + nose, receding backdrop) so the face gains real depth and tilt as it
// comes apart. On reassembly the points flatten back onto the photo and it fades back in.
// It explodes on load and when the pointer leaves the photo, and reassembles on hover
// or after a few seconds. Raw WebGL (no three.js) keeps this lazy chunk tiny.
// Desktop only.
import { useEffect, useRef } from 'react';
import { createProgram, bindAttribute } from './webgl';

const GRID = 120;            // sample grid across the photo (points ~= GRID^2 * pi/4)
const CANVAS_SCALE = 2.8;    // canvas size relative to the photo's radius*2, room for the cloud
const DISSOLVE_DELAY = 900;  // ms after load before the intro dissolve
const REASSEMBLE_AFTER = 2800;

const VERT = `
attribute vec3 aHome;
attribute vec3 aCloud;
attribute vec3 aColor;
attribute float aSeed;
uniform float uMix;
uniform float uTime;
uniform float uScale;
uniform float uPointSize;
uniform vec2 uMouse;
varying vec3 vColor;
varying float vAlpha;
varying float vM;

void main() {
	float m = clamp(uMix * 1.6 - aSeed * 0.6, 0.0, 1.0);
	m = m * m * (3.0 - 2.0 * m);

	// Flat and untilted at m = 0 so the points match the photo exactly at the handoff;
	// depth and tilt grow as each point leaves.
	vec3 home = vec3(aHome.xy, aHome.z * m);
	vec3 drift = vec3(
		sin(uTime * 0.6 + aSeed * 40.0),
		cos(uTime * 0.5 + aSeed * 31.0),
		sin(uTime * 0.4 + aSeed * 17.0)) * 0.09;
	vec3 p = mix(home, aCloud + drift, m);

	float ry = uMouse.x * 0.9 * m;
	float rx = -uMouse.y * 0.6 * m;
	float cy = cos(ry), sy = sin(ry);
	p = vec3(cy * p.x + sy * p.z, p.y, -sy * p.x + cy * p.z);
	float cx = cos(rx), sx = sin(rx);
	p = vec3(p.x, cx * p.y - sx * p.z, sx * p.y + cx * p.z);

	p.xy += uMouse * m * 0.35 * (1.0 + p.z * 0.5);

	float persp = 1.0 / (1.0 - p.z * 0.28);
	gl_Position = vec4(p.xy * persp * uScale, 0.0, 1.0);
	gl_PointSize = uPointSize * persp * mix(1.0, 1.4, m);
	vColor = aColor;
	// The pale studio backdrop thins out in the cloud so the face colours carry it.
	float backdrop = step(aHome.z, -0.1);
	vAlpha = mix(1.0, (0.5 + 0.5 * fract(aSeed * 7.31)) * mix(1.0, 0.16, backdrop), m);
	vM = m;
}`;

const FRAG = `
precision mediump float;
varying vec3 vColor;
varying float vAlpha;
varying float vM;
void main() {
	float d = length(gl_PointCoord - 0.5);
	// Square, fully opaque points while assembled (so it reads as the photo),
	// soft round sparks once dissolved.
	float round = 1.0 - smoothstep(0.15, 0.5, d);
	float a = vAlpha * mix(1.0, round, vM);
	vec3 c = mix(vColor, vColor * 1.15 + 0.05, vM);
	gl_FragColor = vec4(c * a, a);
}`;

// Procedural depth map for this portrait (coords are the cover-cropped square, 0..1).
const depthAt = (u, v, r, g, b) => {
	const lum = 0.299 * r + 0.587 * g + 0.114 * b;
	const sat = Math.max(r, g, b) - Math.min(r, g, b);
	if (lum > 0.78 && sat < 0.16) return -0.18; // pale backdrop recedes
	const e = ((u - 0.44) / 0.25) ** 2 + ((v - 0.45) / 0.36) ** 2;
	const head = e < 1 ? 0.32 * Math.sqrt(1 - e) : 0;
	const dn = Math.hypot(u - 0.45, v - 0.52);
	const nose = dn < 0.07 ? 0.08 * (1 - dn / 0.07) : 0;
	return Math.max(head + nose, 0.04); // torso and hair sit just above the backdrop
};

const buildPoints = (img) => {
	const c = document.createElement('canvas');
	c.width = GRID;
	c.height = GRID;
	const ctx = c.getContext('2d', { willReadFrequently: true });
	// Match the <img>'s object-cover/object-top crop to a square.
	const side = Math.min(img.naturalWidth, img.naturalHeight);
	const sx = (img.naturalWidth - side) / 2;
	ctx.drawImage(img, sx, 0, side, side, 0, 0, GRID, GRID);
	const data = ctx.getImageData(0, 0, GRID, GRID).data;

	const home = [], cloud = [], color = [], seed = [];
	for (let j = 0; j < GRID; j++) {
		for (let i = 0; i < GRID; i++) {
			const x = ((i + 0.5) / GRID) * 2 - 1;
			const y = 1 - ((j + 0.5) / GRID) * 2;
			const dist = Math.hypot(x, y);
			if (dist > 1) continue;
			const k = (j * GRID + i) * 4;
			const r = data[k] / 255, g = data[k + 1] / 255, b = data[k + 2] / 255;
			home.push(x, y, depthAt((i + 0.5) / GRID, (j + 0.5) / GRID, r, g, b));
			color.push(r, g, b);

			// Volumetric cloud: an expanded, loosely held copy of the face plus a random
			// offset in a sphere, so the portrait still reads faintly while dissolved.
			const spread = 1.15 + Math.random() * 0.45;
			const th = Math.random() * Math.PI * 2;
			const ph = Math.acos(2 * Math.random() - 1);
			const rr = 0.6 * Math.cbrt(Math.random());
			cloud.push(
				x * spread + rr * Math.sin(ph) * Math.cos(th),
				y * spread + rr * Math.sin(ph) * Math.sin(th),
				(Math.random() - 0.5) * 1.2 + rr * Math.cos(ph));
			seed.push(Math.random() * 0.6 + dist * 0.4);
		}
	}
	return {
		count: seed.length,
		home: new Float32Array(home),
		cloud: new Float32Array(cloud),
		color: new Float32Array(color),
		seed: new Float32Array(seed),
	};
};

const ParticlePortrait = ({ anchorRef, hoverRef, src, hidden, onReady }) => {
	const canvasRef = useRef(null);
	const hiddenRef = useRef(hidden);
	hiddenRef.current = hidden;

	useEffect(() => {
		const canvas = canvasRef.current;
		const anchor = anchorRef.current;
		const hoverEl = hoverRef.current || anchor;
		if (!canvas || !anchor) return undefined;

		let disposed = false;
		let raf = 0;
		let gl = null;
		let timer = 0;
		const state = {
			mix: 0, target: 0,
			mouse: [0, 0], mouseTarget: [0, 0],
			last: 0, start: 0, count: 0,
			size: 0, radius: 0,
		};

		const dpr = Math.min(window.devicePixelRatio || 1, 2);

		// The canvas is centred on the photo by CSS (it lives inside the ring), so it
		// follows any layout change; only its size depends on the photo's.
		const layout = () => {
			state.radius = anchor.offsetWidth / 2;
			state.size = Math.round(anchor.offsetWidth * CANVAS_SCALE);
			canvas.style.width = `${state.size}px`;
			canvas.style.height = `${state.size}px`;
			const px = Math.round(state.size * dpr);
			if (canvas.width !== px) {
				canvas.width = px;
				canvas.height = px;
				if (gl) gl.viewport(0, 0, px, px);
			}
		};

		const schedule = () => {
			if (!raf && !disposed) raf = requestAnimationFrame(frame);
		};

		const setTarget = (t) => {
			state.target = t;
			schedule();
		};

		const scheduleReassemble = () => {
			clearTimeout(timer);
			timer = setTimeout(() => setTarget(0), REASSEMBLE_AFTER);
		};

		const onMove = (e) => {
			const r = anchor.getBoundingClientRect();
			const cx = r.left + r.width / 2;
			const cy = r.top + r.height / 2;
			const norm = window.innerWidth * 0.45;
			state.mouseTarget[0] = Math.max(-1, Math.min(1, (e.clientX - cx) / norm));
			state.mouseTarget[1] = Math.max(-1, Math.min(1, -(e.clientY - cy) / norm));
			if (state.mix > 0 || state.target > 0) schedule(); // at rest the photo is static
		};
		const onEnter = () => { clearTimeout(timer); setTarget(0); };
		const onLeave = () => { setTarget(1); scheduleReassemble(); };

		let uniforms = null;
		let ro = null;

		function frame(now) {
			raf = 0;
			if (disposed || !gl) return;
			if (!state.last) {
				// Resuming from rest: start the cursor smoothing where the cursor is now.
				state.mouse[0] = state.mouseTarget[0];
				state.mouse[1] = state.mouseTarget[1];
			}
			const dt = state.last ? Math.min((now - state.last) / 1000, 0.05) : 0.016;
			state.last = now;

			state.mix += (state.target - state.mix) * (1 - Math.exp(-dt * 2.4));
			if (Math.abs(state.target - state.mix) < 0.0005) state.mix = state.target;
			const k = 1 - Math.exp(-dt * 6);
			state.mouse[0] += (state.mouseTarget[0] - state.mouse[0]) * k;
			state.mouse[1] += (state.mouseTarget[1] - state.mouse[1]) * k;

			// Real photo crossfades with the first quarter of the dissolve (~120ms), so it
			// visibly breaks up as the first points peel off; mirrored on reassembly.
			const t = Math.min(1, state.mix / 0.25);
			anchor.style.opacity = String(1 - t * t * (3 - 2 * t));

			gl.clear(gl.COLOR_BUFFER_BIT);
			if (state.mix === 0 && state.target === 0) {
				state.last = 0; // at rest: photo shown, canvas empty, loop stopped
				return;
			}
			gl.uniform1f(uniforms.uMix, state.mix);
			gl.uniform1f(uniforms.uTime, (now - state.start) / 1000);
			gl.uniform1f(uniforms.uScale, state.radius / (state.size / 2));
			gl.uniform1f(uniforms.uPointSize, ((state.radius * 2) / GRID) * dpr * 1.6);
			gl.uniform2f(uniforms.uMouse, state.mouse[0], state.mouse[1]);
			gl.drawArrays(gl.POINTS, 0, state.count);

			// Render on demand: keep going only while something is still moving.
			// Render on demand: any frame with particles out schedules the next; the frame
			// that lands back at rest returns early above.
			schedule();
		}

		const img = new Image();
		img.decoding = 'async';
		img.src = src;
		img.decode().then(() => {
			if (disposed) return;
			gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true });
			if (!gl) return;
			const pts = buildPoints(img);
			const { prog, uniforms: u } = createProgram(gl, VERT, FRAG, ['uMix', 'uTime', 'uScale', 'uPointSize', 'uMouse']);
			uniforms = u;
			bindAttribute(gl, prog, 'aHome', pts.home, 3);
			bindAttribute(gl, prog, 'aCloud', pts.cloud, 3);
			bindAttribute(gl, prog, 'aColor', pts.color, 3);
			bindAttribute(gl, prog, 'aSeed', pts.seed, 1);
			state.count = pts.count;

			gl.enable(gl.BLEND);
			gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
			gl.clearColor(0, 0, 0, 0);

			layout();
			state.start = performance.now();
			frame(state.start);
			canvas.dataset.ready = 'true';
			onReady(true);

			window.addEventListener('mousemove', onMove, { passive: true });
			ro = new ResizeObserver(() => { layout(); schedule(); });
			ro.observe(anchor);
			hoverEl.addEventListener('pointerenter', onEnter);
			hoverEl.addEventListener('pointerleave', onLeave);

			// Intro: dissolve once, then reassemble.
			timer = setTimeout(() => { setTarget(1); scheduleReassemble(); }, DISSOLVE_DELAY);
		}).catch(() => onReady(false));

		const onLost = (e) => { e.preventDefault(); onReady(false); };
		canvas.addEventListener('webglcontextlost', onLost);

		return () => {
			disposed = true;
			cancelAnimationFrame(raf);
			clearTimeout(timer);
			window.removeEventListener('mousemove', onMove);
			if (ro) ro.disconnect();
			hoverEl.removeEventListener('pointerenter', onEnter);
			hoverEl.removeEventListener('pointerleave', onLeave);
			canvas.removeEventListener('webglcontextlost', onLost);
			anchor.style.opacity = '';
			const lose = gl && gl.getExtension('WEBGL_lose_context');
			if (lose) lose.loseContext();
		};
	}, [anchorRef, hoverRef, src, onReady]);

	// Lives inside the photo's ring, centred on it, so it moves with the layout. It
	// overflows the ring (room for the cloud) without affecting layout.
	return (
		<canvas
			ref={canvasRef}
			aria-hidden="true"
			data-effect="particle-portrait"
			className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-20 transition-opacity duration-300"
			style={{ opacity: hidden ? 0 : 1 }}
		/>
	);
};

export default ParticlePortrait;
