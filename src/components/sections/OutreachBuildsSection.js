// src/components/sections/OutreachBuildsSection.js
import { useState } from 'react';
import { usePortfolio } from '../../context/PortfolioContext';
import { GlassHeader } from '../ui/GlassComponents';
import { ArrowLeftIcon } from '../icons';
import outreachBuildsData from '../../data/outreachBuildsData';

// ── Per-build visual config ──────────────────────────────────────────────────
const BUILD_CONFIG = {
	'vapisense': {
		gradient: 'from-amber-500/30 to-yellow-500/20',
		hoverGradient: 'group-hover:from-amber-500/45 group-hover:to-yellow-500/35',
		accent: 'text-amber-300',
		badge: 'bg-amber-500/20 border-amber-400/40 text-amber-200',
		builtForBadge: 'bg-amber-500/25 border-amber-400/50 text-amber-200',
	},
};

const defaultBuildConfig = {
	gradient: 'from-amber-500/30 to-orange-500/20',
	hoverGradient: 'group-hover:from-amber-500/45 group-hover:to-orange-500/35',
	accent: 'text-amber-300',
	badge: 'bg-amber-500/20 border-amber-400/40 text-amber-200',
	builtForBadge: 'bg-amber-500/25 border-amber-400/50 text-amber-200',
};

// ── Target/crosshair icon for "Built for" badge ──────────────────────────────
const TargetIcon = ({ className = 'w-3 h-3' }) => (
	<svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
		<circle cx="12" cy="12" r="10" />
		<circle cx="12" cy="12" r="4" />
		<line x1="12" y1="2" x2="12" y2="6" />
		<line x1="12" y1="18" x2="12" y2="22" />
		<line x1="2" y1="12" x2="6" y2="12" />
		<line x1="18" y1="12" x2="22" y2="12" />
	</svg>
);

// ── SVG icons per build ──────────────────────────────────────────────────────
const BuildIcon = ({ id }) => {
	switch (id) {
		case 'vapisense':
			return (
				<svg viewBox="0 0 64 64" className="w-16 h-16" fill="none">
					<circle cx="32" cy="32" r="28" fill="url(#vs-bg)" opacity="0.15" />
					{/* Microphone body */}
					<rect x="26" y="8" width="12" height="22" rx="6" fill="url(#vs-mic)" opacity="0.9" />
					{/* Mic stand arc */}
					<path d="M18 30 C18 43 46 43 46 30" stroke="url(#vs-arc)" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.85" />
					{/* Stand stem */}
					<line x1="32" y1="43" x2="32" y2="51" stroke="url(#vs-stem)" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
					{/* Base */}
					<line x1="24" y1="51" x2="40" y2="51" stroke="url(#vs-stem)" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
					{/* Waveform - right */}
					<path d="M50 24 Q53 29 50 34" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.75" />
					<path d="M55 21 Q59 29 55 37" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.45" />
					{/* Waveform - left */}
					<path d="M14 24 Q11 29 14 34" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.75" />
					<path d="M9 21 Q5 29 9 37" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.45" />
					<defs>
						<radialGradient id="vs-bg" cx="50%" cy="50%">
							<stop offset="0%" stopColor="#d97706" />
							<stop offset="100%" stopColor="#b45309" />
						</radialGradient>
						<linearGradient id="vs-mic" x1="0%" y1="0%" x2="100%" y2="100%">
							<stop offset="0%" stopColor="#fcd34d" />
							<stop offset="100%" stopColor="#f59e0b" />
						</linearGradient>
						<linearGradient id="vs-arc" x1="0%" y1="0%" x2="100%" y2="0%">
							<stop offset="0%" stopColor="#fcd34d" />
							<stop offset="100%" stopColor="#f59e0b" />
						</linearGradient>
						<linearGradient id="vs-stem" x1="0%" y1="0%" x2="0%" y2="100%">
							<stop offset="0%" stopColor="#fcd34d" />
							<stop offset="100%" stopColor="#f59e0b" />
						</linearGradient>
					</defs>
				</svg>
			);

		default:
			return (
				<svg viewBox="0 0 64 64" className="w-16 h-16" fill="none">
					<circle cx="32" cy="32" r="28" fill="#f59e0b20" />
					<path d="M32 12 L38 26 L54 28 L43 39 L46 55 L32 47 L18 55 L21 39 L10 28 L26 26 Z"
						fill="url(#def-ob-star)" opacity="0.8" />
					<defs>
						<linearGradient id="def-ob-star" x1="0%" y1="0%" x2="100%" y2="100%">
							<stop offset="0%" stopColor="#fcd34d" />
							<stop offset="100%" stopColor="#f59e0b" />
						</linearGradient>
					</defs>
				</svg>
			);
	}
};

