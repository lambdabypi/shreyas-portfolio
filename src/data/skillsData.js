// src/data/skillsData.js
// Source of truth: master resume (Dec 2026). Grouped tags, no proficiency percentages.

// The handful a recruiter should see first.
export const coreStack = [
	'Python', 'TypeScript', 'LangGraph', 'MCP', 'RAG', 'FastAPI', 'React', 'PostgreSQL', 'AWS', 'GCP',
];

export const skillGroups = [
	{
		title: 'Agentic AI & LLMs',
		accent: 'purple',
		items: [
			'LangGraph', 'LangChain', 'Multi-agent systems', 'MCP server & tool design', 'Tool use / function calling',
			'Multi-model routing', 'Confidence-based tier escalation', 'Agent state checkpointing', 'Context engineering',
			'Structured outputs', 'Guardrails & approval gating', 'LoRA / Unsloth fine-tuning',
			'OpenAI', 'Anthropic', 'Gemini', 'Cohere', 'Groq', 'NVIDIA Nemotron', 'PyTorch', 'TensorFlow',
		],
	},
	{
		title: 'Evaluation & Observability',
		accent: 'amber',
		items: [
			'Evaluation framework design', 'Benchmark construction', 'Scoring & rubric design', 'Error-pattern decomposition',
			'Precision / recall tuning', 'Human-in-the-loop review', 'OpenTelemetry', 'VictoriaMetrics', 'Distributed tracing',
			'Latency budgeting', 'Per-run cost attribution', 'Caching & model tiering',
		],
	},
	{
		title: 'Retrieval & Data',
		accent: 'teal',
		items: [
			'RAG pipelines', 'ChromaDB', 'Vector databases', 'Embedding pipelines', 'Semantic search', 'Relevance ranking',
			'Grounding against live sources (Tavily)', 'Ingestion & indexing', 'ETL', 'Data modeling',
		],
	},
	{
		title: 'Real-Time Voice',
		accent: 'pink',
		items: ['Twilio Media Streams', 'Deepgram Nova-2 (STT)', 'Deepgram Aura (TTS)', 'Sub-second latency pipelines', 'Live inbound call handling'],
	},
	{
		title: 'Program Analysis',
		accent: 'orange',
		items: ['AST parsing & structural similarity', 'Static analysis rule design', 'Ruff', 'Duplicate & dead-code detection', 'Dependency auditing (PyPI, OSV.dev)', 'Language Server Protocol'],
	},
	{
		title: 'Languages & Frameworks',
		accent: 'blue',
		items: [
			'Python', 'TypeScript', 'JavaScript', 'SQL', 'FastAPI', 'Pydantic', 'Node.js', 'Express.js', 'Fastify',
			'React', 'React Native', 'Next.js (PWA)', 'TanStack Start', 'Streamlit',
		],
	},
	{
		title: 'Cloud & Infrastructure',
		accent: 'sky',
		items: [
			'AWS (Lambda, EC2, ECS, S3, RDS, DynamoDB, SES)', 'GCP (Cloud Run, Firebase)', 'Cloudflare Workers', 'Supabase',
			'Nebius', 'Render', 'Docker', 'Nginx', 'GitHub Actions', 'Zero-downtime deploys', 'Sandboxed code execution',
		],
	},
	{
		title: 'Databases',
		accent: 'emerald',
		items: ['PostgreSQL', 'MySQL', 'MongoDB Atlas', 'DynamoDB', 'Redis', 'SQLite'],
	},
	{
		title: 'Security & Compliance',
		accent: 'slate',
		items: [
			'JWT', '2FA (TOTP)', 'Role-based access control', 'Row-level security', 'GDPR-compliant retention', 'Audit logging',
			'AES-256', 'VPC isolation', 'Incident response', 'Prompt-injection containment',
		],
	},
];

const skillsData = { coreStack, skillGroups };
export default skillsData;
