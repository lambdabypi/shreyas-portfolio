// src/components/terminal/Terminal.js
// A small command line over the portfolio, for people who'd rather type than click.
// Open it with the bottom-left button, Ctrl/Cmd+K, or "/". Commands read the same data
// the sections render (projects, experience, skills, the Contact section's links), so
// it never drifts from the page.
import { useCallback, useEffect, useRef, useState } from 'react';
import { track } from '@vercel/analytics';
import { usePortfolio, SECTIONS } from '../../context/PortfolioContext';
import projectsData from '../../data/projectsData';
import { experiences, education } from '../../data/experienceData';
import { coreStack, skillGroups } from '../../data/skillsData';
import { CONTACT_METHODS } from '../sections/ContactSection';

const RESUME_URL = '/assets/resume/Shreyas_Sreenivas_Resume.pdf';
const PROMPT = 'shreyas@portfolio ~ $';
const contact = (label) => CONTACT_METHODS.find((m) => m.label === label) || { value: '', href: '' };
const EMAIL = contact('Email');
const LINKEDIN = contact('LinkedIn');
const GITHUB = contact('GitHub');

// Section names people might type -> section ids
const SECTION_ALIASES = {
	about: 'intro', intro: 'intro', home: 'intro',
	projects: 'projects', experience: 'experience', work: 'experience', skills: 'skills',
	outreach: 'outreach-builds', 'outreach-builds': 'outreach-builds',
	vr: 'vr-projects', 'vr-projects': 'vr-projects',
	interests: 'interests', hobbies: 'interests', contact: 'contact',
};
const SECTION_NAMES = ['about', 'projects', 'experience', 'skills', 'outreach', 'vr', 'interests', 'contact'];

const COMMANDS = [
	['whoami', 'who I am, in two lines'],
	['projects', 'list projects'],
	['cat <project>', 'read one project, e.g. cat miniquest'],
	['show <project>', 'open a project on the page'],
	['experience', 'roles and dates'],
	['education', 'degrees'],
	['skills', 'core stack and skill groups'],
	['ls', 'list sections'],
	['open <section>', 'go to a section, e.g. open experience'],
	['resume', 'open the resume PDF'],
	['contact', 'email, LinkedIn, GitHub'],
	['email', 'copy my email address'],
	['clear', 'clear the screen'],
	['exit', 'close (or press Esc)'],
];
const COMMAND_WORDS = ['help', 'whoami', 'projects', 'cat', 'show', 'experience', 'education', 'skills', 'ls', 'open', 'cd', 'resume', 'contact', 'email', 'linkedin', 'github', 'clear', 'exit'];

const findProject = (q) => {
	const k = q.toLowerCase();
	return projectsData.find((p) => p.id === k)
		|| projectsData.find((p) => p.id.startsWith(k))
		|| projectsData.find((p) => p.title.toLowerCase().includes(k));
};

const A = ({ href, children }) => (
	<a href={href} target={href.startsWith('mailto:') ? undefined : '_blank'} rel="noreferrer" className="text-sky-300 underline underline-offset-2 hover:text-sky-200">
		{children}
	</a>
);
const Dim = ({ children }) => <span className="text-white/45">{children}</span>;

const WELCOME = (
	<div>
		<div className="text-white">Shreyas Sreenivas · AI/ML engineer</div>
		<Dim>Type a command, or try one of these. Tab completes, ↑ ↓ for history, Esc closes.</Dim>
	</div>
);

