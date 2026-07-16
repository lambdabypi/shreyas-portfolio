// src/data/outreachBuildsData.js

const outreachBuildsData = [
	{
		id: 'vapisense',
		title: 'VapiSense',
		tagline: 'Voice agent eval & observability harness',
		builtFor: 'Vapi.ai',
		builtForUrl: 'https://vapi.ai',
		description: 'Simulates 4 caller personas against a configurable voice AI agent, streaming live per-turn latency, barge-in recovery rate, and CSAT scores in real time. Built to mirror Vapi\'s platform thesis - governance and predictability at scale.',
		details: 'VapiSense is a full-stack voice agent evaluation harness built to demonstrate the kind of observability tooling Vapi\'s platform is built around. It spins up 4 distinct caller personas (impatient, confused, verbose, terse) and runs them concurrently against a configurable voice AI agent endpoint. Each turn streams live metrics via SSE: per-turn latency, barge-in recovery rate, and a running CSAT estimate. The architecture mirrors Vapi\'s own platform thesis - you can\'t ship reliable voice AI without governance tooling. The README is written for Vapi\'s engineering team.',
		tags: ['FastAPI', 'LangGraph', 'Anthropic SDK', 'React 18', 'SSE'],
		githubUrl: 'https://github.com/lambdabypi/vapisense',
		loomUrl: 'https://drive.google.com/file/d/178aIMDmMPfvWXtS5p1e2nOvB4NlD9vX8/view?usp=drive_link',
		period: 'Jun 2026',
	},
];

export default outreachBuildsData;
