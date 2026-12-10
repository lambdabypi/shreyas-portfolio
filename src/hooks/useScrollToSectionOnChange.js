// src/hooks/useScrollToSectionOnChange.js
// When a section swaps its own content in place (grid <-> detail view), bring the top of
// that section into view so the reader doesn't land mid-way through the new content.
import { useEffect, useRef } from 'react';
import { getMotionCapability } from './useMotionCapability';

export const useScrollToSectionOnChange = (sectionId, value) => {
	// Compare with the previous value rather than skipping the "first" run: effects can
	// run more than once on mount (StrictMode), and only a real change should scroll.
	const prev = useRef(value);
	useEffect(() => {
		if (prev.current === value) return;
		prev.current = value;
		const el = document.getElementById(sectionId);
		if (!el) return;
		const behavior = getMotionCapability().reduced ? 'auto' : 'smooth';
		// Scene mode: the section scrolls itself
		if (el.classList.contains('stage-scene')) {
			el.scrollTo({ top: 0, behavior });
			return;
		}
		const top = el.getBoundingClientRect().top;
		if (top >= 0 && top < 120) return; // already at the top of the section
		el.scrollIntoView({ block: 'start', behavior });
	}, [sectionId, value]);
};
