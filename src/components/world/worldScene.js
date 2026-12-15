// src/components/world/worldScene.js
// The three.js side of "Explore in 3D": loads the Relay Ruin, lights and dresses it,
// flies the guided camera and keeps the HTML pointers pinned over the beacons.
// WorldExperience.js owns the React UI and calls into this through the returned API.
//
// Look: dusk sky with a sunset glow and a moon, a moving cloud sea below, real-time moon
// shadows, sky-based ambient light, bloom on everything that glows. Stone colour comes
// from the vertex colours painted (and AO-baked) in Blender, plus a fine grain here.
//
// Quality: starts high, measures the frame rate once the world is up and steps down
// (shadows off, then lower resolution, then no bloom) if the device can't keep up.
// ?worldq=high or ?worldq=low pins a tier (used for testing).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import createFido from './worldFido';

const BASE = process.env.PUBLIC_URL || '';
const WORLD_URL = `${BASE}/assets/world/relay-ruin.glb`;
const DRACO_PATH = `${BASE}/assets/world/draco/`;
const PORTRAIT_URL = `${BASE}/images/Intro/ShreyasSreenivasPhoto.jpeg`;

// Where the light comes from: the sun has just set on the far side, the moon is up behind the visitor
const SUN_DIR = new THREE.Vector3(-0.35, 0.04, -1).normalize();
const MOON_DIR = new THREE.Vector3(-0.45, 0.72, 0.52).normalize();

const easeInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const easeInOutSine = (k) => -(Math.cos(Math.PI * k) - 1) / 2;
const INTRO_MS = 7000;

// Shared GLSL: value noise
const NOISE_GLSL = `
float wHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float wNoise(vec3 x) {
	vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
	return mix(mix(mix(wHash(i), wHash(i + vec3(1,0,0)), f.x), mix(wHash(i + vec3(0,1,0)), wHash(i + vec3(1,1,0)), f.x), f.y),
	           mix(mix(wHash(i + vec3(0,0,1)), wHash(i + vec3(1,0,1)), f.x), mix(wHash(i + vec3(0,1,1)), wHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float wFbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * wNoise(p); p *= 2.03; a *= 0.5; } return s; }
`;

const FINISH_GLSL = `
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
`;

const SKY_VERT = `
varying vec3 vDir;
void main() {
	vDir = normalize(position);
	gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const SKY_FRAG = `
