// src/components/layout/SectionStage.js
// Scene mode (desktop with a mouse, motion allowed): the window never scrolls. Each
// section is a full-screen scene that scrolls on its own; scroll past its end (or above
// its top) and the next scene takes over:
//   - the new scene wipes in behind a glowing edge, rising from the direction of travel
//   - the old one tilts back into the distance and fades
// A dot rail on the right jumps to any scene, and a prompt at the bottom of each scene
// shows what comes next and fills up as you keep scrolling, so the model is learnable.
// Touch devices, small screens and reduced motion get the ordinary flowing page instead.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SECTIONS, usePortfolio } from '../../context/PortfolioContext';
import { useScrollReveal } from '../../hooks/useScrollReveal';
import { setStageScroll } from './pageScroll';

const OUT_MS = 850;
const IN_MS = 950;
const LOCK_MS = 1000;
const PULL = 160;      // px of extra wheel at a scene's edge that turns the page
const GESTURE_GAP = 220; // ms without wheel events that ends a gesture (trackpad inertia included)
const PULL_IDLE = 1000;  // the build-up toward a page turn drains after this long without pushing
const EDGE = 2;

const ids = SECTIONS.map((s) => s.id);
const indexOf = (id) => Math.max(0, ids.indexOf(id));
const atBottom = (el) => el.scrollTop + el.clientHeight >= el.scrollHeight - EDGE;
const atTop = (el) => el.scrollTop <= EDGE;

// Would this wheel scroll something inside the scene (a nested scroller) first?
const nestedCanScroll = (target, scene, dir) => {
	for (let n = target; n && n !== scene; n = n.parentElement) {
		if (!(n instanceof HTMLElement) || n.scrollHeight <= n.clientHeight + 1) continue;
		const oy = getComputedStyle(n).overflowY;
		if (oy !== 'auto' && oy !== 'scroll') continue;
		if (dir > 0 ? !atBottom(n) : !atTop(n)) return true;
	}
	return false;
};

