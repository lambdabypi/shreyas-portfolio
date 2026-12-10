// src/components/sections/SkillsSection.js
// Grouped, labelled skill tags (no percentage bars): a "core stack" strip up top, then
// one card per area. Readable at a glance, and every tag is in the resume.
import { GlassHeader } from '../ui/GlassComponents';
import { coreStack, skillGroups } from '../../data/skillsData';

// Full class strings so Tailwind keeps them.
const ACCENTS = {
	purple: { title: 'text-purple-300', tag: 'bg-purple-500/10 border-purple-400/25 text-purple-100' },
	amber: { title: 'text-amber-300', tag: 'bg-amber-500/10 border-amber-400/25 text-amber-100' },
	teal: { title: 'text-teal-300', tag: 'bg-teal-500/10 border-teal-400/25 text-teal-100' },
	pink: { title: 'text-pink-300', tag: 'bg-pink-500/10 border-pink-400/25 text-pink-100' },
	orange: { title: 'text-orange-300', tag: 'bg-orange-500/10 border-orange-400/25 text-orange-100' },
	blue: { title: 'text-blue-300', tag: 'bg-blue-500/10 border-blue-400/25 text-blue-100' },
	sky: { title: 'text-sky-300', tag: 'bg-sky-500/10 border-sky-400/25 text-sky-100' },
	emerald: { title: 'text-emerald-300', tag: 'bg-emerald-500/10 border-emerald-400/25 text-emerald-100' },
	slate: { title: 'text-slate-300', tag: 'bg-slate-400/10 border-slate-300/25 text-slate-100' },
};

const SkillsSection = () => (
	<div className="w-full flex justify-center">
		<div className="w-full max-w-4xl bg-transparent backdrop-blur-lg rounded-lg shadow-lg flex flex-col border border-white/30">
			<GlassHeader title="Skills & Expertise" />

			<div className="p-4 sm:p-6">
				{/* Core stack */}
				<div className="mb-6">
					<h3 className="text-xs font-semibold uppercase tracking-wider text-white/75 mb-3">Core stack</h3>
					<ul className="flex flex-wrap gap-2">
						{coreStack.map((name) => (
							<li key={name} className="px-3 py-1.5 rounded-lg bg-white/10 border border-white/20 text-white text-sm font-semibold">
								{name}
							</li>
						))}
					</ul>
				</div>

				{/* Grouped skills */}
				<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
					{skillGroups.map(({ title, accent, items }) => {
						const a = ACCENTS[accent];
						return (
							<section key={title} className="rounded-xl bg-white/5 border border-white/10 p-4">
								<h3 className={`text-sm font-semibold mb-3 ${a.title}`}>{title}</h3>
								<ul className="flex flex-wrap gap-1.5">
									{items.map((item) => (
										<li key={item} className={`text-xs px-2.5 py-1 rounded-full border ${a.tag}`}>
											{item}
										</li>
									))}
								</ul>
							</section>
						);
					})}
				</div>
			</div>
		</div>
	</div>
);

export default SkillsSection;
