// src/components/layout/TopNav.js
// Always-visible top navigation for the single-page layout: name (back to top), section
// links with the current section highlighted as you scroll, and a Resume button that is
// always one click away. Below `lg` the links collapse into a Menu dropdown.
import { useEffect, useState } from 'react';
import { usePortfolio, SECTIONS } from '../../context/PortfolioContext';
import { DownloadIcon } from '../icons';

const RESUME_URL = '/assets/resume/Shreyas_Sreenivas_Resume.pdf';

const TopNav = () => {
	const { activeSection, changeSection, setWorldOpen } = usePortfolio();
	const [menuOpen, setMenuOpen] = useState(false);

	// Close the mobile menu on Escape.
	useEffect(() => {
		if (!menuOpen) return undefined;
		const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false); };
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, [menuOpen]);

	const go = (id) => {
		setMenuOpen(false);
		changeSection(id);
	};

	const linkClass = (id) =>
		`relative px-3 py-2 text-sm font-medium transition-colors ${activeSection === id ? 'text-white' : 'text-white/65 hover:text-white'}`;

	return (
		<nav
			aria-label="Primary"
			className="fixed top-0 inset-x-0 z-50 border-b border-white/10 bg-[#05060d]/80 backdrop-blur-md"
		>
			<div className="max-w-6xl mx-auto h-14 sm:h-16 px-4 flex items-center justify-between gap-4">
				<button
					type="button"
					onClick={() => go('intro')}
					className="text-white font-semibold tracking-tight text-base sm:text-lg whitespace-nowrap"
				>
					Shreyas Sreenivas
				</button>

				{/* Desktop links */}
				<ul className="hidden lg:flex items-center">
					{SECTIONS.map(({ id, label }) => (
						<li key={id}>
							<button
								type="button"
								onClick={() => go(id)}
								aria-current={activeSection === id ? 'true' : undefined}
								className={linkClass(id)}
							>
								{label}
								{activeSection === id && (
									<span className="absolute left-3 right-3 -bottom-0.5 h-0.5 rounded-full bg-gradient-to-r from-blue-400 to-purple-500" />
								)}
							</button>
						</li>
					))}
				</ul>

				<div className="flex items-center gap-2">
					<button
						type="button"
						onClick={() => setWorldOpen(true)}
						aria-label="Explore in 3D"
						className="hidden sm:flex items-center gap-1.5 px-3 h-9 rounded-full border border-violet-300/30 hover:border-violet-300/60 text-violet-100/90 hover:text-white text-sm font-medium transition-colors"
					>
						<span aria-hidden="true">◈</span>
						Explore 3D
					</button>
					<a
						href={RESUME_URL}
						target="_blank"
						rel="noopener noreferrer"
						className="flex items-center gap-1.5 px-4 h-9 rounded-full bg-blue-500 hover:bg-blue-400 text-white text-sm font-semibold transition-colors shadow-md"
					>
						<DownloadIcon className="w-4 h-4" />
						Resume
					</a>
					<button
						type="button"
						onClick={() => setMenuOpen((o) => !o)}
						aria-expanded={menuOpen}
						aria-controls="mobile-menu"
						className="lg:hidden px-3 h-9 rounded-full border border-white/20 text-white/80 hover:text-white text-sm font-medium"
					>
						{menuOpen ? 'Close' : 'Menu'}
					</button>
				</div>
			</div>

			{/* Mobile / tablet menu */}
			{menuOpen && (
				<ul id="mobile-menu" className="lg:hidden border-t border-white/10 px-4 py-2 grid grid-cols-2 gap-1">
					<li className="col-span-2 sm:hidden">
						<button
							type="button"
							onClick={() => { setMenuOpen(false); setWorldOpen(true); }}
							className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-violet-100/90 hover:bg-white/5"
						>
							◈ Explore in 3D
						</button>
					</li>
					{SECTIONS.map(({ id, label }) => (
						<li key={id}>
							<button
								type="button"
								onClick={() => go(id)}
								aria-current={activeSection === id ? 'true' : undefined}
								className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${activeSection === id ? 'bg-white/10 text-white' : 'text-white/75 hover:bg-white/5'}`}
							>
								{label}
							</button>
						</li>
					))}
				</ul>
			)}
		</nav>
	);
};

export default TopNav;
