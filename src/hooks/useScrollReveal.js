// src/hooks/useScrollReveal.js
// Content rises into view as it is reached. Each section's panel fades up when its top
// enters the viewport, and the blocks inside it follow one by one as they are reached.
// Long blocks (taller than ~60% of the screen) are split into their children so parts
// far down a long section don't play before anyone can see them.
//
// Two modes:
//  - Flowing page (default): every section is armed once on mount.
//  - Scenes (activeId given): only the scene being shown is armed, and it is re-armed
//    each time it is shown, so its contents cascade in again behind the scene change.
//    `panels: false` there, because the scene transition already moves the panel.
//
// Uses the Web Animations API on opacity and transform only, so it never touches
// layout and doesn't fight the elements' own CSS transitions. Skipped entirely under
// reduced motion. Sections in `skip` (the hero) are never hidden.
import { useLayoutEffect, useRef } from 'react';
import { getMotionCapability } from './useMotionCapability';

const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const SPLIT_HEIGHT = 0.6;
const MAX_DEPTH = 4;

// Elements that already transform themselves (or sit out of flow) are left alone.
const animatable = (el) => {
	if (!(el instanceof HTMLElement) || el.offsetHeight === 0) return false;
	const cs = getComputedStyle(el);
	return cs.position !== 'absolute' && cs.position !== 'fixed' && cs.transform === 'none' && cs.display !== 'contents';
};

const collect = (el, depth, out) => {
	const kids = [...el.children].filter(animatable);
	const tall = el.offsetHeight > window.innerHeight * SPLIT_HEIGHT;
	const isGrid = getComputedStyle(el).display === 'grid';
	if (depth < MAX_DEPTH && kids.length > 1 && (tall || isGrid)) {
		kids.forEach((k) => collect(k, depth + 1, out));
	} else {
		out.push(el);
	}
};

// The blocks of one section: [panel?, header, content blocks...]
const sectionTargets = (section, panels) => {
	const panel = section.firstElementChild?.firstElementChild;
	if (!panel || !animatable(panel)) return [];
	const out = panels ? [[panel, 'panel']] : [];
	[...panel.children].forEach((block) => {
		if (block.classList.contains('glass-header')) {
			out.push([block, 'item']);
			return;
		}
		[...block.children].filter(animatable).forEach((child) => {
			const items = [];
			collect(child, 0, items);
			items.forEach((it) => out.push([it, 'item']));
		});
	});
	return out;
};

export const useScrollReveal = (rootRef, { skip = [], panels = true, activeId = null } = {}) => {
	const api = useRef(null);
	const skipKey = skip.join(',');

	useLayoutEffect(() => {
		const root = rootRef.current;
		const { reduced, rich } = getMotionCapability();
		if (!root || reduced || !('IntersectionObserver' in window) || !Element.prototype.animate) return undefined;

		const lift = rich ? 1 : 0.6;
		const kinds = new Map(); // element -> 'panel' | 'item'
		const skipIds = skipKey ? skipKey.split(',') : [];

		const io = new IntersectionObserver((entries) => {
			const shown = entries
				.filter((e) => e.isIntersecting)
				.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
			shown.forEach((entry, i) => {
				const el = entry.target;
				io.unobserve(el);
				const panel = kinds.get(el) === 'panel';
				el.removeAttribute('data-reveal');
				el.animate(
					[
						{ opacity: 0, transform: `translate3d(0, ${(panel ? 48 : 28) * lift}px, 0) scale(${panel ? 0.975 : 0.99})` },
						{ opacity: 1, transform: 'none' },
					],
					{ duration: panel ? 900 : 700, delay: Math.min(i * 80, 480) + (panel ? 0 : 160), easing: EASE, fill: 'backwards' },
				);
			});
		}, { rootMargin: '0px 0px -8% 0px' });

		const arm = (section) => {
			if (!section || skipIds.includes(section.id)) return;
			sectionTargets(section, panels).forEach(([el, kind]) => {
				el.getAnimations().forEach((a) => a.cancel());
				kinds.set(el, kind);
				el.dataset.reveal = 'pending';
				io.unobserve(el);
				io.observe(el);
			});
		};
		api.current = { arm };

		let raf = 0;
		if (activeId === null) {
			raf = requestAnimationFrame(() => root.querySelectorAll(':scope > section').forEach(arm));
		}

		return () => {
			cancelAnimationFrame(raf);
			io.disconnect();
			api.current = null;
			kinds.forEach((_, el) => el.removeAttribute('data-reveal'));
		};
		// activeId is handled by the effect below; arming on it here would rebuild the observer
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [rootRef, panels, skipKey]);

	// Scenes: arm the scene that is about to be shown, in the same commit that shows it,
	// so its contents never flash before hiding.
	useLayoutEffect(() => {
		if (activeId !== null && api.current) api.current.arm(document.getElementById(activeId));
	}, [activeId]);
};
