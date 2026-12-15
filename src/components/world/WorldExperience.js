// src/components/world/WorldExperience.js
// "Explore in 3D": the Relay Ruin, a floating citadel where each station is a section of
// the portfolio. Lazy-loaded (its own chunk with three.js) only when someone opens it.
//
// Navigation is a guided tour, not game controls:
//   - glowing pointers float over each station; click one and the camera glides there
//   - Next / Prev, the tour bar, arrow keys, the mouse wheel or a swipe step through in order
//   - Esc returns to the overview (Esc again leaves); "Classic site" leaves any time
// Fido (the husky from the chat) trots along, sits at each stop and says a line; his
// bubble can hand the visitor over to the real chat. Sound is off until switched on.
// Every word shown is HTML, read from the same data as the classic site.
// Reduced motion: no intro, the camera cuts between stations, nothing idles.
import { useCallback, useEffect, useRef, useState } from 'react';
import { getMotionCapability } from '../../hooks/useMotionCapability';
import WORLD_STATIONS from './worldStations';
import WorldPanel, { RESUME_URL } from './WorldPanels';
import createWorldScene from './worldScene';
import createWorldAudio from './worldAudio';

const WHEEL_STEP = 120;
const WHEEL_COOLDOWN = 900;
const SWIPE_PX = 50;
const INTRO_KEY = 'relay-intro-seen';
const SOUND_KEY = 'relay-sound';
const FIDO_MS = 6500;

const FIDO_LINES = {
	overview: "Woof! I'm Fido. Pick a beacon and I'll lead the way.",
	about: "This is my human, Shreyas. He builds AI agents and ships them.",
	projects: "MiniQuest is the big one: six agents planning a whole day out. Every card has the details.",
	experience: "Every banner is a role he's held. Tech Lead at Community Dreams is the newest.",
	skills: "Python, LangGraph, MCP, RAG... this is where he sharpens them.",
	workshop: "For companies he likes, he builds a working prototype of their product and sends it to the founder. Bold, right?",
	contact: "He's open to new roles. Everything you need to reach him is right here.",
};

const storage = (kind) => {
	try {
		return window[kind];
	} catch (err) { // storage can be blocked (private mode, strict cookie settings)
		console.warn('3D world: storage unavailable', err);
		return null;
	}
};

