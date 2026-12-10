// src/data/projectsData.js
// Source of truth: master resume (Dec 2026). MENTOR is site-only (the interactive tool).

const projectsData = [
	{
		id: 'miniquest',
		title: 'MiniQuest: Multi-Agent Adventure Generator',
		description: 'Built and launched alone, idea to production: a 6-agent LangGraph pipeline that turns a natural-language prompt into a same-day city itinerary for any US city, with every venue verified against live web sources.',
		period: '2025 - 2026',
		details: 'LocationParser and IntentParser extract the request, VenueScout pulls 20+ candidates from Google Places, TavilyResearch enriches each through 18-way parallel web research, RoutingAgent handles real routing and timing via Google Maps, and AdventureCreator ranks and assembles the itinerary with ChromaDB RAG personalization. Agent state is checkpointed to MongoDB Atlas after each step, so any agent can fail and recover independently. When the system was confidently returning venues that had closed or never existed, I added a Tavily-backed grounding step that verifies each candidate\'s existence and operating status before it reaches a user. OpenTelemetry and VictoriaMetrics tracing isolated a 35.8s research step and a 23.9s venue-scout step and traced degraded long-tail output to over-narrow entity extraction and a brittle relevance ranker, which I generalized. A session cache above a 90% hit rate cut inference costs 60% and brings warm responses to roughly 4 seconds, streamed live over SSE. FastAPI on GCP Cloud Run, a React 18 and TypeScript frontend on Firebase Hosting, and a React Native companion app.',
		tags: ['Python', 'LangGraph', 'ChromaDB', 'FastAPI', 'Tavily', 'MongoDB Atlas', 'OpenTelemetry', 'GCP Cloud Run', 'React 18', 'TypeScript', 'React Native'],
		metrics: [
			{ label: 'Agents', value: '6' },
			{ label: 'Warm Response', value: '~4s' },
			{ label: 'Cache Hit Rate', value: '90%+' },
			{ label: 'Inference Cost', value: '-60%' },
		],
		liveUrl: 'https://getminiquest.com',
	},
	{
		id: 'leangate',
		title: 'LeanGate: Code Review Inside the Agent Loop',
		description: 'An MCP server plus two agent hooks that referee AI-generated code while it is being written. Works with Claude Code, Codex, Cursor, and any MCP client.',
		period: '2026',
		details: 'A reuse check runs before the agent writes anything, per-file findings arrive milliseconds after each edit, and a gate blocks the agent from ending its turn while blocking issues remain. Confidence routing across three model tiers keeps the cheap path on the common case: a typed decision model answers first, Nemotron Nano re-decides what it marks uncertain, and Nemotron Super settles the rest. A per-repo decision cache takes a repeat full verification from 12.7 to 23.2s at $0.0027 down to 1.45s at $0. Benchmarked against Zulip (roughly 2,000 Python files): reuse of existing repo helpers went from 0 to 5 of 7 and lines written from 321 to 220. An exact inverted index with branch-and-bound pruning cut duplicate search on django from 848ms to 16.5ms at p50. Precision was tuned against 64k lines of httpx, rich, and click, cutting duplicate findings from 5.6 to 0.57 per 1,000 lines while recall held at 19 of 20 planted rewrites. Ships as a containerized verification service on Nebius with sandboxed test execution, a web playground, a GitHub Action, a pre-commit hook, and a VS Code extension over LSP, with about 240 tests runnable fully offline.',
		tags: ['Python', 'MCP', 'FastAPI', 'Docker', 'NVIDIA Nemotron', 'Nebius', 'Ruff / AST', 'LSP'],
		metrics: [
			{ label: 'Duplicate Search (p50)', value: '848ms → 16.5ms' },
			{ label: 'Cached Re-verify', value: '1.45s, $0' },
			{ label: 'Helper Reuse', value: '0 → 5 of 7' },
			{ label: 'Tests', value: '~240' },
		],
	},
	{
		id: 'atlas',
		title: 'ATLAS: Adaptive Triage and Local Advisory System',
		description: 'M.S. Capstone. Offline-first clinical decision support that picks its own inference path by connectivity: Gemini 2.5 Flash online, a local embeddings-based RAG system offline.',
		period: '2025',
		details: 'Offline RAG answers in roughly 180ms against a 14.5s median for the online path, so clinical decision support continues through connectivity loss. I built the evaluation framework and ran it: 90 synthetic clinical scenarios across four domains (WHO IMCI, maternal health, general medicine, emergency), scoring 80% average WHO protocol alignment against a 75% target, with maternal health strongest at 88%. Rather than report a single number, I decomposed the failures into terminology variation (8%), conservative bias (7%), genuine clinical reasoning errors (3%), and scenario ambiguity (2%), and flagged the 3% reasoning-error rate as the figure that actually needs monitoring. Triage classification is grounded in WHO SMART Guidelines and validated protocols (IMCI, ICPC-2). Shipped as an offline-first Next.js 14 PWA with service workers and IndexedDB: over 90/100 Lighthouse, validated on 2GB-RAM Android hardware and 2G networks.',
		tags: ['Next.js 14', 'TypeScript', 'React', 'Node.js', 'IndexedDB', 'Gemini', 'RAG', 'PWA'],
		metrics: [
			{ label: 'WHO Protocol Alignment', value: '80%' },
			{ label: 'Clinical Scenarios', value: '90' },
			{ label: 'Offline RAG Latency', value: '~180ms' },
			{ label: 'Lighthouse', value: '90+' },
		],
		liveUrl: 'https://atlas-clinical.vercel.app/',
		githubUrl: 'https://github.com/lambdabypi/ATLAS',
	},
	{
		id: 'job-monitor',
		title: 'Job Monitor: Multi-Provider Posting Tracker',
		description: 'Polls the public Greenhouse, Lever, and Ashby APIs every morning on a GitHub Actions schedule and alerts on genuinely new postings through Slack and Telegram. Zero third-party dependencies, stock Python.',
		period: '2026',
		details: 'Running daily since August 2026, currently tracking 364 open roles across 29 companies. It handles the state edge cases that make a diff tool trustworthy: newly added boards are baselined separately so their first real posting still alerts, state is unioned rather than replaced so a transient API failure cannot wipe it, and applied roles that are later delisted are surfaced rather than lost. Three API shapes are normalized into one schema, respecting each employer\'s compensation-display flag, and stated experience requirements are parsed out of free text while excluding the narrative cases that defeat a naive regex. A password-protected web UI reads a committed daily snapshot, with per-posting stage tracking, notes, keyboard navigation, filtering, and CSV export.',
		tags: ['Python', 'GitHub Actions', 'Vercel', 'Slack Block Kit', 'Telegram'],
		metrics: [
			{ label: 'Open Roles Tracked', value: '364' },
			{ label: 'Companies', value: '29' },
			{ label: 'Job Board APIs', value: '3' },
			{ label: 'Third-Party Deps', value: '0' },
		],
		liveUrl: 'https://job-monitor-psi.vercel.app',
	},
	{
		id: 'medical-framework',
		title: 'Multi-Agent Diagnostic Evaluation Framework',
		description: 'Turned a fuzzy quality question, whether a diagnosis is clinically sound, into a measurable one, and scored a multi-agent diagnostic pipeline at 92% agreement against expert-established facts.',
		period: '2025',
		details: 'Built a validation set of expert-established facts per case, defined explicit criteria for what counted as the system getting them right, and scored the pipeline against it. Fine-tuned Phi 3.5 Mini on domain-specific diagnostic data using Unsloth and LoRA and orchestrated it in a multi-agent LangChain pipeline, so the evaluation was designed against failure modes I already understood rather than bolted on afterwards.',
		tags: ['Python', 'PyTorch', 'LangChain', 'Phi 3.5 Mini', 'Unsloth', 'LoRA'],
		metrics: [
			{ label: 'Agreement', value: '92%' },
			{ label: 'Fine-tuned Model', value: 'Phi 3.5 Mini' },
		],
	},
	{
		id: 'mentor-email-generator',
		title: 'MENTOR Email Generator',
		description: 'A React tool that helps students craft personalized cold-emails to professors for mentorship and research opportunities, with smart research-interest matching.',
		period: 'Jul 2024 - Aug 2024',
		details: 'MENTOR (Messaging ENvironment for Teacher Outreach & Recruitment) simplifies the process of reaching out to potential academic mentors. It provides intelligent email generation with research interest matching, customizable student information, and comprehensive professor filtering.',
		tags: ['React', 'JavaScript', 'TailwindCSS', 'Academic Tools'],
		interactive: true,
		metrics: [
			{ label: 'Professors Database', value: '50+' },
			{ label: 'Adoption Rate', value: '87%' },
		],
	},
];

export default projectsData;
