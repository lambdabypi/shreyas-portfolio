// src/components/effects/LiquidTransition.js
// Effect 4: liquid melt between sections.
// Used for long nav jumps: a dark fluid with a drippy, noise-driven front and caustic
// ripples pours down over the page, the page jumps to the target section under it, and
// it drains away to reveal the new section. The outgoing content also sags slightly
// (transform only, compositor-cheap).
// Why a shader overlay instead of displacing the DOM: an SVG feDisplacementMap over the
// glass panels measured ~4x slower per frame, which breaks 60fps. This shader runs at
// half resolution, only during the transition; at rest the canvas isn't drawn at all.
// Desktop only.
import { useEffect, useRef } from 'react';
import { useMotionCapability, whenIdle, LIQUID_EXIT_MS } from '../../hooks/useMotionCapability';
import { createProgram, bindAttribute } from './webgl';

const EXIT_MS = LIQUID_EXIT_MS; // changeSection jumps once the page is covered
const ENTER_MS = 560;
const RES = 0.5;       // render scale

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; vUv.y = 1.0 - vUv.y; gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `
precision mediump float;
varying vec2 vUv;
uniform float uTop;    // fluid top edge (0 = top of screen, 1 = bottom)
uniform float uBottom; // fluid leading edge
uniform float uTime;
uniform vec2 uRes;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1) * 0.3 + noise(p * 4.3) * 0.15; }

void main() {
	vec2 uv = vUv;
	float aspect = uRes.x / uRes.y;
	float x = uv.x * aspect;

	// Drippy edges: slow wide waves plus narrow drips.
	float drips = pow(noise(vec2(x * 9.0, 3.0)), 3.0) * 0.16;
	float waveB = (fbm(vec2(x * 2.2, uTime * 0.7)) - 0.5) * 0.12 + drips;
	float waveT = (fbm(vec2(x * 2.6 + 7.0, uTime * 0.6)) - 0.5) * 0.1 - drips * 0.6;
	float bottom = uBottom + waveB;
	float top = uTop + waveT;

	float px = 1.5 / uRes.y;
	float inside = smoothstep(bottom + px, bottom - px, uv.y) * smoothstep(top - px, top + px, uv.y);
	if (inside <= 0.001) { gl_FragColor = vec4(0.0); return; }

	// Body: deep navy with drifting caustics in the site's blue/violet.
	vec2 q = vec2(x * 3.0, uv.y * 3.0 - uTime * 0.35);
	float c = fbm(q + fbm(q * 1.7 + uTime * 0.2) * 1.5);
	float caustic = pow(1.0 - abs(c * 2.0 - 1.0), 6.0);
	vec3 col = mix(vec3(0.02, 0.03, 0.08), vec3(0.06, 0.05, 0.16), uv.y);
	col += caustic * mix(vec3(0.23, 0.35, 0.95), vec3(0.55, 0.3, 0.95), uv.x) * 0.28;

	// Meniscus: a bright rim right behind each moving edge.
	float rimB = exp(-abs(bottom - uv.y) * 90.0);
	float rimT = exp(-abs(uv.y - top) * 90.0);
	col += (rimB + rimT) * vec3(0.45, 0.55, 1.0) * 0.55;

	float a = inside * 0.97;
	gl_FragColor = vec4(col * a, a);
}`;

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

const Liquid = ({ targetRef, active }) => {
	const canvasRef = useRef(null);
	const glRef = useRef(null);
	const wasActive = useRef(active);

	// Compile once, when idle, so the first transition has no setup cost.
	useEffect(() => whenIdle(() => {
		const canvas = canvasRef.current;
		const gl = canvas && canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
		if (!gl) return;
		let program;
		try {
			program = createProgram(gl, VERT, FRAG, ['uTop', 'uBottom', 'uTime', 'uRes']);
		} catch (err) {
			console.warn('Liquid transition disabled, shader failed:', err);
			return; // no liquid; the plain fade still runs
		}
		bindAttribute(gl, program.prog, 'aPos', new Float32Array([-1, -1, 3, -1, -1, 3]), 2);
		gl.clearColor(0, 0, 0, 0);
		glRef.current = { gl, u: program.uniforms };
	}), []);

	useEffect(() => {
		const el = targetRef.current;
		const canvas = canvasRef.current;
		const ctx = glRef.current;
		if (active === wasActive.current) return undefined;
		wasActive.current = active;
		if (!el || !canvas || !ctx) return undefined;
		const { gl, u } = ctx;
		const exiting = active;
		const dur = exiting ? EXIT_MS : ENTER_MS;
		const t0 = performance.now();
		let raf = 0;

		const w = Math.round(window.innerWidth * RES);
		const h = Math.round(window.innerHeight * RES);
		if (canvas.width !== w || canvas.height !== h) {
			canvas.width = w;
			canvas.height = h;
			gl.viewport(0, 0, w, h);
		}
		gl.uniform2f(u.uRes, w, h);
		canvas.style.visibility = 'visible';

		// Outgoing content sags as it melts; incoming content settles up into place.
		el.style.transformOrigin = '50% 0%';
		el.style.transition = `transform ${EXIT_MS}ms cubic-bezier(0.5, 0, 0.75, 0)`;
		el.style.transform = exiting ? 'translateY(14px) scaleY(1.04)' : '';
		if (!exiting) el.style.transition = `transform ${ENTER_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`;

		const step = (now) => {
			const t = Math.min(1, (now - t0) / dur);
			const e = easeInOut(t);
			// Exit: leading edge pours from above the screen to below it.
			// Enter: the trailing edge drains down after it.
			const top = exiting ? -0.3 : -0.3 + e * 1.6;
			const bottom = exiting ? -0.25 + e * 1.55 : 1.3;
			gl.clear(gl.COLOR_BUFFER_BIT);
			gl.uniform1f(u.uTop, top);
			gl.uniform1f(u.uBottom, bottom);
			gl.uniform1f(u.uTime, now / 1000);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
			if (t < 1) raf = requestAnimationFrame(step);
			else if (!exiting) {
				canvas.style.visibility = 'hidden';
				el.style.transition = '';
				el.style.transform = '';
				el.style.transformOrigin = '';
			}
		};
		raf = requestAnimationFrame(step);
		return () => cancelAnimationFrame(raf);
	}, [active, targetRef]);

	useEffect(() => () => {
		const el = targetRef.current;
		if (el) { el.style.transition = ''; el.style.transform = ''; el.style.transformOrigin = ''; }
		const ctx = glRef.current;
		const lose = ctx && ctx.gl.getExtension('WEBGL_lose_context');
		if (lose) lose.loseContext();
	}, [targetRef]);

	return (
		<canvas
			ref={canvasRef}
			aria-hidden="true"
			data-effect="liquid"
			className="fixed inset-0 w-full h-full pointer-events-none z-[25]"
			style={{ visibility: 'hidden' }}
		/>
	);
};

const LiquidTransition = (props) => {
	const { rich } = useMotionCapability();
	return rich ? <Liquid {...props} /> : null;
};

export default LiquidTransition;
