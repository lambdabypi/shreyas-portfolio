// src/components/world/WorldPanels.js
// What each station's side panel says. All of it comes from the same data files the
// classic site renders, so the two never disagree.
import projectsData from '../../data/projectsData';
import { experiences, education } from '../../data/experienceData';
import { coreStack, skillGroups } from '../../data/skillsData';
import outreachBuildsData from '../../data/outreachBuildsData';
import vrProjectsData from '../../data/vrProjectsData';
import { CONTACT_METHODS } from '../sections/ContactSection';

export const RESUME_URL = '/assets/resume/Shreyas_Sreenivas_Resume.pdf';
const contact = (label) => CONTACT_METHODS.find((m) => m.label === label);

const ExtLink = ({ href, children }) => (
	<a
		href={href}
		target={href.startsWith('mailto:') || href.startsWith('tel:') ? undefined : '_blank'}
		rel="noreferrer"
		className="inline-flex items-center rounded-md border border-white/15 px-2.5 py-1 text-xs text-sky-200 hover:text-white hover:border-white/35"
	>
		{children}
	</a>
);

const Tag = ({ children }) => (
	<span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[0.7rem] text-white/70">{children}</span>
);

const About = () => (
	<div className="space-y-4">
		<div>
			<h3 className="text-2xl font-semibold text-white">Shreyas Sreenivas</h3>
			<p className="text-sky-300">AI/ML Engineer · Agentic systems</p>
		</div>
		<p className="text-white/80 leading-relaxed">
			Software engineer and AI builder with an MS from Northeastern. I spend most of my time shipping production
			apps and pushing what&apos;s possible with LLMs and multi-agent systems. Outside of code, I&apos;m into VR,
			music, and figuring out where to travel next.
		</p>
		<div className="flex flex-wrap gap-2">
			<a href={RESUME_URL} target="_blank" rel="noreferrer" className="rounded-lg bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-sm font-medium text-white">
				Resume
			</a>
			{['LinkedIn', 'GitHub', 'Email'].map((l) => contact(l) && <ExtLink key={l} href={contact(l).href}>{l}</ExtLink>)}
		</div>
	</div>
);

