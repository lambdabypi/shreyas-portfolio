// src/components/effects/ExplodedPipeline.js
// Effect 10: exploded view of MiniQuest's agent pipeline.
// A compact isometric stack separates, as the detail panel scrolls, into one labelled
// layer per agent in pipeline order, sitting on its Redis / ChromaDB base. Labels are
// the agent names and phrases from the project's own details copy.
// Scroll-driven on desktop (a single CSS variable write per frame, transform-only).
// Touch, small screens and reduced motion get the fully exploded diagram, static.
import { useEffect, useRef, useState } from 'react';
import { useMotionCapability } from '../../hooks/useMotionCapability';

const LAYERS = [
	{ name: 'LocationParser' },
	{ name: 'IntentParser' },
	{ name: 'VenueScout', note: '20+ candidates from Google Places' },
	{ name: 'TavilyResearch', note: '18-way parallel web research' },
	{ name: 'RoutingAgent', note: 'routing and timing via Google Maps' },
	{ name: 'AdventureCreator', note: 'ranks and assembles' },
	{ name: 'ChromaDB · MongoDB Atlas', note: 'RAG personalization · checkpoints', base: true },
];

const SIN60 = 0.866;
const HEIGHT = 340;

// Geometry for a given slab side (px). Projected diamond (rotateX 60, rotateZ -45):
// width = side * 1.414, height = half of that.
const geometry = (slab) => {
	const halfW = slab * 0.707;
	const halfH = halfW / 2;
	return { slab, halfW, gapMin: 7, gapMax: slab / 5, baseY: HEIGHT - halfH - 14, cx: halfW + 8 };
};
const WIDE = geometry(150);
const NARROW = geometry(96);
const NARROW_QUERY = '(max-width: 639px)';

// Per layer, its depth in the stack (0 = base) in units of the current gap.
const depth = (i) => LAYERS.length - 1 - i;

const ExplodedPipeline = () => {
	const { rich } = useMotionCapability();
	const rootRef = useRef(null);
	const [narrow, setNarrow] = useState(() => window.matchMedia(NARROW_QUERY).matches);
	const { slab, halfW, gapMin, gapMax, baseY, cx } = narrow ? NARROW : WIDE;

	useEffect(() => {
		const mq = window.matchMedia(NARROW_QUERY);
		const onChange = () => setNarrow(mq.matches);
		mq.addEventListener('change', onChange);
		return () => mq.removeEventListener('change', onChange);
	}, []);

	useEffect(() => {
		const root = rootRef.current;
		if (!root) return undefined;
		if (!rich) { root.style.setProperty('--e', '1'); return undefined; }
		const scroller = root.closest('.overflow-y-auto');
		let raf = 0;
		const update = () => {
			raf = 0;
			const view = scroller ? scroller.getBoundingClientRect() : { bottom: window.innerHeight };
			const r = root.getBoundingClientRect();
			const p = Math.min(1, Math.max(0, (view.bottom - r.top - 60) / (r.height * 0.75)));
			const e = p * p * (3 - 2 * p);
			root.style.setProperty('--e', e.toFixed(3));
		};
		const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
		update();
		const target = scroller || window;
		target.addEventListener('scroll', onScroll, { passive: true });
		window.addEventListener('resize', onScroll);
		return () => {
			cancelAnimationFrame(raf);
			target.removeEventListener('scroll', onScroll);
			window.removeEventListener('resize', onScroll);
		};
	}, [rich]);

	const gap = `(${gapMin}px + ${gapMax - gapMin}px * var(--e))`;

	return (
		<div className="mt-8" data-effect="exploded-pipeline">
			<div className="text-xs font-medium text-teal-300 mb-2">6-agent LangGraph pipeline</div>
			<div
				ref={rootRef}
				className="relative w-full overflow-hidden rounded-xl border border-white/10 bg-slate-950/30 origin-top-left"
				style={{ height: HEIGHT, '--e': rich ? 0 : 1 }}
			>
				{/* Isometric stack (orthographic: no perspective, so labels can track it in 2D) */}
				<div
					className="absolute"
					style={{
						left: cx - slab / 2,
						top: baseY - slab / 2,
						width: slab,
						height: slab,
						transformStyle: 'preserve-3d',
						transform: 'rotateX(60deg) rotateZ(-45deg)',
					}}
				>
					{LAYERS.map((layer, i) => (
						<div
							key={layer.name}
							className={`absolute inset-0 rounded-xl border ${layer.base
								? 'border-white/25 bg-gradient-to-br from-slate-500/40 to-slate-700/40'
								: 'border-teal-300/45 bg-gradient-to-br from-teal-400/30 to-cyan-600/20'}`}
							style={{
								transform: `translateZ(calc(${gap} * ${depth(i)}))`,
								boxShadow: '0 0 18px rgba(45, 212, 191, 0.12)',
							}}
						/>
					))}
				</div>

				{/* Labels with leader lines, tracking each layer's projected height */}
				{LAYERS.map((layer, i) => (
					<div
						key={layer.name}
						className="absolute left-0 flex items-center whitespace-nowrap"
						style={{
							top: baseY,
							paddingLeft: cx + halfW + 6,
							transform: `translateY(calc(-50% - ${SIN60} * ${gap} * ${depth(i)}))`,
							opacity: `calc(var(--e) * 1.6 - 0.45)`,
						}}
					>
						<span className="w-3 sm:w-6 h-px bg-teal-300/50 mr-2" />
						<span className={`text-[11px] font-mono mr-2 ${layer.base ? 'text-white/40' : 'text-teal-300/70'}`}>
							{layer.base ? '··' : `0${i + 1}`}
						</span>
						<span className="text-sm font-semibold text-white">{layer.name}</span>
						{layer.note && <span className="hidden sm:inline ml-2 text-xs text-white/50">{layer.note}</span>}
					</div>
				))}
			</div>
		</div>
	);
};

export default ExplodedPipeline;
