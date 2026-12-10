// src/data/experienceData.js
// Source of truth: master resume (Dec 2026).

export const experiences = [
	{
		title: 'Tech Lead',
		company: 'Community Dreams Foundation',
		location: 'Remote',
		period: 'Apr 2026 - Present',
		description: [
			'Architected and delivered a full-stack CRM with an integrated real-time AI voice pipeline from zero to production in 10 days against an incomplete spec, setting technical direction and leading three engineers end to end.',
			'Built the voice agent: Twilio Media Streams into Deepgram Nova-2 transcription, a three-tier NLU routing layer dispatching each turn by intent and difficulty (Groq Llama for sub-100ms classification, Gemini 1.5 Flash for enrichment, GPT-4o for escalation), and Deepgram Aura speech synthesis, holding under 1 second end-to-end latency on live inbound calls.',
			'Designed the routing tiers as an explicit cost decision as much as a quality one, classifying cheaply and escalating only when a turn required it.',
			'Built the backend on TanStack Start and Cloudflare Workers over a Supabase PostgreSQL database of 8 tables with full row-level security and hardened migrations.',
			'Shipped the backing Fastify voice service on Render with structured logging, health checks, and CI-gated integration tests, enabling zero-downtime deploys while the agent handled live call sessions.',
			'Built the CDF Project Leaderboard, an internal weekly scoring and ranking app for the foundation\'s external projects, so teams had one visible, consistent measure of progress instead of scattered spreadsheets. Wrote the spec and scoring model myself and built it on Supabase with AI-assisted development.',
			'Designed a 100-point scoring model: 60 points calculated automatically from weekly tracking metrics through threshold bands in a SQL trigger, plus two 20-point rubrics scored by the Digital Engagement and Software teams, with status tiers, a deterministic tie-break on qualified leads, and pending flags for missing scores rather than silently counting them as complete.',
			'Enforced access with Supabase row-level security across four roles, locked score edits after the weekly cutoff, and added expiring, revocable share links validated server-side so people could view the leaderboard without an account or direct table access.',
			'Tracked marketing and outreach engagement across 17 external projects with EPMs and domain leads, onboarded and directed a new team member, and wrote structured reviews of two projects\' marketing and customer acquisition strategies.',
		],
		skills: ['Twilio Media Streams', 'Deepgram', 'Groq', 'Gemini', 'GPT-4o', 'TanStack Start', 'Cloudflare Workers', 'Supabase', 'PostgreSQL', 'Row-Level Security', 'Fastify', 'Render'],
	},
	{
		title: 'Founding Engineer',
		company: 'Vivytech',
		location: 'Boston, USA',
		period: 'May 2024 - May 2026',
		description: [
			'Owned customer engagements end to end as engineer, spec writer, and technical counterpart: ran discovery and demos with bank clients in the US and Latin America, turned an ambiguous business objective into a scoped financial-activity reporting feature that let banks match product offers to individual user behavior, and shipped it; one engagement converted into a signed deal that ran in production.',
			'Designed the public API surface and wrote the documentation and integration guides that client engineering teams built against, turning recurring integration questions into reusable assets rather than answering each customer individually.',
			'Architected the Banking Intelligence API on Node.js, TypeScript, Express, and PostgreSQL, deployed on AWS EC2 behind an Nginx reverse proxy with PM2 process management for zero-downtime releases.',
			'Built an agentic LLM pipeline on Cohere and Gemini that classified incoming queries and routed them to context-aware reasoning over connected financial data, and modeled a DocumentDB-style store on DynamoDB patterns for scalable LLM application data.',
			'Built the financial analysis engine with Gemini Flash for transaction categorization and insight generation, using async background job processing with rate-limited batch operations at 3 to 20 concurrent requests, cutting server load 60 to 80% through intelligent caching.',
			'Integrated the Plaid API to pull real-time data across 11,000+ financial institutions.',
			'Shipped Banking Intelligence Command, generating AI-powered financial reports with HTML and PDF export, achieving a 35% response-time reduction through parallelized API processing and Redis caching on a Multi-AZ RDS Postgres deployment.',
			'Engineered production security and compliance: JWT authentication, 2FA (TOTP), role-based access across admin, user, and client hierarchies, GDPR-compliant retention with automated deletion safeguards, and comprehensive audit logging.',
			'Built a contact system on AWS SES with spam detection and an email monitoring dashboard tracking bounces, complaints, and health scores.',
			'Led recovery from a live AWS EC2 intrusion within 48 hours: rebuilt the server, locked SSH to an IP allowlist, deployed fail2ban, moved Aurora RDS behind a VPC, and hardened every service with AES-256.',
			'Also shipped two mobile products: Splitz, taken from scratch to a production MVP in 4 weeks (React Native, Express.js, PostgreSQL, Socket.IO, full iOS/Android parity), and Clau, a Gemini-powered personal finance app with Alpaca brokerage OAuth for real-time trading.',
		],
		skills: ['Node.js', 'TypeScript', 'Express', 'PostgreSQL', 'AWS', 'Nginx', 'PM2', 'Cohere', 'Gemini', 'DynamoDB', 'Plaid', 'Redis', 'JWT / 2FA', 'React Native'],
	},
	{
		title: 'AI/ML Engineer',
		company: 'Intelligent DataWorks',
		location: 'Boston, USA',
		period: 'Jan 2025 - Aug 2025',
		description: [
			'Architected an HR platform spanning job posting, applicant tracking, and candidate scoring on FastAPI microservices, PostgreSQL, and Pydantic validation, decomposing a monolith into typed services that let features ship independently and improving system reliability 30% through comprehensive error handling and structured logging.',
			'Built an AI candidate evaluation system with LangChain and OpenAI for resume screening, automated scoring, and ranking, cutting screening time 40%.',
			'Deployed a real-time analytics layer with Streamlit dashboards over PostgreSQL, surfacing hiring insights through interactive visualizations.',
			'Engineered the authentication infrastructure: JWT tokens, bcrypt password hashing, AWS SES email verification, and role-based access control across user tiers.',
		],
		skills: ['Python', 'FastAPI', 'PostgreSQL', 'Pydantic', 'LangChain', 'OpenAI', 'Streamlit', 'JWT', 'AWS SES'],
	},
	{
		title: 'AI Engineer',
		company: 'Chipmonk Technologies',
		location: 'Bangalore, India',
		period: 'Sept 2022 - Aug 2023',
		description: [
			'Trained and deployed a supervised regression model for real-time video processing in Python and OpenCV, raising tracking precision 30% and streamlining construction data analysis 35% across multiple project sites.',
			'Engineered the real-time data capture system processing live video feeds and persisting coordinate streams to MySQL with batch-write optimization, reducing data processing time 25%.',
			'Designed and optimized the MySQL schemas behind it, improving query performance 25% through indexing and normalization strategies.',
			'Established the TeamCity CI/CD pipeline, automating testing and deployment workflows and increasing developer productivity 30% while keeping quality consistent across production environments.',
		],
		skills: ['Python', 'OpenCV', 'Computer Vision', 'Regression Modeling', 'MySQL', 'TeamCity', 'CI/CD'],
	},
	{
		title: 'Co-Founder',
		company: 'Helping Panda',
		location: 'Bangalore, India',
		period: 'Apr 2020 - Sept 2022',
		description: [
			'Co-founded and ran a pandemic relief crowdfunding platform, raising roughly Rs. 80,000 through multi-channel campaigns that lifted audience reach 45% and donor conversion 25%.',
			'Executed targeted marketing drives on open-source tooling, cutting campaign costs 80% while holding effectiveness.',
		],
		skills: ['Crowdfunding', 'Campaign Strategy', 'Marketing'],
	},
];

export const education = [
	{
		degree: 'MS in Data Analytics Engineering',
		institution: 'Northeastern University',
		location: 'Boston, USA',
		period: 'Sept 2023 - Dec 2025',
		notes: [
			'GPA 3.95 / 4.00',
			'M.S. Capstone: ATLAS, Adaptive Triage and Local Advisory System for Clinical Decision Support. Deployed application plus a formal research paper (Design Science Research methodology, advisor Dr. Sivarit Sultornsanee).',
		],
		courses: ['Natural Language Processing', 'Generative AI', 'Data Mining for Engineering', 'Data Management for Analytics', 'Computation and Visualization for Analytics', 'Mixed Reality'],
	},
	{
		degree: 'BE in Artificial Intelligence and Machine Learning',
		institution: 'BMSIT&M',
		location: 'Bangalore, India',
		period: 'Aug 2019 - May 2023',
		courses: ['Neural Networks', 'Machine Learning', 'Deep Learning', 'Natural Language Processing', 'Database Management', 'Probability and Statistics', 'Data Structures'],
	},
];

const experienceData = { experiences, education };
export default experienceData;