// ── Card ─────────────────────────────────────────────────────────────────────
const OutreachBuildCard = ({ build, onClick }) => {
	const cfg = BUILD_CONFIG[build.id] || defaultBuildConfig;

	return (
		<div
			className="glass-card rounded-xl overflow-hidden hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 cursor-pointer group"
			onClick={onClick}
		>
			{/* Hero area */}
			<div className="h-44 flex items-center justify-center p-4 border-b border-white/10 relative overflow-hidden">
				<div className={`absolute inset-0 bg-gradient-to-br ${cfg.gradient} ${cfg.hoverGradient} transition-all duration-300`} />

				{/* Built for badge — top-left, most prominent element */}
				<div className="absolute top-2 left-2 z-10">
					<a
						href={build.builtForUrl}
						target="_blank"
						rel="noopener noreferrer"
						onClick={e => e.stopPropagation()}
						className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border font-semibold backdrop-blur-sm transition-all hover:brightness-125 ${cfg.builtForBadge}`}
					>
						<TargetIcon />
						Built for {build.builtFor}
					</a>
				</div>

				{/* Status badges — top-right */}
				<div className="absolute top-2 right-2 z-10 flex flex-col items-end gap-1">
					{build.loomUrl && (
						<span className="bg-purple-500/80 text-white text-xs px-2 py-0.5 rounded-full font-medium">
							Loom
						</span>
					)}
					{build.githubUrl && (
						<span className="bg-white/15 text-white text-xs px-2 py-0.5 rounded-full font-medium">
							GitHub
						</span>
					)}
				</div>

				<div className="relative z-10 drop-shadow-lg mt-4">
					<BuildIcon id={build.id} />
				</div>
			</div>

			{/* Body */}
			<div className="p-5">
				<h3 className="text-lg font-bold mb-0.5 text-white leading-snug">
					{build.title}
				</h3>
				<p className={`text-xs font-medium mb-2.5 ${cfg.accent}`}>{build.tagline}</p>
				<p className="text-white/50 text-sm mb-4 line-clamp-2">
					{build.description}
				</p>
				<div className="flex flex-wrap gap-1.5">
					{build.tags.slice(0, 3).map((tag, idx) => (
						<span key={idx} className={`text-xs px-2 py-0.5 rounded-full border ${cfg.badge}`}>
							{tag}
						</span>
					))}
					{build.tags.length > 3 && (
						<span className="text-xs px-2 py-0.5 rounded-full border border-white/10 text-white/40">
							+{build.tags.length - 3}
						</span>
					)}
				</div>
			</div>
		</div>
	);
};

// ── Detail view ───────────────────────────────────────────────────────────────
const OutreachBuildDetail = ({ build, onBack }) => {
	const cfg = BUILD_CONFIG[build.id] || defaultBuildConfig;

	return (
		<div className="w-full max-w-4xl bg-transparent backdrop-blur-lg rounded-lg shadow-lg flex flex-col border border-white/30">
			<GlassHeader title="Outreach Build" />

			<div className="p-6 overflow-y-auto max-h-[70vh] glass-scrollbar" style={{ maxHeight: 'min(70vh, 70dvh)' }}>
				<button
					onClick={onBack}
					className="mb-6 flex items-center text-blue-400 hover:text-white transition-colors glass-button px-3 py-1.5 rounded-lg"
				>
					<ArrowLeftIcon className="w-4 h-4 mr-1.5" /> Back to Outreach Builds
				</button>

				<div className="flex flex-col md:flex-row gap-8">
					{/* Left: icon + links */}
					<div className="md:w-2/5">
						<div className={`glass-card rounded-xl p-5 flex items-center justify-center h-52 mb-5 bg-gradient-to-br ${cfg.gradient}`}>
							<div className="drop-shadow-xl scale-125">
								<BuildIcon id={build.id} />
							</div>
						</div>

						{/* Built for — hero element in detail */}
						<a
							href={build.builtForUrl}
							target="_blank"
							rel="noopener noreferrer"
							className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border mb-4 font-semibold text-sm transition-all hover:brightness-125 ${cfg.builtForBadge}`}
						>
							<TargetIcon className="w-4 h-4 flex-shrink-0" />
							<span>Built for {build.builtFor} ↗</span>
						</a>

						<div className="flex flex-wrap gap-2 mb-4">
							{build.tags.map((tag, idx) => (
								<span key={idx} className={`text-xs px-2 py-0.5 rounded-full border ${cfg.badge}`}>
									{tag}
								</span>
							))}
						</div>

						<div className="flex flex-wrap gap-2">
							{build.githubUrl ? (
								<a
									href={build.githubUrl}
									target="_blank"
									rel="noopener noreferrer"
									className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-white/10 border border-white/20 text-white/70 hover:bg-white/15 transition-colors"
								>
									GitHub →
								</a>
							) : (
								<span className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white/30 cursor-default italic">
									GitHub — coming soon
								</span>
							)}
							{build.loomUrl ? (
								<a
									href={build.loomUrl}
									target="_blank"
									rel="noopener noreferrer"
									className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-purple-500/20 border border-purple-400/40 text-purple-300 hover:bg-purple-500/30 transition-colors"
								>
									Watch Loom →
								</a>
							) : (
								<span className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white/30 cursor-default italic">
									Loom — coming soon
								</span>
							)}
						</div>
					</div>

					{/* Right: content */}
					<div className="md:w-3/5">
						<h2 className={`text-2xl font-bold mb-1 ${cfg.accent}`}>
							{build.title}
						</h2>
						<p className="text-white/50 text-sm mb-1">{build.tagline}</p>
						<div className="text-blue-400 mb-4 font-medium text-sm">{build.period}</div>
						<p className="text-white/60 mb-4 text-sm leading-relaxed">
							{build.description}
						</p>
						<p className="text-white text-sm leading-relaxed">
							{build.details}
						</p>
					</div>
				</div>
			</div>
		</div>
	);
};