const Projects = ({ onOpenProject }) => (
	<div className="space-y-4">
		{projectsData.map((p) => (
			<article key={p.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
				<h3 className="font-semibold text-white">{p.title}</h3>
				<p className="text-xs text-white/50 mb-2">{p.period}</p>
				<p className="text-sm text-white/80 leading-relaxed">{p.description}</p>
				{p.metrics?.length > 0 && (
					<div className="mt-3 grid grid-cols-2 gap-2">
						{p.metrics.map((m) => (
							<div key={m.label} className="rounded-lg bg-white/5 px-2 py-1.5">
								<div className="text-sm font-semibold text-amber-200">{m.value}</div>
								<div className="text-[0.65rem] text-white/55">{m.label}</div>
							</div>
						))}
					</div>
				)}
				<div className="mt-3 flex flex-wrap gap-1.5">{p.tags.slice(0, 6).map((t) => <Tag key={t}>{t}</Tag>)}</div>
				<div className="mt-3 flex flex-wrap gap-2">
					<button type="button" onClick={() => onOpenProject(p.id)} className="rounded-md bg-white/10 hover:bg-white/15 px-2.5 py-1 text-xs text-white">
						Full write-up
					</button>
					{p.liveUrl && <ExtLink href={p.liveUrl}>Live</ExtLink>}
					{p.githubUrl && <ExtLink href={p.githubUrl}>Code</ExtLink>}
				</div>
			</article>
		))}
	</div>
);

const Experience = () => (
	<div className="space-y-4">
		{experiences.map((x) => (
			<article key={`${x.company}-${x.period}`} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
				<h3 className="font-semibold text-white">{x.title}</h3>
				<p className="text-sm text-sky-300">{x.company}</p>
				<p className="text-xs text-white/50 mb-2">{x.period}{x.location ? ` · ${x.location}` : ''}</p>
				<ul className="list-disc pl-4 space-y-1 text-sm text-white/80">
					{x.description.slice(0, 2).map((d) => <li key={d}>{d}</li>)}
				</ul>
				{x.description.length > 2 && (
					<details className="mt-2 text-sm text-white/80">
						<summary className="cursor-pointer text-xs text-white/60 hover:text-white">
							{x.description.length - 2} more
						</summary>
						<ul className="list-disc pl-4 space-y-1 mt-1">
							{x.description.slice(2).map((d) => <li key={d}>{d}</li>)}
						</ul>
					</details>
				)}
			</article>
		))}
		<div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
			<h3 className="font-semibold text-white mb-1">Education</h3>
			{education.map((e) => (
				<p key={e.degree} className="text-sm text-white/80">
					{e.degree}, {e.institution} <span className="text-white/50">· {e.period}</span>
				</p>
			))}
		</div>
	</div>
);

const Skills = () => (
	<div className="space-y-4">
		<div>
			<p className="text-xs uppercase tracking-wider text-white/50 mb-2">Core stack</p>
			<div className="flex flex-wrap gap-1.5">
				{coreStack.map((s) => (
					<span key={s} className="rounded-md border border-white/20 bg-white/10 px-2 py-1 text-sm text-white">{s}</span>
				))}
			</div>
		</div>
		{skillGroups.map((g) => (
			<div key={g.title}>
				<p className="text-sm font-medium text-sky-300 mb-1.5">{g.title}</p>
				<div className="flex flex-wrap gap-1.5">{g.items.map((i) => <Tag key={i}>{i}</Tag>)}</div>
			</div>
		))}
	</div>
);

const Workshop = () => (
	<div className="space-y-4">
		<p className="text-sm text-white/70">
			Outreach builds: for each company I want to work with, I build a working prototype of their core product and send it to the founder or CTO.
		</p>
		{outreachBuildsData.map((b) => (
			<article key={b.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
				<h3 className="font-semibold text-white">{b.title}</h3>
				<p className="text-xs text-white/55 mb-2">{b.tagline} · built for {b.builtFor} · {b.period}</p>
				<p className="text-sm text-white/80 leading-relaxed">{b.description}</p>
				<div className="mt-3 flex flex-wrap gap-2">
					{b.githubUrl && <ExtLink href={b.githubUrl}>Code</ExtLink>}
					{b.loomUrl && <ExtLink href={b.loomUrl}>Demo</ExtLink>}
				</div>
			</article>
		))}
		<p className="text-xs uppercase tracking-wider text-white/50 pt-2">VR & mixed reality</p>
		{vrProjectsData.map((v) => (
			<article key={v.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
				<h3 className="font-semibold text-white">{v.title}</h3>
				<p className="text-sm text-white/80 leading-relaxed mt-1">{v.description}</p>
				{v.videoUrl && <div className="mt-2"><ExtLink href={v.videoUrl}>Video</ExtLink></div>}
			</article>
		))}
	</div>
);

const Contact = () => (
	<div className="space-y-4">
		<p className="text-white/80">
			<span className="text-emerald-300">Open to new roles.</span> Always happy to talk about AI, agents, and building things.
		</p>
		<ul className="space-y-2">
			{CONTACT_METHODS.map((m) => (
				<li key={m.label} className="flex items-baseline gap-3 text-sm">
					<span className="w-20 shrink-0 text-white/50">{m.label}</span>
					{m.href ? (
						<a href={m.href} target={m.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className="text-sky-300 hover:text-sky-200 break-all">
							{m.value}
						</a>
					) : (
						<span className="text-white/80">{m.value}</span>
					)}
				</li>
			))}
		</ul>
		<a href={RESUME_URL} target="_blank" rel="noreferrer" className="inline-block rounded-lg bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-sm font-medium text-white">
			Resume
		</a>
	</div>
);

const PANELS = { about: About, projects: Projects, experience: Experience, skills: Skills, workshop: Workshop, contact: Contact };

const WorldPanel = ({ id, onOpenProject }) => {
	const Panel = PANELS[id];
	return Panel ? <Panel onOpenProject={onOpenProject} /> : null;
};

export default WorldPanel;
