// src/components/effects/HeroPortrait.js
// The hero photo. The plain <img> is always first paint, what shows at rest, and the
// static fallback (touch, small screens, reduced motion, no WebGL). On capable devices
// the particle overlay is lazy-loaded after idle; it fades the photo out only while the
// portrait is exploded.
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useMotionCapability, whenIdle } from '../../hooks/useMotionCapability';
import { usePortfolio } from '../../context/PortfolioContext';

const ParticlePortrait = lazy(() => import(/* webpackChunkName: "particle-portrait" */ './ParticlePortrait'));

const PHOTO = '/images/Intro/ShreyasSreenivasPhoto.jpeg';

// Once the overlay is live the wrapper drops its gradient fill and a separate masked
// layer draws just the 3px ring, so the fill can't show as a solid disc while the photo
// is faded out. (The mask sits on a sibling layer: masking the wrapper would also clip
// the particle canvas inside it.)
const NO_FILL = { backgroundImage: 'none' };
const RING_MASK = 'radial-gradient(circle closest-side, transparent calc(100% - 3px), #000 calc(100% - 2.5px))';

const HeroPortrait = () => {
	const { rich } = useMotionCapability();
	const { isAnimating } = usePortfolio();
	const imgRef = useRef(null);
	const ringRef = useRef(null);
	const [armed, setArmed] = useState(false);
	const [live, setLive] = useState(false);

	useEffect(() => {
		if (!rich) { setArmed(false); setLive(false); return undefined; }
		return whenIdle(() => setArmed(true));
	}, [rich]);

	const onReady = useCallback((ok) => setLive(ok), []);

	return (
		<div
			ref={ringRef}
			className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 p-[3px] shadow-lg glow-effect"
			style={live ? NO_FILL : undefined}
		>
			<img
				ref={imgRef}
				src={PHOTO}
				alt="Shreyas Sreenivas"
				className="w-full h-full rounded-full object-cover object-top"
				onError={(e) => {
					e.target.style.display = 'none';
					e.target.parentElement.innerHTML =
						'<div class="w-full h-full rounded-full flex items-center justify-center"><span class="text-5xl text-white font-bold">S</span></div>';
				}}
			/>
			{live && (
				<div
					aria-hidden="true"
					className="absolute inset-0 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 pointer-events-none"
					style={{ WebkitMaskImage: RING_MASK, maskImage: RING_MASK }}
				/>
			)}
			{armed && (
				<Suspense fallback={null}>
					<ParticlePortrait
						anchorRef={imgRef}
						hoverRef={ringRef}
						src={PHOTO}
						hidden={isAnimating}
						onReady={onReady}
					/>
				</Suspense>
			)}
		</div>
	);
};

export default HeroPortrait;
