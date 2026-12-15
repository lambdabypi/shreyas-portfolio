// src/components/layout/InteractiveBackground.js
// Page backdrop: a slow aurora wash (CSS) under a canvas starfield.
//  - Three star layers drift past at different speeds as the page scrolls (depth parallax).
//  - On mouse devices a faint dot grid lights up under the cursor.
// The canvas only redraws when something changed (scroll, cursor, a shooting star) plus a
// slow twinkle tick: the frosted panels re-blur whatever moves behind them, so idle
// frames are kept free.
// Reduced motion: one static frame, redrawn only on resize.
import { useEffect, useRef } from 'react';
import { usePortfolio } from '../../context/PortfolioContext';
import { useMotionCapability } from '../../hooks/useMotionCapability';
import { getPageScroll } from './pageScroll';

const LAYERS = [
	{ depth: 0.08, size: [0.5, 0.9], alpha: [0.25, 0.55] },
	{ depth: 0.18, size: [0.8, 1.3], alpha: [0.35, 0.7] },
	{ depth: 0.32, size: [1.1, 1.8], alpha: [0.5, 0.9] },
];
const STAR_TINTS = ['220,230,255', '220,230,255', '220,230,255', '255,226,190', '200,190,255'];
const GRID = 30;
const SPOT_R = 210;
const TWINKLE_MS = 90; // ~11 redraws a second when nothing else moves

const rand = (a, b) => a + Math.random() * (b - a);

