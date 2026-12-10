// src/hooks/useMotionCapability.js
// Single gate for every decorative effect on the site.
//   reduced: the visitor asked for reduced motion -> render everything static.
//   rich:    desktop-class device (fine pointer + hover + >=768px) with motion allowed.
//            Heavy effects (WebGL, canvas, SVG filters) only mount when rich is true;
//            touch and small screens get the static fallback.
import { useEffect, useState } from 'react';

const QUERIES = [
	'(prefers-reduced-motion: reduce)',
	'(hover: hover) and (pointer: fine)',
	'(min-width: 768px)',
];

// How long the liquid transition takes to cover the page; section jumps happen then.
export const LIQUID_EXIT_MS = 480;

export const getMotionCapability = () => {
	if (typeof window === 'undefined' || !window.matchMedia) {
		return { reduced: true, rich: false };
	}
	const [reduced, finePointer, wide] = QUERIES.map((q) => window.matchMedia(q).matches);
	return { reduced, rich: !reduced && finePointer && wide };
};

export const useMotionCapability = () => {
	const [state, setState] = useState(getMotionCapability);

	useEffect(() => {
		const lists = QUERIES.map((q) => window.matchMedia(q));
		const update = () => {
			const next = getMotionCapability();
			setState((prev) => (prev.reduced === next.reduced && prev.rich === next.rich ? prev : next));
		};
		lists.forEach((l) => l.addEventListener('change', update));
		return () => lists.forEach((l) => l.removeEventListener('change', update));
	}, []);

	return state;
};

// Runs `cb` once the browser is idle after first paint, so effects never compete with it.
export const whenIdle = (cb) => {
	if ('requestIdleCallback' in window) {
		const id = window.requestIdleCallback(cb, { timeout: 1500 });
		return () => window.cancelIdleCallback(id);
	}
	const id = setTimeout(cb, 300);
	return () => clearTimeout(id);
};
