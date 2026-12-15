// src/InteractivePortfolio.js
import { lazy, Suspense, useEffect, useRef } from 'react';
import { PortfolioProvider, usePortfolio, SECTIONS } from './context/PortfolioContext';

// Layout components
import InteractiveBackground from './components/layout/InteractiveBackground';
import TopNav from './components/layout/TopNav';

// Section components
import IntroSection from './components/sections/IntroSection';
import ProjectsSection from './components/sections/ProjectsSection';
import VRProjectsSection from './components/sections/VRProjectsSection';
import InterestsSection from './components/sections/InterestsSection';
import SkillsSection from './components/sections/SkillsSection';
import ExperienceSection from './components/sections/ExperienceSection';
import ContactSection from './components/sections/ContactSection';
import OutreachBuildsSection from './components/sections/OutreachBuildsSection';

// Chat components
import { ChatButton, ChatAssistant } from './components/chat/ChatComponents';

// Command-line way around the site (Ctrl/Cmd+K)
import Terminal from './components/terminal/Terminal';
import { useScrollReveal } from './hooks/useScrollReveal';
import { useMotionCapability } from './hooks/useMotionCapability';
import SectionStage from './components/layout/SectionStage';

// Motion effects (each renders nothing on touch / small screens / reduced motion)
import LiquidTransition from './components/effects/LiquidTransition';
import AsciiFido from './components/effects/AsciiFido';

// The optional 3D world: its own chunk (with three.js), fetched only when opened
const WorldExperience = lazy(() => import('./components/world/WorldExperience'));

// Page sections in order (ids and nav labels live in PortfolioContext.SECTIONS)
const SECTION_COMPONENTS = {
	intro: IntroSection,
	projects: ProjectsSection,
	experience: ExperienceSection,
	skills: SkillsSection,
	'outreach-builds': OutreachBuildsSection,
	'vr-projects': VRProjectsSection,
	interests: InterestsSection,
	contact: ContactSection,
};

const REVEAL_SKIP = ['intro'];

// Phones, tablets, small windows and reduced motion: one ordinary scrolling page.
const FlowPage = () => {
	const { isAnimating, setActiveSection } = usePortfolio();
	const contentRef = useRef(null);

	// Scroll-spy: the section under a line 40% down the viewport is active; at the very
	// bottom of the page the last section is (it may be too short to reach the line).
	useEffect(() => {
		let raf = 0;
		const update = () => {
			raf = 0;
			const line = window.innerHeight * 0.4;
			const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
			let current = SECTIONS[0].id;
			if (atBottom) current = SECTIONS[SECTIONS.length - 1].id;
			else {
				for (const { id } of SECTIONS) {
					const el = document.getElementById(id);
					if (el && el.getBoundingClientRect().top <= line) current = id;
				}
			}
			setActiveSection(current);
		};
		const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
		update();
		window.addEventListener('scroll', onScroll, { passive: true });
		window.addEventListener('resize', onScroll);
		return () => {
			cancelAnimationFrame(raf);
			window.removeEventListener('scroll', onScroll);
			window.removeEventListener('resize', onScroll);
		};
	}, [setActiveSection]);

	// Sections rise into view as they are scrolled to (the hero is always shown).
	useScrollReveal(contentRef, { skip: REVEAL_SKIP });

	// Deep links (/#projects) land on their section.
	useEffect(() => {
		const id = window.location.hash.replace('#', '');
		const el = id && document.getElementById(id);
		if (el) requestAnimationFrame(() => el.scrollIntoView({ block: 'start' }));
	}, []);

	return (
		<>
			<LiquidTransition targetRef={contentRef} active={isAnimating} />
			<main ref={contentRef} className="relative z-10 w-full flex flex-col items-center px-3 sm:px-4 pt-16 sm:pt-20 pb-24">
				{SECTIONS.map(({ id }) => {
					const Section = SECTION_COMPONENTS[id];
					return (
						<section key={id} id={id} className="w-full flex justify-center scroll-mt-16 sm:scroll-mt-20 py-6 sm:py-10">
							<Section />
						</section>
					);
				})}
			</main>
		</>
	);
};

const PortfolioContent = () => {
	const { mousePosition, worldOpen, setWorldOpen, setSelectedProject, changeSection, setShowAssistant } = usePortfolio();
	// Desktop with a mouse and motion allowed: sections are scenes that take over the screen.
	const { rich } = useMotionCapability();

	// Handle mouse move to update position in context
	useEffect(() => {
		const handleMouseMove = (e) => {
			mousePosition.current = {
				x: e.clientX,
				y: e.clientY
			};
		};

		window.addEventListener('mousemove', handleMouseMove);
		return () => window.removeEventListener('mousemove', handleMouseMove);
	}, [mousePosition]);

	const closeWorld = () => {
		setWorldOpen(false);
		if (window.location.hash === '#world') window.history.replaceState(null, '', window.location.pathname);
	};

	return (
		<div className="relative min-h-screen overflow-x-clip font-sans text-gray-800">
			{/* Interactive Background */}
			<InteractiveBackground />

			<TopNav />

			{rich ? <SectionStage components={SECTION_COMPONENTS} /> : <FlowPage />}

			<AsciiFido />
			<Terminal />

			{/* Chat components */}
			<ChatButton />
			<ChatAssistant />

			{worldOpen && (
				<Suspense fallback={<div className="fixed inset-0 z-[60] bg-[#05060d]" />}>
					<WorldExperience
						onClose={closeWorld}
						onOpenProject={(id) => { closeWorld(); setSelectedProject(id); setTimeout(() => changeSection('projects'), 60); }}
						onAskFido={() => { closeWorld(); setShowAssistant(true); }}
					/>
				</Suspense>
			)}
		</div>
	);
};

// Wrapper component with Context Provider
const InteractivePortfolio = () => {
	return (
		<PortfolioProvider>
			<PortfolioContent />
		</PortfolioProvider>
	);
};

export default InteractivePortfolio;