// ── Section ───────────────────────────────────────────────────────────────────
const OutreachBuildsSection = () => {
	const { isAnimating } = usePortfolio();
	const [selectedBuild, setSelectedBuild] = useState(null);

	if (selectedBuild) {
		const build = outreachBuildsData.find(b => b.id === selectedBuild);
		return (
			<div className={`transition-opacity duration-800 ${isAnimating ? 'opacity-0' : 'opacity-100'}`}>
				<OutreachBuildDetail build={build} onBack={() => setSelectedBuild(null)} />
			</div>
		);
	}

	return (
		<div className={`transition-opacity duration-800 ${isAnimating ? 'opacity-0' : 'opacity-100'}`}>
			<div className="w-full max-w-4xl bg-transparent backdrop-blur-lg rounded-lg shadow-lg flex flex-col border border-white/30">
				<GlassHeader
					title="Outreach Builds"
					subtitle="I treat job searching like an engineering problem. For each target company, I build a working prototype that mirrors their core product — then reach out directly to the founder or CTO. Each project lives in its own repo with a README written for that company's team."
				/>

				<div className="p-6 overflow-y-auto max-h-[70vh] glass-scrollbar" style={{ maxHeight: 'min(70vh, 70dvh)' }}>
					<div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
						{outreachBuildsData.map((build) => (
							<OutreachBuildCard
								key={build.id}
								build={build}
								onClick={() => setSelectedBuild(build.id)}
							/>
						))}
					</div>
				</div>
			</div>
		</div>
	);
};

export default OutreachBuildsSection;
