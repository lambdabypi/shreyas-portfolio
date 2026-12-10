// src/components/GlitchText.js
import { useState, useEffect, useRef } from 'react';
import { useMotionCapability } from '../../hooks/useMotionCapability';

// Enhanced GlitchText component that does character replacement
const GlitchText = ({ text, intensity = 'medium', className = '' }) => {
	const { reduced } = useMotionCapability();
	const [displayText, setDisplayText] = useState(text);
	const [isGlitching, setIsGlitching] = useState(false);
	const [glitchIntensity, setGlitchIntensity] = useState(0.7);

	// Characters to use in the glitch effect
	const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_+{}:"<>?|';

	// Glitch once shortly after load, then only on hover, so the name reads cleanly.
	const runGlitchRef = useRef(null);
	useEffect(() => {
		let glitchFrameInterval;
		let initialDelay;
		let running = false;

		setDisplayText(text);
		setIsGlitching(false);
		if (reduced) { runGlitchRef.current = null; return undefined; } // reduced motion: static name

		const runGlitch = () => {
			if (running) return;
			running = true;
			setIsGlitching(true);
			setGlitchIntensity(Math.random() * 0.5 + 0.5);
			let glitchCount = 0;
			const maxGlitches = 6; // ~0.5s
			glitchFrameInterval = setInterval(() => {
				if (glitchCount > maxGlitches) {
					clearInterval(glitchFrameInterval);
					setDisplayText(text);
					setIsGlitching(false);
					running = false;
					return;
				}
				const textArray = text.split('');
				const numGlitches = intensity === 'high'
					? Math.floor(Math.random() * 4) + 3
					: intensity === 'medium'
						? Math.floor(Math.random() * 3) + 1
						: Math.floor(Math.random() * 2) + 1;
				for (let i = 0; i < numGlitches; i++) {
					const position = Math.floor(Math.random() * textArray.length);
					textArray[position] = characters.charAt(Math.floor(Math.random() * characters.length));
				}
				setDisplayText(textArray.join(''));
				glitchCount++;
			}, 80);
		};
		runGlitchRef.current = runGlitch;
		initialDelay = setTimeout(runGlitch, 1200);

		return () => {
			clearTimeout(initialDelay);
			clearInterval(glitchFrameInterval);
			runGlitchRef.current = null;
		};
	}, [text, intensity, characters, reduced]);

	// Determine visual glitch style based on whether we're glitching
	const glitchStyle = isGlitching ? {
		position: 'relative',
		display: 'inline-block',
		textShadow: `${Math.random() * 8 - 4}px ${Math.random() * 5 - 2.5}px 0 rgba(255,0,0,${glitchIntensity}),
                 ${Math.random() * -8 + 4}px ${Math.random() * -5 + 2.5}px 0 rgba(0,255,255,${glitchIntensity})`,
		transform: `translate(${Math.random() * 4 - 2}px, ${Math.random() * 4 - 2}px)`,
		filter: `hue-rotate(${Math.random() * 30}deg)`,
	} : {};

	return (
		<span className={`relative inline-block ${className}`} onMouseEnter={() => runGlitchRef.current && runGlitchRef.current()}>
			{/* Main text with glitch effects */}
			<span style={glitchStyle}>
				{displayText}
			</span>

			{/* Additional visual glitch layers - only shown during glitch effect */}
			{isGlitching && (
				<>
					<span
						style={{
							position: 'absolute',
							top: `${Math.random() * 6 - 3}px`,
							left: 0,
							color: 'rgba(255, 0, 0, 0.7)',
							clipPath: `polygon(0 ${Math.random() * 50}%, 100% ${Math.random() * 50}%, 100% ${50 + Math.random() * 50}%, 0 ${50 + Math.random() * 50}%)`,
							textShadow: '2px 0 #f0f',
							mixBlendMode: 'screen',
							zIndex: -1,
						}}
					>
						{displayText}
					</span>
					<span
						style={{
							position: 'absolute',
							top: `${Math.random() * -6 + 3}px`,
							left: 0,
							color: 'rgba(0, 255, 255, 0.7)',
							clipPath: `polygon(0 ${Math.random() * 50}%, 100% ${Math.random() * 50}%, 100% ${50 + Math.random() * 50}%, 0 ${50 + Math.random() * 50}%)`,
							textShadow: '-2px 0 #0ff',
							mixBlendMode: 'screen',
							zIndex: -1,
						}}
					>
						{displayText}
					</span>
				</>
			)}
		</span>
	);
};

// Job title rotation: a quick crossfade every few seconds (instant swap for reduced
// motion). Kept calm on purpose; the title is one of the first things a recruiter reads.
const JOB_TITLES = ['AI/ML Engineer', 'Agentic Systems Builder', 'Founding Engineer', 'Tech Lead'];
const FADE_MS = 200;

const GlitchJobTitle = () => {
	const { reduced } = useMotionCapability();
	const [index, setIndex] = useState(0);
	const [visible, setVisible] = useState(true);

	useEffect(() => {
		let fadeTimer;
		const id = setInterval(() => {
			if (reduced) { setIndex((i) => (i + 1) % JOB_TITLES.length); return; }
			setVisible(false);
			fadeTimer = setTimeout(() => {
				setIndex((i) => (i + 1) % JOB_TITLES.length);
				setVisible(true);
			}, FADE_MS);
		}, 4000);
		return () => { clearInterval(id); clearTimeout(fadeTimer); };
	}, [reduced]);

	return (
		<div className="text-base sm:text-xl text-blue-300 mb-4 sm:mb-8 font-medium" style={{ minHeight: '1.75rem' }}>
			<span
				className="inline-block transition-opacity ease-out"
				style={{ opacity: visible ? 1 : 0, transitionDuration: `${FADE_MS}ms` }}
			>
				{JOB_TITLES[index]}
			</span>
		</div>
	);
};

// Combined component for portfolio use
const GlitchEffects = () => {
	return (
		<div>
			{/* Name with random glitch effect */}
			<h1 className="text-3xl sm:text-5xl font-bold mb-2 sm:mb-4">
				<GlitchText
					text="Shreyas Sreenivas"
					intensity="medium"
					className="bg-gradient-to-r from-blue-400 via-purple-500 to-pink-400 bg-clip-text text-transparent"
				/>
			</h1>

			{/* Job title with cycling glitch effect */}
			<GlitchJobTitle />
		</div>
	);
};

export default GlitchEffects;