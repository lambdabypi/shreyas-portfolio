// src/components/effects/AsciiFido.js
// Effect 7: ASCII animation easter egg, centred in the footer strip.
// Fido (the chat dog) redrawn in text: trots across, sits and wags, naps, repeats.
// Frames are written straight to textContent at 8fps; no React re-renders.
// Desktop only: hidden on touch/small screens and for reduced motion.
import { useEffect, useRef } from 'react';
import { useMotionCapability } from '../../hooks/useMotionCapability';

const WIDTH = 26;
const FPS = 8;
const TRACK = 15;

const BODY = "(___()'`;";
const LEGS_A = '/,    /` ';
const LEGS_B = "//--'//  ";
const SIT = "  ||   ||";
const pad = (s, col) => (' '.repeat(col) + s).padEnd(WIDTH).slice(0, WIDTH);

// Builds the whole loop once: [sky, body, legs] per frame.
const buildFrames = () => {
	const frames = [];
	for (let i = 0; i < TRACK * 2; i++) {
		const col = Math.floor(i / 2);
		frames.push([pad('', 0), pad(BODY, col), pad(i % 2 ? LEGS_A : LEGS_B, col)]);
	}
	for (let i = 0; i < 16; i++) {
		frames.push([pad('', 0), pad((i % 2 ? '~' : '-') + BODY, TRACK - 2), pad(SIT, TRACK - 2)]);
	}
	const zs = ['z', 'zZ', 'zZz', ' Zz', '  z', ''];
	for (let i = 0; i < 24; i++) {
		frames.push([pad(zs[Math.floor(i / 4) % zs.length], TRACK + 8), pad("(___()-`;", TRACK - 1), pad('  ~~~~~~ ', TRACK - 1)]);
	}
	for (let i = 0; i < 6; i++) frames.push([pad('', 0), pad('', 0), pad('', 0)]);
	return frames.map((f) => f.join('\n'));
};

const Fido = () => {
	const preRef = useRef(null);

	useEffect(() => {
		const frames = buildFrames();
		let i = 0;
		const id = setInterval(() => {
			if (document.hidden || !preRef.current) return;
			preRef.current.textContent = frames[i];
			i = (i + 1) % frames.length;
		}, 1000 / FPS);
		return () => clearInterval(id);
	}, []);

	return (
		<pre
			ref={preRef}
			aria-hidden="true"
			data-effect="ascii-fido"
			className="fixed bottom-1 left-1/2 -translate-x-1/2 z-20 m-0 font-mono text-[10px] leading-[1.15] text-blue-200/40 hover:text-blue-100/90 transition-colors duration-300 select-none"
			style={{ width: `${WIDTH}ch`, height: '3.45em' }}
		/>
	);
};

const AsciiFido = () => {
	const { rich } = useMotionCapability();
	return rich ? <Fido /> : null;
};

export default AsciiFido;
