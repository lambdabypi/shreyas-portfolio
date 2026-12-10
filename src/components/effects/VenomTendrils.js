// src/components/effects/VenomTendrils.js
// Effect 6: venom button. Thin tendrils grow out of the side of a pill-shaped button
// that faces the cursor once it comes within PROXIMITY px, and retract when it leaves.
// Drop inside any `relative` rounded-full element. Paths are updated straight on the
// DOM from one rAF loop that only runs while tendrils are out. Desktop only, never
// rendered for touch or reduced motion.
import { useEffect, useRef } from 'react';
import { useMotionCapability } from '../../hooks/useMotionCapability';

const PROXIMITY = 90;
const MAX_LEN = 30;
const REACH = [1, 0.8, 0.65, 0.95, 0.75, 0.9, 0.7, 1, 0.85, 0.6];

// A tapered ribbon along a quadratic curve: wide where it leaves the button, pointed at
// the tip, bending from the surface normal toward the cursor with a slow wriggle.
const ribbon = (ax, ay, nx, ny, cdx, cdy, l, t) => {
	const ux = nx * 0.4 + cdx * 0.6;
	const uy = ny * 0.4 + cdy * 0.6;
	const tx = ax + ux * l, ty = ay + uy * l;
	const wob = Math.sin(t * 3.2) * l * 0.25;
	const cx = ax + ux * l * 0.5 - uy * wob, cy = ay + uy * l * 0.5 + ux * wob;
	const left = [], right = [];
	const STEPS = 7;
	for (let s = 0; s <= STEPS; s++) {
		const q = s / STEPS, iq = 1 - q;
		const px = iq * iq * ax + 2 * iq * q * cx + q * q * tx;
		const py = iq * iq * ay + 2 * iq * q * cy + q * q * ty;
		let gx = 2 * iq * (cx - ax) + 2 * q * (tx - cx);
		let gy = 2 * iq * (cy - ay) + 2 * q * (ty - cy);
		const gl = Math.hypot(gx, gy) || 1;
		gx /= gl; gy /= gl;
		const w = 1.9 * (1 - q) * (1 - q) + 0.15;
		left.push(`${(px - gy * w).toFixed(1)} ${(py + gx * w).toFixed(1)}`);
		right.unshift(`${(px + gy * w).toFixed(1)} ${(py - gx * w).toFixed(1)}`);
	}
	return `M${left.join('L')}L${right.join('L')}Z`;
};

// Anchor points around a stadium shape, as [u, v, nx, ny] in units of width/height.
const anchorsFor = (w, h) => {
	const r = h / 2;
	const pts = [];
	[0.3, 0.5, 0.7].forEach((t) => {
		pts.push([w * t, 0, 0, -1]);
		pts.push([w * t, h, 0, 1]);
	});
	[150, 210].forEach((deg) => {
		const a = (deg * Math.PI) / 180;
		pts.push([r + Math.cos(a) * r, r - Math.sin(a) * r, Math.cos(a), -Math.sin(a)]);
	});
	[30, -30].forEach((deg) => {
		const a = (deg * Math.PI) / 180;
		pts.push([w - r + Math.cos(a) * r, r - Math.sin(a) * r, Math.cos(a), -Math.sin(a)]);
	});
	return pts;
};

const Tendrils = () => {
	const svgRef = useRef(null);

	useEffect(() => {
		const svg = svgRef.current;
		const host = svg && svg.parentElement;
		if (!host) return undefined;
		const paths = Array.from(svg.querySelectorAll('path'));
		let anchors = [];
		let size = [0, 0];
		const len = paths.map(() => 0);
		const cursor = { x: -1e4, y: -1e4, near: false };
		let raf = 0;
		let last = 0;

		const measure = () => {
			size = [host.offsetWidth, host.offsetHeight];
			anchors = anchorsFor(size[0], size[1]);
		};
		measure();

		const frame = (now) => {
			raf = 0;
			const dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016;
			last = now;
			const k = 1 - Math.exp(-dt * 9);
			const t = now / 1000;
			let alive = false;

			anchors.forEach(([ax, ay, nx, ny], i) => {
				const dx = cursor.x - ax;
				const dy = cursor.y - ay;
				const dist = Math.hypot(dx, dy) || 1;
				const facing = Math.max(0, (dx * nx + dy * ny) / dist - 0.1) / 0.9;
				const want = cursor.near ? Math.min(dist * 0.65, MAX_LEN * REACH[i]) * Math.pow(facing, 1.3) : 0;
				len[i] += (want - len[i]) * k;
				if (len[i] < 0.3 && want === 0) { len[i] = 0; paths[i].setAttribute('d', ''); return; }
				alive = true;
				paths[i].setAttribute('d', ribbon(ax, ay, nx, ny, dx / dist, dy / dist, len[i], t + i * 1.7));
			});

			if (alive || cursor.near) raf = requestAnimationFrame(frame);
			else last = 0;
		};

		const onMove = (e) => {
			const r = host.getBoundingClientRect();
			const outside = Math.hypot(
				Math.max(r.left - e.clientX, 0, e.clientX - r.right),
				Math.max(r.top - e.clientY, 0, e.clientY - r.bottom)
			);
			cursor.x = e.clientX - r.left;
			cursor.y = e.clientY - r.top;
			cursor.near = outside > 0 && outside < PROXIMITY;
			if (!raf && (cursor.near || len.some((l) => l > 0))) raf = requestAnimationFrame(frame);
		};

		const ro = new ResizeObserver(measure);
		ro.observe(host);
		window.addEventListener('mousemove', onMove, { passive: true });
		return () => {
			cancelAnimationFrame(raf);
			ro.disconnect();
			window.removeEventListener('mousemove', onMove);
		};
	}, []);

	return (
		<svg
			ref={svgRef}
			aria-hidden="true"
			data-effect="venom"
			className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
		>
			{Array.from({ length: 10 }, (_, i) => (
				<path key={i} fill="#a5b4fc" fillOpacity="0.85" />
			))}
		</svg>
	);
};

const VenomTendrils = () => {
	const { rich } = useMotionCapability();
	return rich ? <Tendrils /> : null;
};

export default VenomTendrils;
