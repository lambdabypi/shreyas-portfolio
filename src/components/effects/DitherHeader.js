// src/components/effects/DitherHeader.js
// Effect 5: dither explosion on section headers.
// The title is resampled into a halftone dot grid on a canvas. The first time the
// header scrolls into view the dots fly in from light streaks and resolve into the
// crisp title. While the page scrolls past it, the dots burst into horizontal streaks
// in proportion to scroll speed, then settle back to text once scrolling stops, so the
// header is always legible at rest. The real <h2> stays in the DOM for accessibility and is what shows
// at rest. Desktop only; the loop runs only while something is moving.
import { useLayoutEffect, useRef } from 'react';

const STEP = 3;          // dot grid pitch in CSS px
const STREAK = 140;      // max streak travel in CSS px
const COLORS = [[96, 165, 250], [99, 102, 241], [147, 51, 234]]; // blue-400, indigo-500, purple-600

const lerpColor = (t) => {
	const seg = t < 0.5 ? 0 : 1;
	const k = t < 0.5 ? t * 2 : (t - 0.5) * 2;
	const a = COLORS[seg], b = COLORS[seg + 1];
	return `rgb(${Math.round(a[0] + (b[0] - a[0]) * k)},${Math.round(a[1] + (b[1] - a[1]) * k)},${Math.round(a[2] + (b[2] - a[2]) * k)})`;
};