const InteractiveBackground = () => {
	const { mousePosition } = usePortfolio();
	const { reduced, rich } = useMotionCapability();
	const canvasRef = useRef(null);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return undefined;
		const ctx = canvas.getContext('2d');
		const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
		let w = 0;
		let h = 0;
		let stars = [];
		let raf = 0;
		let shooting = null;
		let nextShot = performance.now() + rand(6000, 12000);
		const spot = { x: -999, y: -999, a: 0 };
		let lastScroll = -1;
		let lastDraw = 0;


		const buildStars = () => {
			const count = Math.round(Math.min(420, Math.max(110, (w * h) / 5200)));
			stars = Array.from({ length: count }, () => {
				const layer = LAYERS[Math.floor(Math.random() * LAYERS.length)];
				return {
					x: Math.random() * w,
					y: Math.random() * h,
					r: rand(layer.size[0], layer.size[1]),
					a: rand(layer.alpha[0], layer.alpha[1]),
					depth: layer.depth,
					tint: STAR_TINTS[Math.floor(Math.random() * STAR_TINTS.length)],
					tw: rand(0.6, 1.8),
					ph: Math.random() * Math.PI * 2,
				};
			});
		};

		const resize = () => {
			w = window.innerWidth;
			h = window.innerHeight;
			canvas.width = Math.round(w * dpr);
			canvas.height = Math.round(h * dpr);
			canvas.style.width = `${w}px`;
			canvas.style.height = `${h}px`;
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			buildStars();
		};

		const draw = (now) => {
			const t = now / 1000;
			const scroll = reduced ? 0 : getPageScroll();
			ctx.clearRect(0, 0, w, h);

			// Cursor-lit dot grid (scrolls with the page so it feels attached to it)
			if (rich) {
				const m = mousePosition.current;
				const target = m && m.x > 0 ? m : null;
				if (target) {
					spot.x += (target.x - spot.x) * 0.18;
					spot.y += (target.y - spot.y) * 0.18;
					spot.a += (1 - spot.a) * 0.08;
				}
				if (spot.a > 0.01) {
					const offY = -(scroll % GRID);
					const x0 = Math.floor((spot.x - SPOT_R) / GRID) * GRID;
					const y0 = Math.floor((spot.y - SPOT_R - offY) / GRID) * GRID + offY;
					for (let gx = x0; gx <= spot.x + SPOT_R; gx += GRID) {
						for (let gy = y0; gy <= spot.y + SPOT_R; gy += GRID) {
							const d = Math.hypot(gx - spot.x, gy - spot.y);
							if (d > SPOT_R) continue;
							const k = 1 - d / SPOT_R;
							ctx.fillStyle = `rgba(150,170,255,${0.32 * k * k * spot.a})`;
							ctx.fillRect(gx - 0.75, gy - 0.75, 1.5, 1.5);
						}
					}
				}
			}

			// Parallax starfield
			for (let i = 0; i < stars.length; i += 1) {
				const s = stars[i];
				let y = (s.y - scroll * s.depth) % h;
				if (y < 0) y += h;
				const twinkle = reduced ? 1 : 0.72 + 0.28 * Math.sin(t * s.tw + s.ph);
				ctx.fillStyle = `rgba(${s.tint},${s.a * twinkle})`;
				ctx.beginPath();
				ctx.arc(s.x, y, s.r, 0, Math.PI * 2);
				ctx.fill();
			}

			// An occasional shooting star
			if (rich) {
				if (!shooting && now > nextShot) {
					const fromLeft = Math.random() < 0.5;
					shooting = {
						t0: now,
						dur: rand(700, 1100),
						x: fromLeft ? rand(0, w * 0.4) : rand(w * 0.6, w),
						y: rand(0, h * 0.35),
						dx: (fromLeft ? 1 : -1) * rand(320, 520),
						dy: rand(140, 260),
					};
				}
				if (shooting) {
					const p = (now - shooting.t0) / shooting.dur;
					if (p >= 1) {
						shooting = null;
						nextShot = now + rand(9000, 18000);
					} else {
						const hx = shooting.x + shooting.dx * p;
						const hy = shooting.y + shooting.dy * p;
						const tx = hx - shooting.dx * 0.22;
						const ty = hy - shooting.dy * 0.22;
						const fade = Math.sin(p * Math.PI);
						const g = ctx.createLinearGradient(tx, ty, hx, hy);
						g.addColorStop(0, 'rgba(180,200,255,0)');
						g.addColorStop(1, `rgba(235,240,255,${0.85 * fade})`);
						ctx.strokeStyle = g;
						ctx.lineWidth = 1.4;
						ctx.beginPath();
						ctx.moveTo(tx, ty);
						ctx.lineTo(hx, hy);
						ctx.stroke();
					}
				}
			}
		};

		const spotSettled = () => {
			const m = mousePosition.current;
			if (!rich || !m || m.x <= 0) return true;
			return Math.abs(m.x - spot.x) < 0.5 && Math.abs(m.y - spot.y) < 0.5 && spot.a > 0.99;
		};

		const loop = (now) => {
			if (document.documentElement.dataset.world) { raf = requestAnimationFrame(loop); return; } // hidden under the 3D world
			const scrollNow = getPageScroll();
			const scrolled = scrollNow !== lastScroll;
			if (scrolled || shooting || !spotSettled() || now - lastDraw > TWINKLE_MS || (rich && now > nextShot)) {
				lastScroll = scrollNow;
				lastDraw = now;
				draw(now);
			}
			raf = requestAnimationFrame(loop);
		};
		const redraw = () => draw(performance.now());

		resize();
		if (reduced) redraw();
		else raf = requestAnimationFrame(loop);

		const onResize = () => { resize(); redraw(); };
		window.addEventListener('resize', onResize);
		return () => {
			cancelAnimationFrame(raf);
			window.removeEventListener('resize', onResize);
		};
	}, [mousePosition, reduced, rich]);

	return (
		<>
			<div className="sky-base" aria-hidden="true">
				<div className="sky-aurora sky-aurora-a" />
				<div className="sky-aurora sky-aurora-b" />
				<div className="sky-aurora sky-aurora-c" />
			</div>
			<canvas ref={canvasRef} className="fixed inset-0 z-0 pointer-events-none" aria-hidden="true" />
		</>
	);
};

export default InteractiveBackground;