const SectionStage = ({ components }) => {
	const { setActiveSection, registerStageNav } = usePortfolio();
	const stageRef = useRef(null);
	const [current, setCurrent] = useState(() => indexOf(window.location.hash.slice(1)));
	const [leaving, setLeaving] = useState(null); // { index, dir, toEnd }
	const [edge, setEdge] = useState({ bottom: false, top: true });
	const [pull, setPull] = useState({ dir: 0, amount: 0 });
	const lock = useRef(false);
	const gesture = useRef({ last: 0, dir: 0, armed: false, acc: 0, dead: false });
	const currentRef = useRef(current);
	currentRef.current = current;

	useScrollReveal(stageRef, { skip: ['intro'], panels: false, activeId: ids[current] });

	const sceneEl = (i) => stageRef.current?.children[i];

	// Star parallax follows scrolling inside scenes and carries over unchanged across a
	// scene change, so the sky never jumps.
	const virtual = useRef({ value: 0, scene: -1, top: 0 });
	const reportScroll = useCallback(() => {
		const el = sceneEl(currentRef.current);
		if (!el) return;
		const v = virtual.current;
		if (v.scene === currentRef.current) v.value += el.scrollTop - v.top;
		v.scene = currentRef.current;
		v.top = el.scrollTop;
		setStageScroll(v.value);
		setEdge({ bottom: atBottom(el), top: atTop(el) });
	}, []);

	const goTo = useCallback((target, { toEnd = false } = {}) => {
		const from = currentRef.current;
		if (lock.current || target === from || target < 0 || target >= ids.length) return false;
		lock.current = true;
		setLeaving({ index: from, dir: target > from ? 1 : -1, toEnd });
		setCurrent(target);
		setActiveSection(ids[target]);
		setPull({ dir: 0, amount: 0 });
		if (window.location.hash !== `#${ids[target]}`) window.history.pushState(null, '', `#${ids[target]}`);
		setTimeout(() => { lock.current = false; }, LOCK_MS);
		return true;
	}, [setActiveSection]);

	// The nav, the chat and the hero buttons all navigate through here.
	useEffect(() => registerStageNav((id) => goTo(indexOf(id))), [registerStageNav, goTo]);

	// The window itself never scrolls in scene mode.
	useEffect(() => {
		const root = document.documentElement;
		const prev = root.style.overflow;
		root.style.overflow = 'hidden';
		window.scrollTo(0, 0);
		setActiveSection(ids[currentRef.current]);
		return () => {
			root.style.overflow = prev;
			setStageScroll(null);
		};
	}, [setActiveSection]);

	// Scene change: position the incoming scene, then play both halves of the transition.
	useLayoutEffect(() => {
		const incoming = sceneEl(current);
		if (!incoming) return undefined;
		const info = leaving;
		incoming.scrollTop = info && info.toEnd ? incoming.scrollHeight : 0;
		// Keyboard scrolling follows the scene, unless focus is elsewhere on purpose (the chat input)
		const active = document.activeElement;
		if (!active || active === document.body || stageRef.current.contains(active)) incoming.focus({ preventScroll: true });
		reportScroll();
		if (!info) return undefined;

		// A scene shown again must not keep a leftover fade-out from when it last left
		incoming.getAnimations().forEach((a) => a.cancel());
		const outgoing = sceneEl(info.index);
		const d = info.dir;
		const edgeLine = stageRef.current.parentElement.querySelector('[data-stage-edge]');
		const h = stageRef.current.clientHeight;
		const anims = [];

		anims.push(incoming.animate([
			// The dark backing keeps the two scenes' text from overlapping mid-wipe, then dissolves into the sky
			{ clipPath: d > 0 ? 'inset(100% 0% 0% 0% round 48px 48px 0 0)' : 'inset(0% 0% 100% 0% round 0 0 48px 48px)', transform: `translate3d(0, ${d * 7}%, 0)`, backgroundColor: 'rgba(5, 7, 18, 0.97)' },
			{ backgroundColor: 'rgba(5, 7, 18, 0.9)', offset: 0.7 },
			{ clipPath: 'inset(0% 0% 0% 0% round 0px 0px 0 0)', transform: 'none', backgroundColor: 'rgba(5, 7, 18, 0)' },
		], { duration: IN_MS, easing: 'cubic-bezier(0.65, 0, 0.15, 1)' }));

		let outAnim = null;
		if (outgoing) {
			outgoing.style.transformOrigin = d > 0 ? '50% 0%' : '50% 100%';
			outAnim = outgoing.animate([
				{ transform: 'none', opacity: 1 },
				{ transform: `perspective(1400px) translate3d(0, ${-d * 5}%, 0) rotateX(${d * 9}deg) scale(0.86)`, opacity: 0 },
			], { duration: OUT_MS, easing: 'cubic-bezier(0.55, 0, 0.75, 0.2)', fill: 'forwards' });
			anims.push(outAnim);
		}

		if (edgeLine) {
			anims.push(edgeLine.animate([
				{ transform: `translate3d(0, ${d > 0 ? h : 0}px, 0) scaleX(0.6)`, opacity: 0 },
				{ opacity: 1, offset: 0.15 },
				{ opacity: 1, offset: 0.8 },
				{ transform: `translate3d(0, ${d > 0 ? 0 : h}px, 0) scaleX(1)`, opacity: 0 },
			], { duration: IN_MS, easing: 'cubic-bezier(0.65, 0, 0.15, 1)' }));
		}

		const t = setTimeout(() => {
			if (outgoing) {
				outgoing.style.display = 'none'; // before cancelling, so it never flashes back at full opacity
				outAnim.cancel(); // by reference: getAnimations() no longer lists it once hidden
				outgoing.style.transformOrigin = '';
			}
			setLeaving(null);
		}, Math.max(IN_MS, OUT_MS) + 30);
		return () => {
			clearTimeout(t);
			anims.forEach((a) => a.cancel());
			if (outgoing) outgoing.style.transformOrigin = '';
		};
		// reportScroll is stable; leaving is read for this change only
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [current]);

	// Wheel: scroll inside the scene; at its edge, a fresh gesture that keeps pushing turns the page.
	useEffect(() => {
		const onWheel = (e) => {
			if (document.documentElement.dataset.world) return; // the 3D world is open on top
			if (e.ctrlKey || e.target.closest?.('[role="dialog"], .glass-chat')) return;
			const scene = sceneEl(currentRef.current);
			if (!scene) return;
			const dy = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaMode === 2 ? e.deltaY * scene.clientHeight : e.deltaY;
			if (!dy) return;
			const dir = dy > 0 ? 1 : -1;
			const now = performance.now();
			const g = gesture.current;
			if (dir !== g.dir || now - g.last > PULL_IDLE) g.acc = 0;
			if (now - g.last > GESTURE_GAP || dir !== g.dir) {
				// A new gesture only counts toward a page turn if it starts at the edge,
				// so momentum from scrolling through a scene never flips it by accident.
				// The build-up carries across gestures, so separate mouse-wheel notches add up.
				g.dir = dir;
				g.dead = false;
				g.armed = dir > 0 ? atBottom(scene) : atTop(scene);
				if (!g.armed) g.acc = 0;
			}
			g.last = now;
			if (!scene.contains(e.target) && e.target !== document.body && e.target !== document.documentElement) {
				// Wheel over fixed chrome (nav, rail): scroll the scene for it
				if (!e.target.closest?.('nav')) return;
				scene.scrollBy({ top: dy });
			}
			if (g.dead || lock.current || !g.armed || nestedCanScroll(e.target, scene, dir)) return;
			const next = currentRef.current + dir;
			if (next < 0 || next >= ids.length) return;
			g.acc += Math.abs(dy);
			setPull({ dir, amount: Math.min(1, g.acc / PULL) });
			if (g.acc >= PULL) {
				g.dead = true; // the rest of this gesture (inertia) is spent
				g.acc = 0;
				goTo(next, { toEnd: dir < 0 });
			}
		};
		window.addEventListener('wheel', onWheel, { passive: true });
		return () => window.removeEventListener('wheel', onWheel);
	}, [goTo]);

	// Let the pull meter drain when the wheel stops short of turning the page.
	useEffect(() => {
		if (!pull.amount) return undefined;
		const t = setTimeout(() => setPull({ dir: 0, amount: 0 }), PULL_IDLE);
		return () => clearTimeout(t);
	}, [pull]);

	// Keyboard: arrows / Page keys / Space scroll the scene, and turn the page at its edge.
	useEffect(() => {
		const onKey = (e) => {
			if (document.documentElement.dataset.world) return;
			if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
			const t = e.target;
			if (t.closest?.('input, textarea, select, [contenteditable="true"], [role="dialog"], .glass-chat')) return;
			const scene = sceneEl(currentRef.current);
			if (!scene) return;
			const page = scene.clientHeight * 0.85;
			const map = { ArrowDown: 80, ArrowUp: -80, PageDown: page, PageUp: -page, ' ': e.shiftKey ? -page : page };
			if (e.key === 'Home' || e.key === 'End') {
				e.preventDefault();
				goTo(e.key === 'Home' ? 0 : ids.length - 1);
				return;
			}
			const step = map[e.key];
			if (step === undefined) return;
			if (e.key === ' ' && t.closest?.('button, a, summary')) return;
			e.preventDefault();
			const dir = step > 0 ? 1 : -1;
			if (dir > 0 ? atBottom(scene) : atTop(scene)) goTo(currentRef.current + dir, { toEnd: dir < 0 });
			else scene.scrollBy({ top: step, behavior: 'smooth' });
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, [goTo]);

	// Back / forward buttons and pasted hash links
	useEffect(() => {
		const onPop = () => {
			const id = window.location.hash.slice(1);
			if (ids.includes(id)) goTo(indexOf(id));
		};
		window.addEventListener('popstate', onPop);
		return () => window.removeEventListener('popstate', onPop);
	}, [goTo]);

	useEffect(() => {
		window.addEventListener('resize', reportScroll);
		return () => window.removeEventListener('resize', reportScroll);
	}, [reportScroll]);

	const next = SECTIONS[current + 1];
	const prev = SECTIONS[current - 1];
	const showNext = next && edge.bottom && !leaving;
	const showPrev = prev && pull.dir < 0 && pull.amount > 0 && !leaving;

	return (
		<div className="fixed inset-x-0 bottom-0 top-14 sm:top-16 z-10 overflow-hidden">
			<main ref={stageRef} className="absolute inset-0">
				{SECTIONS.map(({ id }, i) => {
					const Section = components[id];
					const visible = i === current || (leaving && i === leaving.index);
					return (
						<section
							key={id}
							id={id}
							tabIndex={-1}
							aria-hidden={i !== current}
							onScroll={i === current ? reportScroll : undefined}
							className="stage-scene absolute inset-0 overflow-y-auto overscroll-contain outline-none px-3 sm:px-4 pt-6 sm:pt-10 pb-28"
							style={{ display: visible ? 'block' : 'none', zIndex: i === current ? 2 : 1 }}
						>
							<div className="w-full flex justify-center min-h-full">
								<Section />
							</div>
						</section>
					);
				})}
			</main>

			{/* The glowing edge that leads each wipe */}
			<div data-stage-edge aria-hidden="true" className="stage-edge pointer-events-none absolute inset-x-0 top-0 h-px opacity-0 z-20" />

			{/* What's next: shown at the bottom of a scene, fills as you keep scrolling */}
			{(showNext || showPrev) && (
				<button
					type="button"
					onClick={() => goTo(showPrev ? current - 1 : current + 1, { toEnd: showPrev })}
					className="stage-hint absolute left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 rounded-full border border-white/15 bg-[#0a0d1c]/85 backdrop-blur px-4 py-2 text-sm text-white/80 hover:text-white"
					style={{ bottom: showPrev ? 'auto' : '3.25rem', top: showPrev ? '1rem' : 'auto' }}
				>
					<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
						<circle cx="11" cy="11" r="9" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="2" />
						<circle
							cx="11" cy="11" r="9" fill="none" stroke="url(#stage-pull)" strokeWidth="2" strokeLinecap="round"
							pathLength="1" strokeDasharray="1" strokeDashoffset={1 - (pull.amount || 0)}
							transform="rotate(-90 11 11)" style={{ transition: 'stroke-dashoffset 120ms linear' }}
						/>
						<path d={showPrev ? 'M7 12.5 11 8.5l4 4' : 'M7 9.5l4 4 4-4'} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
						<defs>
							<linearGradient id="stage-pull" x1="0" x2="1"><stop offset="0" stopColor="#60a5fa" /><stop offset="1" stopColor="#a855f7" /></linearGradient>
						</defs>
					</svg>
					<span>
						<span className="text-white/55">{showPrev ? 'Back to' : 'Next:'}</span>{' '}
						{(showPrev ? prev : next).label}
					</span>
				</button>
			)}

			{/* Section rail */}
			<nav aria-label="Sections" className="absolute right-4 xl:right-6 top-1/2 -translate-y-1/2 z-20 hidden md:flex flex-col items-end gap-3">
				{SECTIONS.map(({ id, label }, i) => (
					<button
						key={id}
						type="button"
						onClick={() => goTo(i)}
						aria-label={label}
						aria-current={i === current ? 'true' : undefined}
						className="group flex items-center gap-2"
					>
						<span className={`text-xs transition-all duration-300 ${i === current ? 'opacity-100 text-white' : 'opacity-0 group-hover:opacity-100 text-white/70'}`}>
							{label}
						</span>
						<span className={`block rounded-full transition-all duration-500 ${i === current ? 'h-6 w-1.5 bg-gradient-to-b from-blue-400 to-purple-500' : 'h-1.5 w-1.5 bg-white/35 group-hover:bg-white/70'}`} />
					</button>
				))}
				<span className="mt-1 text-[0.65rem] tabular-nums tracking-widest text-white/45">
					{String(current + 1).padStart(2, '0')} / {String(ids.length).padStart(2, '0')}
				</span>
			</nav>
		</div>
	);
};

export default SectionStage;