const DitherHeader = ({ headingRef }) => {
	const canvasRef = useRef(null);

	useLayoutEffect(() => {
		const canvas = canvasRef.current;
		const h2 = headingRef.current;
		if (!canvas || !h2) return undefined;
		const box = canvas.parentElement;
		const ctx = canvas.getContext('2d');
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		let dots = [];
		let raf = 0;
		let last = 0;
		let burst = 1;          // 1 = fully exploded, 0 = resting text
		let target = 0;
		let lastScroll = null;
		let lastScrollT = 0;
		let idleTimer = 0;

		// Real heading hidden only while the dots are visible.
		h2.style.animation = 'none';
		const setTextOpacity = (b) => {
			const t = Math.min(1, Math.max(0, (b - 0.03) / 0.12));
			h2.style.opacity = String(1 - t);
			canvas.style.opacity = b > 0.03 ? '1' : String(b / 0.03);
		};
		setTextOpacity(burst);

		const sample = () => {
			const bw = box.clientWidth, bh = box.clientHeight;
			// Hidden (a scene that isn't showing): keep the last sampling until it has a size again.
			if (!bw || !bh) return false;
			canvas.width = Math.round(bw * dpr);
			canvas.height = Math.round(bh * dpr);
			canvas.style.width = `${bw}px`;
			canvas.style.height = `${bh}px`;

			const text = h2.textContent;
			const range = document.createRange();
			range.selectNodeContents(h2);
			const tr = range.getBoundingClientRect();
			const br = box.getBoundingClientRect();
			const cs = getComputedStyle(h2);

			const off = document.createElement('canvas');
			off.width = bw;
			off.height = bh;
			const o = off.getContext('2d', { willReadFrequently: true });
			o.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
			if ('letterSpacing' in o) o.letterSpacing = cs.letterSpacing;
			o.textBaseline = 'middle';
			o.textAlign = 'center';
			o.fillStyle = '#fff';
			o.fillText(text, tr.left - br.left + tr.width / 2, tr.top - br.top + tr.height / 2 + 1);
			const data = o.getImageData(0, 0, bw, bh).data;

			const cx = tr.left - br.left + tr.width / 2;
			dots = [];
			for (let y = 0; y < bh; y += STEP) {
				for (let x = 0; x < bw; x += STEP) {
					const a = data[(y * bw + x) * 4 + 3] / 255;
					if (a < 0.35) continue;
					const u = (x - (tr.left - br.left)) / tr.width;
					dots.push({
						x, y,
						r: 0.55 + a * 0.75,
						dir: x < cx ? -1 : 1,
						reach: 0.35 + Math.random() * 0.65,
						color: lerpColor(Math.min(1, Math.max(0, u))),
					});
				}
			}
		};

		const draw = () => {
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			ctx.clearRect(0, 0, canvas.width, canvas.height);
			if (burst < 0.002) return;
			const e = burst * burst * (3 - 2 * burst);
			ctx.globalCompositeOperation = 'lighter';
			ctx.lineCap = 'round';
			for (const d of dots) {
				const travel = d.dir * e * d.reach * STREAK;
				const x = d.x + travel;
				ctx.globalAlpha = 1 - e * 0.55;
				if (e > 0.04) {
					ctx.strokeStyle = d.color;
					ctx.lineWidth = d.r * 1.4;
					ctx.beginPath();
					ctx.moveTo(x - travel * 0.45, d.y);
					ctx.lineTo(x, d.y);
					ctx.stroke();
				} else {
					ctx.fillStyle = d.color;
					ctx.beginPath();
					ctx.arc(x, d.y, d.r, 0, Math.PI * 2);
					ctx.fill();
				}
			}
			ctx.globalAlpha = 1;
			ctx.globalCompositeOperation = 'source-over';
		};

		const frame = (now) => {
			raf = 0;
			const dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016;
			last = now;
			// Fast attack when bursting, gentle release back to text.
			const rate = target > burst ? 14 : 4.5;
			burst += (target - burst) * (1 - Math.exp(-dt * rate));
			if (Math.abs(target - burst) < 0.002 || (target === 0 && burst < 0.02)) burst = target;
			setTextOpacity(burst);
			draw();
			if (burst !== target || target > 0) raf = requestAnimationFrame(frame);
			else last = 0;
		};
		const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };

		// Scroll coupling: the page's scroll, or the scene's in scene mode (captured at the
		// document so any scroller counts), only while this header is on screen.
		let lastSource = null;
		const onScroll = (e) => {
			const r = box.getBoundingClientRect();
			if (r.bottom < 0 || r.top > window.innerHeight) { lastScroll = null; return; }
			const source = e.target === document ? window : e.target;
			if (source !== window && !source.contains(box)) return;
			if (source !== lastSource) { lastSource = source; lastScroll = null; }
			const now = performance.now();
			const top = source === window ? window.scrollY : source.scrollTop;
			if (lastScroll !== null) {
				const v = Math.abs(top - lastScroll) / Math.max(1, now - lastScrollT); // px per ms
				target = Math.min(0.85, Math.max(target, v / 2.2));
			}
			lastScroll = top;
			lastScrollT = now;
			clearTimeout(idleTimer);
			idleTimer = setTimeout(() => { target = 0; kick(); }, 90);
			kick();
		};

		let ro;
		let io;
		let disposed = false;
		const start = () => {
			if (disposed) return;
			try {
				sample();
			} catch (err) {
				burst = target = 0;
				setTextOpacity(0); // never leave the real heading hidden
				return;
			}
			// Entry: resolve from streaks the first time the header comes into view.
			io = new IntersectionObserver(([entry]) => {
				if (!entry.isIntersecting) return;
				io.disconnect();
				kick();
			}, { threshold: 0.6 });
			io.observe(box);
			document.addEventListener('scroll', onScroll, { passive: true, capture: true });
			ro = new ResizeObserver(() => { if (sample() !== false) draw(); });
			ro.observe(box);
		};
		// Wait for the web font metrics so the dots line up with the real text.
		if (document.fonts && document.fonts.ready) document.fonts.ready.then(start);
		else start();

		return () => {
			disposed = true;
			cancelAnimationFrame(raf);
			clearTimeout(idleTimer);
			if (ro) ro.disconnect();
			if (io) io.disconnect();
			document.removeEventListener('scroll', onScroll, { capture: true });
			h2.style.animation = '';
			h2.style.opacity = '';
		};
	}, [headingRef]);

	return (
		<canvas
			ref={canvasRef}
			aria-hidden="true"
			data-effect="dither-header"
			className="absolute inset-0 pointer-events-none"
		/>
	);
};

export default DitherHeader;