uniform vec3 sunDir;
uniform vec3 moonDir;
varying vec3 vDir;
${NOISE_GLSL}
void main() {
	vec3 d = normalize(vDir);
	float h = d.y;
	vec3 top = vec3(0.004, 0.007, 0.03);
	vec3 mid = vec3(0.045, 0.025, 0.09);
	vec3 horizon = vec3(0.13, 0.06, 0.12);
	vec3 c = mix(horizon, mid, smoothstep(0.0, 0.18, h));
	c = mix(c, top, smoothstep(0.12, 0.7, h));
	// sunset glow, strongest toward where the sun went down
	float sun = max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(sunDir.x, 0.0, sunDir.z))), 0.0);
	float band = exp(-max(h, 0.0) * 9.0) * smoothstep(-0.12, 0.02, h);
	c += vec3(0.55, 0.2, 0.07) * band * pow(sun, 5.0) * 0.9;
	c += vec3(0.16, 0.06, 0.1) * band * 0.5;
	// thin high cloud streaks catching the last light
	float streak = wFbm(vec3(d.x * 3.0 / (h + 0.25), d.z * 9.0 / (h + 0.25), 1.0));
	c += vec3(0.2, 0.08, 0.1) * smoothstep(0.55, 0.85, streak) * smoothstep(0.0, 0.08, h) * smoothstep(0.45, 0.05, h) * (0.35 + pow(sun, 3.0));
	// the moon and its halo
	float m = dot(d, moonDir);
	c += vec3(0.6, 0.66, 0.8) * smoothstep(0.9993, 0.9996, m) * 3.0;
	c += vec3(0.08, 0.09, 0.16) * pow(max(m, 0.0), 80.0);
	c = mix(c, vec3(0.03, 0.02, 0.05), smoothstep(0.0, -0.25, h));
	gl_FragColor = vec4(c, 1.0);
	${FINISH_GLSL}
}`;

// The sea of clouds under the island
const CLOUD_VERT = `
varying vec3 vWorld;
void main() {
	vec4 w = modelMatrix * vec4(position, 1.0);
	vWorld = w.xyz;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;
const CLOUD_FRAG = `
uniform float time;
uniform vec3 sunDir;
uniform vec3 horizon;
varying vec3 vWorld;
${NOISE_GLSL}
void main() {
	vec2 p = vWorld.xz * 0.012;
	float n = wFbm(vec3(p + vec2(time * 0.006, time * 0.003), time * 0.01));
	float n2 = wFbm(vec3(p * 2.7 - vec2(time * 0.01, 0.0), 3.0));
	float puff = smoothstep(0.3, 0.75, n * 0.7 + n2 * 0.4);
	vec3 shade = vec3(0.012, 0.01, 0.026);
	vec3 lit = vec3(0.075, 0.05, 0.11);
	vec3 toward = normalize(vec3(vWorld.x, 0.0, vWorld.z) + 1e-4);
	float sunSide = max(dot(toward, normalize(vec3(sunDir.x, 0.0, sunDir.z))), 0.0);
	lit += vec3(0.16, 0.06, 0.025) * pow(sunSide, 3.0);
	vec3 c = mix(shade, lit, puff);
	float dist = length(vWorld.xz - cameraPosition.xz);
	c = mix(c, horizon * 0.6, smoothstep(150.0, 700.0, dist));
	// fade out with distance so the sky's own horizon glow shows through (no hard edge)
	gl_FragColor = vec4(c, 1.0 - smoothstep(450.0, 1100.0, dist));
	${FINISH_GLSL}
}`;

// The Gate's hologram: the real portrait, as cyan light with scanlines and flicker
const HOLO_VERT = `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const HOLO_FRAG = `
uniform sampler2D map;
uniform vec2 uvScale;
uniform float time;
uniform float ready;
varying vec2 vUv;
void main() {
	vec2 uv = (vUv - 0.5) * uvScale + 0.5;
	float l = dot(texture2D(map, uv).rgb, vec3(0.3, 0.59, 0.11));
	l = mix(0.15, l, ready);
	float scan = 0.78 + 0.22 * sin(vUv.y * 260.0 - time * 3.0);
	float flick = 0.93 + 0.07 * sin(time * 23.0) * sin(time * 6.3);
	// an oval vignette keeps the face and drops the photo's bright background
	float edge = smoothstep(0.5, 0.3, length((vUv - vec2(0.5, 0.56)) * vec2(1.15, 0.85)));
	vec3 col = mix(vec3(0.04, 0.2, 0.75), vec3(0.6, 0.85, 1.0), l) * (0.06 + l * 0.75) * scan * flick;
	gl_FragColor = vec4(col * edge, 1.0);
	${FINISH_GLSL}
}`;

// The Workshop's portal veil: a slow violet-cyan swirl
const VEIL_FRAG = `
uniform float time;
varying vec2 vUv;
${NOISE_GLSL}
void main() {
	vec2 p = vUv * 2.0 - 1.0;
	float r = length(p);
	float a = atan(p.y, p.x);
	float sw = sin(a * 3.0 + r * 9.0 - time * 1.6) * 0.5 + 0.5;
	float n = wFbm(vec3(p * 2.5, time * 0.15));
	float mask = smoothstep(1.0, 0.7, r);
	vec3 col = mix(vec3(0.3, 0.12, 0.9), vec3(0.2, 0.75, 1.0), sw * n) * (0.15 + 0.9 * sw * sw * n) * mask;
	col += vec3(0.6, 0.85, 1.0) * smoothstep(0.25, 0.0, r) * 0.4;
	gl_FragColor = vec4(col * 0.55, 1.0);
	${FINISH_GLSL}
}`;

// Fine surface grain for the painted stone, rock and wood (world-space, so no UVs needed)
const addGrain = (mat) => {
	mat.onBeforeCompile = (shader) => {
		shader.vertexShader = shader.vertexShader
			.replace('#include <common>', '#include <common>\nvarying vec3 vGrainPos;')
			.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrainPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
		shader.fragmentShader = shader.fragmentShader
			.replace('#include <common>', `#include <common>\nvarying vec3 vGrainPos;\n${NOISE_GLSL}`)
			.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.78 + 0.3 * wNoise(vGrainPos * 2.4) + 0.14 * wNoise(vGrainPos * 9.0);');
	};
	mat.customProgramCacheKey = () => 'world-grain';
};

const disposeTree = (obj) => {
	obj.traverse((o) => {
		if (o.geometry) o.geometry.dispose();
		const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
		mats.forEach((m) => {
			Object.values(m).forEach((v) => { if (v && v.isTexture) v.dispose(); });
			if (m.uniforms) Object.values(m.uniforms).forEach((u) => { if (u.value && u.value.isTexture) u.value.dispose(); });
			m.dispose();
		});
	});
};