const Terminal = () => {
	const { changeSection, setSelectedProject } = usePortfolio();
	const [open, setOpen] = useState(false);
	const [lines, setLines] = useState([{ id: 0, out: WELCOME }]);
	const [input, setInput] = useState('');
	const [history, setHistory] = useState([]);
	const [histPos, setHistPos] = useState(-1);
	const inputRef = useRef(null);
	const scrollRef = useRef(null);
	const launcherRef = useRef(null);
	const nextId = useRef(1);

	const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

	const close = useCallback(() => {
		setOpen(false);
		launcherRef.current?.focus({ preventScroll: true });
	}, []);

	// Ctrl/Cmd+K toggles; "/" opens when you're not typing somewhere else.
	useEffect(() => {
		const onKey = (e) => {
			if (document.documentElement.dataset.world) return; // the 3D world is open on top
			if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
				e.preventDefault();
				setOpen((o) => !o);
				return;
			}
			if (e.key === '/' && !open && !e.target.closest?.('input, textarea, [contenteditable="true"]')) {
				e.preventDefault();
				setOpen(true);
			}
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, [open]);

	useEffect(() => {
		if (!open) return undefined;
		inputRef.current?.focus();
		const root = document.documentElement;
		const prev = root.style.overflow;
		root.style.overflow = 'hidden'; // the page stays put behind the terminal
		return () => { root.style.overflow = prev; };
	}, [open]);

	useEffect(() => {
		const el = scrollRef.current;
		if (el) el.scrollTop = el.scrollHeight;
	}, [lines, open]);

	const go = (sectionId) => {
		close();
		// After the dialog is gone, so focus and keyboard scrolling land on the page
		setTimeout(() => changeSection(sectionId), 60);
	};

	const run = (text) => {
		const [cmd = '', ...rest] = text.split(/\s+/);
		const arg = rest.join(' ');
		const c = cmd.toLowerCase();
		if (c) track('terminal_command', { cmd: c });

		switch (c) {
			case '': return null;
			case 'help':
				return (
					<div className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-0.5">
						{COMMANDS.map(([name, what]) => (
							<div key={name} className="contents">
								<span className="text-emerald-300">{name}</span>
								<Dim>{what}</Dim>
							</div>
						))}
					</div>
				);
			case 'whoami':
				return (
					<div>
						<div className="text-white">Shreyas Sreenivas</div>
						<div>AI/ML engineer: multi-agent systems, RAG, evals, and real-time voice. MS Data Analytics Engineering, Northeastern (GPA 3.95).</div>
						<div>Tech Lead at Community Dreams Foundation · Jersey City, NJ · open to remote · <span className="text-emerald-300">open to new roles</span></div>
					</div>
				);
			case 'ls':
				return <div className="flex flex-wrap gap-x-5">{SECTION_NAMES.map((n) => <span key={n} className="text-sky-300">{n}/</span>)}</div>;
			case 'open':
			case 'cd': {
				const id = SECTION_ALIASES[arg.toLowerCase().replace(/\/$/, '')];
				if (!id) return <span className="text-rose-300">no such section: {arg || '(none)'}. Try ls.</span>;
				go(id);
				return <Dim>opening {SECTIONS.find((s) => s.id === id)?.label}…</Dim>;
			}
			case 'projects':
				return (
					<div>
						{projectsData.map((p) => (
							<div key={p.id}><span className="text-emerald-300 inline-block min-w-[13rem]">{p.id}</span>{p.title}</div>
						))}
						<Dim>cat &lt;id&gt; to read one · show &lt;id&gt; to open it on the page</Dim>
					</div>
				);
			case 'cat':
			case 'show': {
				const p = arg && findProject(arg);
				if (!p) return <span className="text-rose-300">no such project: {arg || '(none)'}. Try projects.</span>;
				if (c === 'show') {
					setSelectedProject(p.id);
					go('projects');
					return <Dim>opening {p.title}…</Dim>;
				}
				return (
					<div className="space-y-1">
						<div className="text-white">{p.title} <Dim>· {p.period}</Dim></div>
						<div>{p.description}</div>
						{p.metrics?.length > 0 && (
							<div className="flex flex-wrap gap-x-5">
								{p.metrics.map((m) => <span key={m.label}><span className="text-amber-200">{m.value}</span> <Dim>{m.label}</Dim></span>)}
							</div>
						)}
						<div><Dim>{p.tags.join(' · ')}</Dim></div>
						<div className="flex gap-4">
							{p.liveUrl && <A href={p.liveUrl}>live</A>}
							{p.githubUrl && <A href={p.githubUrl}>code</A>}
							<Dim>show {p.id} for the full write-up</Dim>
						</div>
					</div>
				);
			}
			case 'experience':
				return (
					<div>
						{experiences.map((x) => (
							<div key={`${x.company}-${x.period}`}>
								<span className="text-white">{x.title}</span>, {x.company} <Dim>· {x.period}</Dim>
							</div>
						))}
						<Dim>open experience for the details</Dim>
					</div>
				);
			case 'education':
				return (
					<div>
						{education.map((e) => (
							<div key={e.degree}><span className="text-white">{e.degree}</span>, {e.institution} <Dim>· {e.period}</Dim></div>
						))}
					</div>
				);
			case 'skills':
				return (
					<div className="space-y-1">
						<div><span className="text-emerald-300">core</span> {coreStack.join(' · ')}</div>
						{skillGroups.map((g) => (
							<div key={g.title}><span className="text-sky-300">{g.title}</span> <Dim>{g.items.join(' · ')}</Dim></div>
						))}
					</div>
				);
			case 'resume':
				window.open(RESUME_URL, '_blank', 'noopener');
				return <span>Opening the resume… <A href={RESUME_URL}>link</A> if a popup blocker stopped it.</span>;
			case 'contact':
				return (
					<div className="grid grid-cols-[auto_1fr] gap-x-4">
						<Dim>email</Dim><A href={EMAIL.href}>{EMAIL.value}</A>
						<Dim>linkedin</Dim><A href={LINKEDIN.href}>{LINKEDIN.href.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '')}</A>
						<Dim>github</Dim><A href={GITHUB.href}>{GITHUB.value}</A>
					</div>
				);
			case 'email':
				if (navigator.clipboard) {
					navigator.clipboard.writeText(EMAIL.value).catch((err) => console.warn('Terminal: copy failed', err));
				}
				return <span>{EMAIL.value} <Dim>(copied)</Dim></span>;
			case 'linkedin':
				window.open(LINKEDIN.href, '_blank', 'noopener');
				return <Dim>opening LinkedIn…</Dim>;
			case 'github':
				window.open(GITHUB.href, '_blank', 'noopener');
				return <Dim>opening GitHub…</Dim>;
			case 'sudo':
				if (/^hire\b/i.test(arg)) {
					return <span className="text-emerald-300">Permission granted. Next step: <A href={EMAIL.href}>{EMAIL.value}</A></span>;
				}
				return <span className="text-rose-300">shreyas is not in the sudoers file. This incident will be reported.</span>;
			case 'exit':
				close();
				return null;
			default:
				return <span className="text-rose-300">command not found: {cmd}. Try help.</span>;
		}
	};

	const submit = (raw) => {
		const text = raw.trim();
		if (text.toLowerCase() === 'clear') {
			setLines([]);
		} else {
			const out = run(text);
			const id = nextId.current;
			nextId.current += 2;
			setLines((ls) => [...ls, { id, cmd: text }, ...(out ? [{ id: id + 1, out }] : [])]);
		}
		if (text) setHistory((h) => (h[h.length - 1] === text ? h : [...h, text]));
		setHistPos(-1);
		setInput('');
	};

	const complete = () => {
		const parts = input.trimStart().split(/\s+/);
		if (parts.length === 1) {
			const hit = COMMAND_WORDS.filter((w) => w.startsWith(parts[0].toLowerCase()));
			if (hit.length === 1) setInput(`${hit[0]} `);
			return;
		}
		const [cmd, partial = ''] = parts;
		const pool = ['cat', 'show'].includes(cmd) ? projectsData.map((p) => p.id) : ['open', 'cd'].includes(cmd) ? SECTION_NAMES : [];
		const hit = pool.filter((w) => w.startsWith(partial.toLowerCase()));
		if (hit.length === 1) setInput(`${cmd} ${hit[0]}`);
	};

	const onKeyDown = (e) => {
		if (e.key === 'Enter') { e.preventDefault(); submit(input); }
		else if (e.key === 'Tab') { e.preventDefault(); complete(); }
		else if (e.key === 'Escape') { e.preventDefault(); close(); }
		else if (e.key === 'ArrowUp' && history.length) {
			e.preventDefault();
			const pos = histPos === -1 ? history.length - 1 : Math.max(0, histPos - 1);
			setHistPos(pos);
			setInput(history[pos]);
		} else if (e.key === 'ArrowDown' && histPos !== -1) {
			e.preventDefault();
			const pos = histPos + 1;
			if (pos >= history.length) { setHistPos(-1); setInput(''); } else { setHistPos(pos); setInput(history[pos]); }
		} else if (e.key.toLowerCase() === 'l' && e.ctrlKey) { e.preventDefault(); setLines([]); }
	};

	return (
		<>
			<button
				ref={launcherRef}
				type="button"
				onClick={() => setOpen(true)}
				className="fixed bottom-6 left-4 sm:left-6 z-30 flex items-center gap-2 rounded-full border border-white/15 bg-[#0a0d1c]/80 backdrop-blur px-3 py-2 font-mono text-xs text-white/75 hover:text-white hover:border-white/30 transition-colors"
				aria-label="Open the terminal"
			>
				<span className="text-emerald-300" aria-hidden="true">&gt;_</span>
				<span className="hidden sm:inline">terminal</span>
				<kbd className="hidden md:inline rounded border border-white/15 px-1 text-[0.65rem] text-white/50">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
			</button>

			{open && (
				<div
					className="terminal-backdrop fixed inset-0 z-50 flex items-start justify-center px-3 pt-[12vh] bg-[#02040b]/70 backdrop-blur-sm"
					role="dialog"
					aria-modal="true"
					aria-label="Terminal"
					onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}
				>
					<div className="terminal-window w-full max-w-2xl overflow-hidden rounded-xl border border-white/15 bg-[#070912]/95 shadow-2xl font-mono text-[13px] leading-relaxed text-white/80">
						<div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-xs text-white/45">
							<span>shreyas@portfolio: ~</span>
							<button type="button" onClick={close} className="hover:text-white" aria-label="Close terminal">esc</button>
						</div>
						<div
							ref={scrollRef}
							className="max-h-[55vh] min-h-[14rem] overflow-y-auto px-4 py-3 space-y-2"
							onMouseUp={() => { if (!window.getSelection()?.toString()) inputRef.current?.focus(); }}
						>
							{lines.map((l) => (l.cmd !== undefined ? (
								<div key={l.id}><span className="text-emerald-300">{PROMPT}</span> <span className="text-white">{l.cmd}</span></div>
							) : (
								<div key={l.id}>{l.out}</div>
							)))}
							{lines.length <= 1 && (
								<div className="flex flex-wrap gap-2 pt-1">
									{['whoami', 'projects', 'cat miniquest', 'experience', 'resume'].map((c) => (
										<button key={c} type="button" onClick={() => submit(c)} className="rounded border border-white/15 px-2 py-0.5 text-xs text-white/70 hover:text-white hover:border-white/35">
											{c}
										</button>
									))}
								</div>
							)}
							<label className="flex items-center gap-2">
								<span className="text-emerald-300 whitespace-nowrap">{PROMPT}</span>
								<input
									ref={inputRef}
									value={input}
									onChange={(e) => setInput(e.target.value)}
									onKeyDown={onKeyDown}
									spellCheck={false}
									autoCapitalize="off"
									autoComplete="off"
									aria-label="Command"
									className="flex-1 min-w-0 bg-transparent text-white outline-none caret-emerald-300"
								/>
							</label>
						</div>
					</div>
				</div>
			)}
		</>
	);
};

export default Terminal;