const WorldExperience = ({ onClose, onOpenProject, onAskFido }) => {
	const rootRef = useRef(null);
	const mountRef = useRef(null);
	const panelRef = useRef(null);
	const fidoRef = useRef(null);
	const pointerRefs = useRef({});
	const engine = useRef(null);
	const audio = useRef(null);
	const indexRef = useRef(0);
	const shownIndex = useRef(null);
	const introRef = useRef(true);
	const fidoTimer = useRef(0);
	const wheel = useRef({ acc: 0, last: 0, moved: 0 });
	const touch = useRef(null);
	const [progress, setProgress] = useState(0);
	const [ready, setReady] = useState(false);
	const [failed, setFailed] = useState(false);
	const [introPlaying, setIntroPlaying] = useState(true);
	const [index, setIndex] = useState(0);
	const [fidoSays, setFidoSays] = useState(null);
	const [soundOn, setSoundOn] = useState(() => storage('localStorage')?.getItem(SOUND_KEY) === 'on');
	indexRef.current = index;
	introRef.current = introPlaying;

	const station = WORLD_STATIONS[index];
	const go = useCallback((i) => setIndex(Math.max(0, Math.min(WORLD_STATIONS.length - 1, i))), []);

	const sayFido = useCallback((id) => {
		clearTimeout(fidoTimer.current);
		setFidoSays(FIDO_LINES[id] || null);
		fidoTimer.current = setTimeout(() => setFidoSays(null), FIDO_MS);
	}, []);

	// ── Scene (three.js lives in worldScene.js) ─────────────────────────────
	useEffect(() => {
		const { reduced } = getMotionCapability();
		const session = storage('sessionStorage');
		const playIntro = !reduced && session?.getItem(INTRO_KEY) !== '1';
		let api;
		try {
			api = createWorldScene({
				mount: mountRef.current,
				reduced,
				playIntro,
				getStationId: () => WORLD_STATIONS[indexRef.current].id,
				getPointers: () => pointerRefs.current,
				getFidoAnchor: () => fidoRef.current,
				getInsets: () => {
					const el = panelRef.current;
					if (!el) return { right: 0, bottom: 0 };
					const r = el.getBoundingClientRect();
					const vw = window.innerWidth;
					return r.width > vw * 0.7 ? { right: 0, bottom: window.innerHeight - r.top } : { right: vw - r.left, bottom: 0 };
				},
				onProgress: setProgress,
				onReady: () => setReady(true),
				onFail: (err) => { console.warn('3D world: failed to load', err); setFailed(true); },
				onIntroEnd: () => {
					session?.setItem(INTRO_KEY, '1');
					setIntroPlaying(false);
				},
				onTravel: (id, ms) => {
					clearTimeout(fidoTimer.current);
					setFidoSays(null);
					audio.current?.whoosh(ms);
				},
				onArrive: (id) => {
					const i = WORLD_STATIONS.findIndex((s) => s.id === id);
					audio.current?.chime(Math.max(0, i));
					if (!introRef.current) sayFido(id);
				},
				onFidoClick: () => sayFido(WORLD_STATIONS[indexRef.current].id),
			});
		} catch (err) {
			console.warn('3D world: WebGL unavailable', err);
			setFailed(true);
			return undefined;
		}
		engine.current = api;
		return () => {
			engine.current = null;
			api.dispose();
		};
	}, [sayFido]);

	// Glide to the chosen station. The engine frames the first view itself (intro or not),
	// so only later changes are sent.
	useEffect(() => {
		if (!ready || !engine.current) return;
		if (shownIndex.current === null) { shownIndex.current = index; return; }
		if (shownIndex.current === index) return;
		shownIndex.current = index;
		engine.current.goTo(WORLD_STATIONS[index].id);
	}, [ready, index]);

	// When the intro ends, Fido says hello
	useEffect(() => {
		if (ready && !introPlaying) sayFido(WORLD_STATIONS[indexRef.current].id);
	}, [ready, introPlaying, sayFido]);

	useEffect(() => () => clearTimeout(fidoTimer.current), []);

	// Sound: built on first use; browsers need a click or key press before it can play
	useEffect(() => {
		storage('localStorage')?.setItem(SOUND_KEY, soundOn ? 'on' : 'off');
		if (!soundOn) { audio.current?.stop(); return undefined; }
		if (!audio.current) audio.current = createWorldAudio();
		const start = () => audio.current?.start();
		start();
		window.addEventListener('pointerdown', start, { once: true });
		window.addEventListener('keydown', start, { once: true });
		return () => {
			window.removeEventListener('pointerdown', start);
			window.removeEventListener('keydown', start);
		};
	}, [soundOn]);
	useEffect(() => () => { audio.current?.dispose(); audio.current = null; }, []);

	// Modal housekeeping: focus, stop the page behind from scrolling or reacting to keys
	useEffect(() => {
		rootRef.current?.focus({ preventScroll: true });
		const html = document.documentElement;
		const prevOverflow = html.style.overflow;
		html.style.overflow = 'hidden';
		html.dataset.world = 'open';
		return () => {
			html.style.overflow = prevOverflow;
			delete html.dataset.world;
		};
	}, []);

	const skipIntro = useCallback(() => engine.current?.skipIntro(), []);

	// Keyboard tour (any key skips the intro first)
	useEffect(() => {
		const onKey = (e) => {
			if (e.altKey || e.ctrlKey || e.metaKey) return;
			if (e.target.closest?.('input, textarea, select')) return;
			if (introRef.current && ready) {
				if (e.key !== 'Tab') { e.preventDefault(); skipIntro(); }
				return;
			}
			const i = indexRef.current;
			if (['ArrowRight', 'ArrowDown', 'PageDown'].includes(e.key)) { e.preventDefault(); go(i + 1); }
			else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); go(i - 1); }
			else if (e.key === 'Home') { e.preventDefault(); go(0); }
			else if (e.key === 'End') { e.preventDefault(); go(WORLD_STATIONS.length - 1); }
			else if (e.key === 'Escape') { e.preventDefault(); if (i === 0) onClose(); else go(0); }
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, [go, onClose, ready, skipIntro]);

	// Mouse wheel steps the tour (the side panel scrolls normally)
	const onWheel = (e) => {
		if (e.target.closest('[data-world-panel]')) return;
		const now = performance.now();
		const wh = wheel.current;
		if (now - wh.last > 250) wh.acc = 0;
		wh.last = now;
		if (now - wh.moved < WHEEL_COOLDOWN) return;
		wh.acc += e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY;
		if (Math.abs(wh.acc) >= WHEEL_STEP) {
			if (introRef.current) skipIntro();
			else go(indexRef.current + Math.sign(wh.acc));
			wh.acc = 0;
			wh.moved = now;
		}
	};

	// Swipe left / right on the scene (not on the panel or the bars)
	const onTouchStart = (e) => {
		if (e.touches.length !== 1 || e.target.closest('[data-world-panel], nav, button, a')) { touch.current = null; return; }
		touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
	};
	const onTouchEnd = (e) => {
		const t0 = touch.current;
		touch.current = null;
		if (!t0) return;
		const dx = e.changedTouches[0].clientX - t0.x;
		const dy = e.changedTouches[0].clientY - t0.y;
		if (introRef.current) { skipIntro(); return; }
		if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.3) go(indexRef.current + (dx < 0 ? 1 : -1));
	};

	const atStart = index === 0;
	const atEnd = index === WORLD_STATIONS.length - 1;
	const showUi = ready && !introPlaying;
	const fade = `transition-opacity duration-700 ${showUi ? 'opacity-100' : 'opacity-0 pointer-events-none'}`;

	return (
		<div
			ref={rootRef}
			tabIndex={-1}
			role="dialog"
			aria-modal="true"
			aria-label="3D portfolio: the Relay Ruin"
			data-world-root
			onWheel={onWheel}
			onTouchStart={onTouchStart}
			onTouchEnd={onTouchEnd}
			onPointerDown={(e) => { if (introRef.current && ready && e.pointerType === 'mouse' && !e.target.closest('button, a')) skipIntro(); }}
			className="fixed inset-0 z-[60] bg-[#05060d] text-white outline-none overflow-hidden select-none"
		>
			<div ref={mountRef} className="absolute inset-0" />

			{/* Pointers over each station's beacon */}
			{WORLD_STATIONS.slice(1).map((s, i) => (
				<button
					key={s.id}
					ref={(el) => { pointerRefs.current[s.id] = el; }}
					type="button"
					onClick={() => go(i + 1)}
					className="world-pointer group absolute left-0 top-0 flex flex-col items-center"
					style={{ visibility: 'hidden' }}
					aria-label={`Go to ${s.label}: ${s.place}`}
				>
					<span className="rounded-full border border-white/20 bg-[#0a0d1c]/80 backdrop-blur px-3 py-1 text-xs font-medium text-white shadow-lg group-hover:border-sky-300/70 group-focus-visible:border-sky-300/70 transition-colors">
						{s.label}
						<span className="ml-1.5 hidden text-white/55 group-hover:inline">· {s.place}</span>
					</span>
					<span className="mt-1 h-3 w-px bg-gradient-to-b from-white/60 to-transparent" />
				</button>
			))}

			{/* Fido's speech bubble, pinned over his head by the engine */}
			<div ref={fidoRef} className="absolute left-0 top-0 pb-2" style={{ visibility: 'hidden' }}>
				<div
					role="status"
					className={`world-fido w-max max-w-[16rem] rounded-2xl border border-white/20 bg-[#0a0d1c]/90 backdrop-blur px-3.5 py-2.5 text-xs leading-relaxed text-white/90 shadow-xl transition-all duration-300 ${fidoSays && showUi ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1 pointer-events-none'}`}
				>
					{fidoSays && showUi && (
						<>
							<p><span className="font-semibold text-sky-200">Fido:</span> {fidoSays}</p>
							{onAskFido && (
								<button type="button" onClick={onAskFido} className="mt-1.5 text-sky-300 hover:text-sky-200 underline underline-offset-2">
									Ask me anything →
								</button>
							)}
						</>
					)}
				</div>
			</div>

			{/* Top bar */}
			<div className={`absolute top-0 inset-x-0 flex items-center justify-between gap-3 px-3 sm:px-6 py-3 bg-gradient-to-b from-[#05060d]/80 to-transparent ${fade}`}>
				<div className="min-w-0">
					<p className="text-[0.65rem] uppercase tracking-[0.25em] text-white/50 truncate">Shreyas Sreenivas</p>
					<p className="text-sm font-medium text-white truncate">{station.place}</p>
				</div>
				<div className="flex items-center gap-2 shrink-0">
					<button
						type="button"
						onClick={() => setSoundOn((on) => !on)}
						aria-pressed={soundOn}
						aria-label={soundOn ? 'Turn sound off' : 'Turn sound on'}
						title={soundOn ? 'Sound on' : 'Sound off'}
						className="grid place-items-center w-8 h-8 rounded-full border border-white/20 hover:border-white/40 text-white/80 hover:text-white"
					>
						<svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
							<path d="M11 5 6 9H3v6h3l5 4V5z" />
							{soundOn ? <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /> : <path d="m16 9 5 6m0-6-5 6" />}
						</svg>
					</button>
					<a href={RESUME_URL} target="_blank" rel="noreferrer" className="rounded-full bg-blue-600 hover:bg-blue-500 px-3 sm:px-4 py-1.5 text-sm font-medium text-white">
						Resume
					</a>
					<button type="button" onClick={onClose} className="rounded-full border border-white/20 hover:border-white/40 px-3 sm:px-4 py-1.5 text-sm text-white/85 hover:text-white">
						<span className="hidden sm:inline">Classic site</span>
						<span className="sm:hidden">Exit</span>
					</button>
				</div>
			</div>

			{/* Station panel: a side panel on desktop, a bottom sheet on phones */}
			{showUi && !atStart && (
				<aside
					key={station.id}
					ref={panelRef}
					data-world-panel
					className="world-panel absolute inset-x-2 bottom-[4.25rem] h-[44vh] md:inset-x-auto md:right-6 md:top-20 md:bottom-24 md:h-auto md:w-[26rem] overflow-y-auto overscroll-contain rounded-2xl border border-white/15 bg-[#0a0d1c]/85 backdrop-blur-md p-4 sm:p-5 select-text"
					aria-label={`${station.label}: ${station.place}`}
				>
					<p className="text-[0.65rem] uppercase tracking-[0.2em] text-sky-300/80">{station.place}</p>
					<h2 className="text-lg font-semibold text-white mb-4">{station.label}</h2>
					<WorldPanel id={station.id} onOpenProject={onOpenProject} />
				</aside>
			)}

			{/* Overview welcome */}
			{showUi && atStart && (
				<div className="world-welcome absolute left-1/2 bottom-24 md:bottom-28 -translate-x-1/2 w-[min(32rem,calc(100vw-1.5rem))] rounded-2xl border border-white/15 bg-[#0a0d1c]/80 backdrop-blur-md px-5 sm:px-6 py-5 text-center">
					<h2 className="text-xl font-semibold">The Relay Ruin</h2>
					<p className="mt-1 text-sm text-white/70">
						An old citadel, rewired. Each beacon holds part of my story. <span className="hidden md:inline">Click one, or take the tour.</span><span className="md:hidden">Tap one, swipe, or take the tour.</span>
					</p>
					<button type="button" onClick={() => go(1)} className="mt-4 rounded-full bg-white text-[#0a0d1c] hover:bg-sky-100 px-5 py-2 text-sm font-semibold">
						Start the tour →
					</button>
				</div>
			)}

			{/* Tour bar */}
			<nav aria-label="Tour" className={`absolute bottom-3 md:bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-full border border-white/15 bg-[#0a0d1c]/80 backdrop-blur-md p-1.5 max-w-[calc(100vw-1rem)] overflow-x-auto ${fade}`}>
				<button type="button" onClick={() => go(index - 1)} disabled={atStart} className="rounded-full px-3 py-1.5 text-sm text-white/80 hover:text-white disabled:opacity-30" aria-label="Previous stop">‹</button>
				{WORLD_STATIONS.map((s, i) => (
					<button
						key={s.id}
						type="button"
						onClick={() => go(i)}
						aria-current={i === index ? 'step' : undefined}
						className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs transition-colors ${i === index ? 'bg-white text-[#0a0d1c] font-semibold' : 'text-white/70 hover:text-white hover:bg-white/10'}`}
					>
						{s.label}
					</button>
				))}
				<button type="button" onClick={() => go(index + 1)} disabled={atEnd} className="rounded-full px-3 py-1.5 text-sm text-white/80 hover:text-white disabled:opacity-30" aria-label="Next stop">›</button>
			</nav>

			{/* Intro title card */}
			{ready && introPlaying && (
				<>
					<div className="world-title pointer-events-none absolute inset-x-0 top-[13%] text-center px-6">
						<p className="text-[0.7rem] sm:text-xs uppercase tracking-[0.45em] text-sky-200/80">Shreyas Sreenivas · AI Engineer</p>
						<h1 className="mt-3 text-4xl sm:text-6xl font-semibold tracking-tight text-white drop-shadow-[0_2px_24px_rgba(120,140,255,0.45)]">The Relay Ruin</h1>
						<p className="mt-3 text-sm text-white/60">An interactive portfolio</p>
					</div>
					<button type="button" onClick={skipIntro} className="absolute right-4 bottom-4 rounded-full border border-white/25 bg-[#0a0d1c]/60 backdrop-blur px-4 py-1.5 text-sm text-white/85 hover:text-white hover:border-white/50">
						Skip intro
					</button>
				</>
			)}

			{/* Loading / failure */}
			{(!ready || failed) && (
				<div className="absolute inset-0 flex flex-col items-center justify-center gap-5 bg-[radial-gradient(ellipse_at_center,#141030_0%,#05060d_70%)] px-6 text-center">
					{failed ? (
						<>
							<p className="text-white/85">The 3D world couldn&apos;t load on this device.</p>
							<p className="text-sm text-white/55">Everything in it is on the classic site too.</p>
						</>
					) : (
						<>
							<svg viewBox="0 0 120 120" className="w-24 h-24" aria-hidden="true">
								<circle cx="60" cy="60" r="50" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="2" />
								<circle
									cx="60" cy="60" r="50" fill="none" stroke="url(#relay-g)" strokeWidth="2.5" strokeLinecap="round"
									strokeDasharray={`${Math.max(4, progress * 314)} 314`} transform="rotate(-90 60 60)" className="transition-[stroke-dasharray] duration-200"
								/>
								<g className="world-sigil" style={{ transformOrigin: '60px 60px' }}>
									<circle cx="60" cy="60" r="34" fill="none" stroke="rgba(167,139,250,0.55)" strokeWidth="1" strokeDasharray="3 7" />
									<path d="M60 38 L66 60 L60 82 L54 60 Z" fill="rgba(147,197,253,0.85)" />
								</g>
								<defs>
									<linearGradient id="relay-g" x1="0" y1="0" x2="1" y2="1">
										<stop offset="0" stopColor="#60a5fa" />
										<stop offset="1" stopColor="#a78bfa" />
									</linearGradient>
								</defs>
							</svg>
							<div>
								<p className="text-xs uppercase tracking-[0.35em] text-white/60">Entering the Relay Ruin · {Math.round(progress * 100)}%</p>
								<p className="mt-2 text-sm text-white/45">A 3D take on my portfolio. Everything here is on the classic site too.</p>
							</div>
						</>
					)}
					<button type="button" onClick={onClose} className="text-sm text-white/70 underline underline-offset-4 hover:text-white">
						Use the classic site
					</button>
				</div>
			)}
		</div>
	);
};

export default WorldExperience;