/**
 * @param {object} o
 * @param {HTMLElement} o.mount           element the canvas fills
 * @param {boolean} o.reduced             prefers-reduced-motion: cut instead of fly, no ambient motion
 * @param {() => string} o.getStationId   the current station id
 * @param {() => object} o.getPointers    { [stationId]: HTMLElement } pointer buttons to pin over beacons
 * @param {(f:number) => void} o.onProgress
 * @param {(ids:string[]) => void} o.onReady
 * @param {(err:unknown) => void} o.onFail
 * @param {boolean} o.playIntro           fly up from the clouds to the overview first
 * @param {() => void} o.onIntroEnd       the intro finished or was skipped
 * @param {(id:string, ms:number) => void} o.onTravel  the camera set off for a station
 * @param {(id:string) => void} o.onArrive             ...and got there
 * @param {() => {right:number,bottom:number}} o.getInsets  px covered by the panel, to frame around it
 * @param {() => HTMLElement|null} o.getFidoAnchor     element pinned above Fido's head
 * @param {() => void} o.onFidoClick
 */
export default function createWorldScene({
	mount, reduced, getStationId, getPointers, onProgress, onReady, onFail,
	playIntro, onIntroEnd, onTravel, onArrive, getInsets, getFidoAnchor, onFidoClick,
}) {
	const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
	renderer.outputColorSpace = THREE.SRGBColorSpace;
	renderer.toneMapping = THREE.ACESFilmicToneMapping;
	renderer.toneMappingExposure = 1.05;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFSoftShadowMap;
	mount.appendChild(renderer.domElement);
	renderer.domElement.style.display = 'block';

	const scene = new THREE.Scene();
	const horizon = new THREE.Color(0.13, 0.06, 0.12);
	scene.fog = new THREE.FogExp2(new THREE.Color(0.07, 0.035, 0.085), 0.0042);
	const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1600);

	// ── Sky, clouds, stars ──────────────────────────────────────────────────
	const skyMat = new THREE.ShaderMaterial({
		vertexShader: SKY_VERT,
		fragmentShader: SKY_FRAG,
		uniforms: { sunDir: { value: SUN_DIR }, moonDir: { value: MOON_DIR } },
		side: THREE.BackSide,
		depthWrite: false,
		fog: false,
	});
	const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), skyMat);
	scene.add(sky);

	// Sky-based ambient light: render the sky once into an environment map
	const pmrem = new THREE.PMREMGenerator(renderer);
	const envScene = new THREE.Scene();
	envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), skyMat.clone()));
	const envTarget = pmrem.fromScene(envScene, 0.02);
	scene.environment = envTarget.texture;
	scene.environmentIntensity = 0.9;
	envScene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });

	const cloudMat = new THREE.ShaderMaterial({
		vertexShader: CLOUD_VERT,
		fragmentShader: CLOUD_FRAG,
		uniforms: { time: { value: 0 }, sunDir: { value: SUN_DIR }, horizon: { value: horizon } },
		transparent: true,
		depthWrite: false,
		fog: false,
	});
	const clouds = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400, 1, 1), cloudMat);
	clouds.rotation.x = -Math.PI / 2;
	clouds.position.y = -34;
	scene.add(clouds);

	const STARS = 1800;
	const starPos = new Float32Array(STARS * 3);
	const starCol = new Float32Array(STARS * 3);
	for (let i = 0; i < STARS; i += 1) {
		const u = Math.random() * Math.PI * 2;
		const v = Math.acos(0.08 + Math.random() * 0.92);
		starPos.set([Math.sin(v) * Math.cos(u) * 820, Math.cos(v) * 820, Math.sin(v) * Math.sin(u) * 820], i * 3);
		const k = 0.5 + Math.random() * 1.6;
		starCol.set([k * 0.85, k * 0.9, k], i * 3);
	}
	const starGeo = new THREE.BufferGeometry();
	starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
	starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
	scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, fog: false, transparent: true, depthWrite: false })));

	// ── Lights ─────────────────────────────────────────────────────────────
	scene.add(new THREE.HemisphereLight(0x6f78c8, 0x1a1222, 0.45));
	const moon = new THREE.DirectionalLight(0xb9c6ff, 2.0);
	moon.position.copy(MOON_DIR).multiplyScalar(90);
	moon.castShadow = true;
	moon.shadow.mapSize.set(2048, 2048);
	Object.assign(moon.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 10, far: 200 });
	moon.shadow.bias = -0.0004;
	moon.shadow.normalBias = 0.05;
	scene.add(moon, moon.target);
	const sunRim = new THREE.DirectionalLight(0xff8a50, 0.9);
	sunRim.position.copy(SUN_DIR).multiplyScalar(90);
	scene.add(sunRim);

	// ── Embers drifting up from the forge side ─────────────────────────────
	const EMBERS = 260;
	const emberPos = new Float32Array(EMBERS * 3);
	const emberSpeed = new Float32Array(EMBERS);
	for (let i = 0; i < EMBERS; i += 1) {
		emberPos.set([(Math.random() - 0.5) * 70, Math.random() * 30, (Math.random() - 0.5) * 70], i * 3);
		emberSpeed[i] = 0.4 + Math.random() * 1.2;
	}
	const emberGeo = new THREE.BufferGeometry();
	emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
	const embers = new THREE.Points(emberGeo, new THREE.PointsMaterial({
		color: new THREE.Color(2.4, 1.1, 0.4), size: 0.16, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false,
	}));
	scene.add(embers);

	// ── Post-processing ─────────────────────────────────────────────────────
	const composer = new EffectComposer(renderer);
	composer.addPass(new RenderPass(scene, camera));
	const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.45, 0.8);
	composer.addPass(bloom);
	composer.addPass(new OutputPass());

	// ── Quality tiers ──────────────────────────────────────────────────────
	const pinned = new URLSearchParams(window.location.search).get('worldq');
	const TIERS = [
		{ dpr: 0.85, shadows: false, bloom: false },
		{ dpr: 1, shadows: false, bloom: true },
		{ dpr: 1.25, shadows: true, bloom: true },
		{ dpr: 1.5, shadows: true, bloom: true },
	];
	// phones and tablets start lower; the frame-rate check can still step down from there
	const handheld = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
	let tier = pinned === 'low' ? 0 : pinned === 'high' || !handheld ? TIERS.length - 1 : 1;
	const applyTier = () => {
		const t = TIERS[tier];
		const dpr = Math.min(window.devicePixelRatio || 1, t.dpr);
		renderer.setPixelRatio(dpr);
		composer.setPixelRatio(dpr);
		moon.castShadow = t.shadows;
		mount.dataset.quality = String(tier);
		resize();
	};
	const fps = { frames: 0, start: 0, settled: pinned != null };

	// ── Camera state ───────────────────────────────────────────────────────
	const base = { pos: new THREE.Vector3(30, 80, 140), look: new THREE.Vector3(0, 0, 0) };
	const views = {};
	const beacons = [];
	const anim = { spin: [], bob: [], pulse: [], flicker: [] };
	let portraitMat = null;
	let veilMat = null;
	let tween = null;
	let intro = null;
	const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
	const shift = { x: 0, y: 0, w: 0, h: 0 };
	let fido = null;
	const fidoSpots = {};

	const endIntro = () => {
		if (!intro) return;
		intro = null;
		if (onIntroEnd) onIntroEnd();
	};

	const goTo = (id, instant = false) => {
		const v = views[id];
		if (!v) return;
		endIntro();
		if (fido && fidoSpots[id]) {
			if (instant) fido.place(fidoSpots[id]);
			else fido.goTo(fidoSpots[id]);
		}
		if (instant || reduced) {
			base.pos.copy(v.pos);
			base.look.copy(v.look);
			tween = null;
			if (onArrive) onArrive(id);
			return;
		}
		const p0 = base.pos.clone();
		const dist = p0.distanceTo(v.pos);
		if (dist < 0.05) { if (onArrive) onArrive(id); return; }
		const ctrl = p0.clone().lerp(v.pos, 0.5);
		ctrl.y += Math.min(18, dist * 0.25 + 3); // arc up and over the ruins
		const dur = Math.min(2600, Math.max(1100, dist * 38));
		tween = { id, p0, ctrl, p1: v.pos.clone(), l0: base.look.clone(), l1: v.look.clone(), t0: performance.now(), dur };
		if (onTravel) onTravel(id, dur);
	};

	// The opening shot: rise out of the cloud sea, past the floating rocks, up to the overview
	const startIntro = () => {
		const end = views.overview.pos.clone();
		const pts = [new THREE.Vector3(-150, -24, 150), new THREE.Vector3(-85, -8, 112), new THREE.Vector3(-32, 14, 96), end];
		intro = { curve: new THREE.CatmullRomCurve3(pts, false, 'centripetal'), l0: new THREE.Vector3(0, -16, 0), l1: views.overview.look.clone(), t0: performance.now() };
		base.pos.copy(pts[0]);
		base.look.copy(intro.l0);
	};
	const skipIntro = () => {
		if (!intro) return;
		endIntro();
		goTo('overview');
	};

	// ── Load the world ─────────────────────────────────────────────────────
	const draco = new DRACOLoader().setDecoderPath(DRACO_PATH);
	const loader = new GLTFLoader().setDRACOLoader(draco);
	let disposed = false;

	const dress = (world) => {
		const at = (name) => {
			const o = world.getObjectByName(name);
			return o ? o.getWorldPosition(new THREE.Vector3()) : null;
		};
		const ids = [];
		world.traverse((o) => {
			const m = /^cam_(.+)$/.exec(o.name);
			if (m) ids.push(m[1]);
		});
		ids.forEach((id) => {
			const pos = at(`cam_${id}`);
			const look = at(`look_${id}`);
			if (pos && look) views[id] = { pos, look };
		});

		world.traverse((o) => {
			if (!o.isMesh) return;
			const m = o.material;
			const glows = m.emissive && m.emissiveIntensity > 0 && m.emissive.r + m.emissive.g + m.emissive.b > 0.02;
			if (m.vertexColors) {
				addGrain(m);
				o.receiveShadow = true;
				o.castShadow = o.name !== 'Static_Ground';
			} else if (!glows) {
				o.castShadow = true;
				o.receiveShadow = true;
			}
			if (m.metalness > 0.5) m.metalness = 0.55;
			if (/^(Static_Conduit|Workshop_Portal|Tower_Ring|Relay_Ring)/.test(o.name)) anim.pulse.push({ m, base: m.emissiveIntensity, speed: 1.4, amt: 0.25 });
			if (o.name === 'Static_Crystal') anim.pulse.push({ m, base: m.emissiveIntensity, speed: 0.6, amt: 0.3 });
		});

		const get = (n) => world.getObjectByName(n);
		const track = (list, o, extra) => { if (o) list.push({ o, y: o.position.y, rot: o.rotation.clone(), ...extra }); };
		track(anim.spin, get('Relay_Core'), { axis: 'y', speed: 0.6 });
		track(anim.spin, get('Relay_RingA'), { axis: 'x', speed: 0.5 });
		track(anim.spin, get('Relay_RingB'), { axis: 'z', speed: -0.35 });
		track(anim.spin, get('Tower_Ring'), { axis: 'y', speed: 0.8 });
		for (let i = 0; i < 6; i += 1) track(anim.bob, get(`Shrine_Holo${i}`), { amp: 0.12, speed: 1.3, phase: i, spinY: 0.7 });
		for (let i = 0; i < 9; i += 1) track(anim.bob, get(`Forge_Rune${i}`), { amp: 0.18, speed: 1.1, phase: i * 0.7, spinY: 0.9 });
		for (let i = 0; i < 12; i += 1) track(anim.bob, get(`FloatingRock${i}`), { amp: 0.6, speed: 0.35, phase: i * 1.7, spinY: 0.02 });
		const fidoRoot = get('Fido');
		if (fidoRoot) {
			fido = createFido(fidoRoot, get('Static_Ground'), get('Static_Stone'), reduced);
			ids.forEach((id) => {
				const p = at(`fido_${id}`);
				if (p) fidoSpots[id] = p;
			});
		}
		const fireObj = get('Forge_Fire');
		if (fireObj) anim.flicker.push({ o: fireObj });

		// Lights that belong to the props
		const addLight = (name, color, intensity, dist, offset) => {
			const p = at(name);
			if (!p) return null;
			const l = new THREE.PointLight(color, intensity, dist, 1.8);
			l.position.copy(p).add(offset);
			scene.add(l);
			return l;
		};
		const fireLight = addLight('Forge_Fire', 0xff7a30, 55, 20, new THREE.Vector3(0, 1.0, 0));
		if (fireLight) anim.flicker.push({ light: fireLight, base: 55 });
		addLight('Gate_HoloPortrait', 0x5a9cff, 26, 12, new THREE.Vector3(0, 0.5, 2));
		addLight('Relay_Core', 0x6ab0ff, 40, 16, new THREE.Vector3(0, 0, 0));
		addLight('Workshop_Veil', 0x8a5cff, 30, 14, new THREE.Vector3(0, 0, 0));
		addLight('Tower_Ring', 0xffb070, 30, 16, new THREE.Vector3(0, 0, 0));

		// The Gate's hologram becomes the portrait
		const holo = get('Gate_HoloPortrait');
		if (holo) {
			portraitMat = new THREE.ShaderMaterial({
				vertexShader: HOLO_VERT,
				fragmentShader: HOLO_FRAG,
				uniforms: { map: { value: null }, uvScale: { value: new THREE.Vector2(1, 1) }, time: { value: 0 }, ready: { value: 0 } },
				transparent: true,
				blending: THREE.AdditiveBlending,
				depthWrite: false,
				side: THREE.DoubleSide,
			});
			holo.material.dispose();
			holo.material = portraitMat;
			new THREE.TextureLoader().load(PORTRAIT_URL, (tex) => {
				if (disposed) { tex.dispose(); return; }
				tex.flipY = false;
				tex.colorSpace = THREE.SRGBColorSpace;
				const s = new THREE.Vector3();
				holo.getWorldScale(s);
				const planeAspect = s.x / Math.max(1e-3, s.y);
				const imgAspect = tex.image.width / tex.image.height;
				// cover-crop, keeping the face (upper part of the photo) in frame
				portraitMat.uniforms.uvScale.value.set(Math.min(1, planeAspect / imgAspect), Math.min(1, imgAspect / planeAspect));
				portraitMat.uniforms.map.value = tex;
				portraitMat.uniforms.ready.value = 1;
			});
		}

		const veil = get('Workshop_Veil');
		if (veil) {
			veilMat = new THREE.ShaderMaterial({
				vertexShader: HOLO_VERT,
				fragmentShader: VEIL_FRAG,
				uniforms: { time: { value: 0 } },
				transparent: true,
				blending: THREE.AdditiveBlending,
				depthWrite: false,
				side: THREE.DoubleSide,
			});
			veil.material.dispose();
			veil.material = veilMat;
		}

		const beam = get('Tower_Beam');
		if (beam) {
			const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 1.2, 2.4), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
			beam.material.dispose();
			beam.material = mat;
			const glow = new THREE.Mesh(
				new THREE.CylinderGeometry(1.1, 1.1, 44, 16, 1, true),
				new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 0.35, 0.9), transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
			);
			beam.add(glow);
			anim.pulse.push({ m: mat, opacity: 0.9, speed: 2.2, amt: 0.15 });
		}

		// A floating beacon over each station: crystal + halo
		ids.forEach((id, i) => {
			if (id === 'overview') return;
			const p = at(`beacon_${id}`);
			if (!p) return;
			const g = new THREE.Group();
			g.position.copy(p);
			const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.55), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.9, 3.2) }));
			const halo = new THREE.Mesh(
				new THREE.RingGeometry(0.85, 1.0, 48),
				new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 0.9, 2.6), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
			);
			g.add(crystal, halo);
			g.userData = { id, baseY: p.y, phase: i * 1.3, crystal, halo };
			scene.add(g);
			beacons.push(g);
		});
		return ids;
	};

	loader.load(
		WORLD_URL,
		(gltf) => {
			if (disposed) { disposeTree(gltf.scene); return; }
			const world = gltf.scene;
			scene.add(world);
			world.updateMatrixWorld(true);
			const ids = dress(world);
			onReady(ids);
			fps.start = performance.now() + 2800; // measure once the fly-in is under way
			const startId = getStationId();
			if (fido && fidoSpots[startId]) fido.place(fidoSpots[startId]);
			if (views.overview) {
				base.look.copy(views.overview.look);
				if (reduced) goTo(startId, true);
				else if (playIntro && startId === 'overview') startIntro();
				else {
					base.pos.copy(views.overview.pos).multiplyScalar(1.6).add(new THREE.Vector3(0, 40, 0));
					goTo(startId);
				}
			}
			if (!intro && onIntroEnd) onIntroEnd();
		},
		(e) => { if (e.total) onProgress(e.loaded / e.total); },
		(err) => onFail(err),
	);

	// ── Sizing ─────────────────────────────────────────────────────────────
	function resize() {
		const w = mount.clientWidth;
		const h = mount.clientHeight;
		renderer.setSize(w, h, false);
		composer.setSize(w, h);
		renderer.domElement.style.width = `${w}px`;
		renderer.domElement.style.height = `${h}px`;
		camera.aspect = w / Math.max(1, h);
		// portrait phones: open the field of view so a station still fits across the screen
		camera.fov = camera.aspect < 1 ? Math.min(78, 50 / camera.aspect ** 0.55) : 50;
		camera.updateProjectionMatrix();
	}
	const ro = new ResizeObserver(resize);
	ro.observe(mount);
	applyTier();

	const onMove = (e) => {
		mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
		mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
	};
	window.addEventListener('pointermove', onMove);

	// Fido: click him to hear what he has to say
	const picker = new THREE.Raycaster();
	const ndc = new THREE.Vector2();
	const overFido = (e) => {
		if (!fido) return false;
		const r = renderer.domElement.getBoundingClientRect();
		ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
		picker.setFromCamera(ndc, camera);
		return fido.pick(picker);
	};
	const onCanvasClick = (e) => { if (overFido(e) && onFidoClick) onFidoClick(); };
	const onCanvasHover = (e) => { if (e.pointerType === 'mouse') renderer.domElement.style.cursor = overFido(e) ? 'pointer' : ''; };
	renderer.domElement.addEventListener('click', onCanvasClick);
	renderer.domElement.addEventListener('pointermove', onCanvasHover);

	// ── Frame loop ─────────────────────────────────────────────────────────
	const tmp = new THREE.Vector3();
	const dir = new THREE.Vector3();
	const right = new THREE.Vector3();
	const up = new THREE.Vector3();
	let raf = 0;
	let last = performance.now();
	const frame = (now) => {
		const dt = Math.min(0.05, (now - last) / 1000);
		last = now;
		const t = now / 1000;
		const motion = !reduced;

		if (intro) {
			const k = Math.min(1, (now - intro.t0) / INTRO_MS);
			const e = easeInOutSine(k);
			intro.curve.getPointAt(e, base.pos);
			base.look.lerpVectors(intro.l0, intro.l1, Math.min(1, e / 0.8));
			if (k >= 1) endIntro();
		}
		if (tween) {
			const k = Math.min(1, (now - tween.t0) / tween.dur);
			const e = easeInOut(k);
			const a = (1 - e) * (1 - e);
			const b = 2 * (1 - e) * e;
			const c = e * e;
			base.pos.set(
				a * tween.p0.x + b * tween.ctrl.x + c * tween.p1.x,
				a * tween.p0.y + b * tween.ctrl.y + c * tween.p1.y,
				a * tween.p0.z + b * tween.ctrl.z + c * tween.p1.z,
			);
			base.look.lerpVectors(tween.l0, tween.l1, e);
			if (k >= 1) {
				const arrived = tween.id;
				tween = null;
				if (onArrive) onArrive(arrived);
			}
		}

		// Mouse parallax: a gentle lean, not a free camera
		if (motion) {
			mouse.sx += (mouse.x - mouse.sx) * 0.05;
			mouse.sy += (mouse.y - mouse.sy) * 0.05;
		}
		dir.subVectors(base.look, base.pos).normalize();
		right.crossVectors(dir, THREE.Object3D.DEFAULT_UP).normalize();
		up.crossVectors(right, dir).normalize();
		camera.position.copy(base.pos).addScaledVector(right, mouse.sx * 1.4).addScaledVector(up, -mouse.sy * 0.8);
		camera.lookAt(base.look);

		// Keep the station in the open part of the screen: left of the side panel on desktop,
		// above the bottom sheet on phones (shifts the view window, not the camera)
		const vw = mount.clientWidth;
		const vh = mount.clientHeight;
		const ins = getInsets ? getInsets() : { right: 0, bottom: 0 };
		const ease = motion ? 0.07 : 1;
		const sx = shift.x + (ins.right / 2 - shift.x) * ease;
		const sy = shift.y + (ins.bottom / 2 - shift.y) * ease;
		if (Math.abs(sx - shift.x) > 0.05 || Math.abs(sy - shift.y) > 0.05 || vw !== shift.w || vh !== shift.h) {
			Object.assign(shift, { x: sx, y: sy, w: vw, h: vh });
			camera.setViewOffset(vw, vh, sx, sy, vw, vh);
		}

		// Ambient life
		cloudMat.uniforms.time.value = motion ? t : 0;
		if (portraitMat) portraitMat.uniforms.time.value = motion ? t : 1;
		if (veilMat) veilMat.uniforms.time.value = motion ? t : 1;
		if (motion) {
			anim.spin.forEach((s) => { s.o.rotation[s.axis] += dt * s.speed; });
			anim.bob.forEach((s) => {
				s.o.position.y = s.y + Math.sin(t * s.speed + s.phase) * s.amp;
				s.o.rotation.y += dt * s.spinY;
			});
			anim.pulse.forEach((s) => {
				const k = 1 + Math.sin(t * s.speed) * s.amt;
				if (s.opacity != null) s.m.opacity = s.opacity * k;
				else s.m.emissiveIntensity = s.base * k;
			});
			anim.flicker.forEach((s) => {
				const k = 0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7.7 + 1) + 0.05 * Math.sin(t * 31);
				if (s.light) s.light.intensity = s.base * k;
				else s.o.scale.set(1, 0.85 + 0.3 * k, 1);
			});
			const arr = emberGeo.attributes.position.array;
			for (let i = 0; i < EMBERS; i += 1) {
				arr[i * 3 + 1] += emberSpeed[i] * dt;
				arr[i * 3] += Math.sin(t * 0.7 + i) * dt * 0.3;
				if (arr[i * 3 + 1] > 30) arr[i * 3 + 1] = 0;
			}
			emberGeo.attributes.position.needsUpdate = true;
		}

		if (fido) fido.update(dt, t, camera.position);

		const hereId = getStationId();
		beacons.forEach((g) => {
			const { baseY, phase, crystal, halo } = g.userData;
			g.visible = g.userData.id !== hereId;
			g.position.y = baseY + (motion ? Math.sin(t * 1.6 + phase) * 0.25 : 0);
			if (motion) crystal.rotation.y += dt * 1.2;
			halo.quaternion.copy(camera.quaternion);
			halo.material.opacity = 0.45 + 0.3 * Math.sin(t * 2 + phase);
		});

		if (TIERS[tier].bloom) composer.render(dt);
		else renderer.render(scene, camera);

		// Step quality down if this device can't hold ~40fps
		if (!fps.settled && fps.start && now > fps.start) {
			fps.frames += 1;
			const span = now - fps.start;
			if (span > 2000) {
				const rate = (fps.frames * 1000) / span;
				if (rate < 40 && tier > 0) {
					tier -= rate < 24 ? Math.min(2, tier) : 1;
					applyTier();
					fps.frames = 0;
					fps.start = now + 600;
				} else fps.settled = true;
			}
		}

		// Keep the HTML pointers pinned over their beacons
		const w = mount.clientWidth;
		const h = mount.clientHeight;
		const pointers = getPointers();
		Object.entries(pointers).forEach(([id, el]) => {
			if (!el) return;
			const g = beacons.find((m) => m.userData.id === id);
			if (!g) { el.style.visibility = 'hidden'; return; }
			tmp.copy(g.position).project(camera);
			const visible = !intro && tmp.z < 1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05 && id !== hereId;
			el.style.visibility = visible ? 'visible' : 'hidden';
			if (visible) el.style.transform = `translate3d(${((tmp.x + 1) / 2) * w}px, ${((1 - tmp.y) / 2) * h}px, 0) translate(-50%, calc(-100% - 22px))`;
		});

		// ...and Fido's speech bubble over his head
		const anchor = getFidoAnchor ? getFidoAnchor() : null;
		if (anchor) {
			const shown = fido && !intro;
			if (shown) fido.headWorld(tmp).project(camera);
			const px = ((tmp.x + 1) / 2) * w;
			const py = ((1 - tmp.y) / 2) * h;
			const onScreen = shown && tmp.z < 1 && px > 40 && px < w - (getInsets ? getInsets().right : 0) - 40 && py > 120 && py < h - 70;
			anchor.style.visibility = shown ? 'visible' : 'hidden';
			// off-screen (or under the panel): the bubble docks in the corner instead
			anchor.dataset.docked = onScreen ? '' : '1';
			anchor.style.transform = onScreen
				? `translate3d(${px}px, ${py}px, 0) translate(-50%, -100%)`
				: `translate3d(16px, ${h - (getInsets ? getInsets().bottom : 0) - 76}px, 0) translate(0, -100%)`;
		}

		raf = requestAnimationFrame(frame);
	};
	raf = requestAnimationFrame(frame);

	return {
		goTo,
		skipIntro,
		getQuality() { return tier; },
		dispose() {
			disposed = true;
			cancelAnimationFrame(raf);
			ro.disconnect();
			window.removeEventListener('pointermove', onMove);
			renderer.domElement.removeEventListener('click', onCanvasClick);
			renderer.domElement.removeEventListener('pointermove', onCanvasHover);
			draco.dispose();
			disposeTree(scene);
			skyMat.dispose();
			envTarget.dispose();
			pmrem.dispose();
			composer.dispose();
			renderer.dispose();
			renderer.forceContextLoss();
			renderer.domElement.remove();
		},
	};
}
