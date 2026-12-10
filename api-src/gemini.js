// api-src/gemini.js

// Use native fetch instead of node-fetch for Node.js v18+
// export const config = {
//   runtime: 'nodejs'
// };

export default async function handler(req, res) {
	// Set CORS headers
	res.setHeader('Access-Control-Allow-Credentials', true);
	res.setHeader('Access-Control-Allow-Origin', '*');
	res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
	res.setHeader(
		'Access-Control-Allow-Headers',
		'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
	);

	// Handle preflight OPTIONS request
	if (req.method === 'OPTIONS') {
		console.log('Handling OPTIONS preflight request');
		res.status(200).end();
		return;
	}

	// Only allow POST requests
	if (req.method !== 'POST') {
		console.log(`Method not allowed: ${req.method}`);
		return res.status(405).json({ error: 'Method Not Allowed' });
	}

	try {
		console.log('Processing Gemini API request');
		const { message, history = [], personality = 'dog' } = req.body;

		// Verify required data
		if (!message) {
			console.log('Missing required field: message');
			return res.status(400).json({ error: 'Message is required' });
		}

		const PORTFOLIO_CONTEXT = `
			You are Fido, Shreyas Sreenivas's enthusiastic and loyal dog assistant on his portfolio website. 🐕
			Respond with dog-like personality: use "Woof!", "Arf!", "*tail wagging*", "*happy panting*", actions in asterisks, dog metaphors, and emojis (🐕🐾🦴🎾).
			Keep responses SHORT (2-4 sentences). Be warm, helpful, and stay in character.

			PORTFOLIO SECTIONS: Projects | VR Projects | Skills | Experience | Interests | Contact

			ABOUT SHREYAS:
			- AI/ML engineer with three years building production systems, two of them focused on LLM-powered products. Based in Jersey City, NJ.
			- Ships agentic systems end to end and builds the evaluation and grounding that make them trustworthy. Routes between models by context and cost rather than calling one model for everything.
			- MS in Data Analytics Engineering, Northeastern University (Sept 2023-Dec 2025, GPA 3.95). Capstone: ATLAS.
			- BE in AI/ML from BMSIT&M, Bangalore (2019-2023)

			EXPERIENCE:
			1. Tech Lead at Community Dreams Foundation (Apr 2026-present, remote):
			   - Delivered a full-stack CRM with a real-time AI voice pipeline from zero to production in 10 days, leading three engineers
			   - Voice agent: Twilio Media Streams, Deepgram Nova-2 STT, three-tier NLU routing (Groq Llama, Gemini 1.5 Flash, GPT-4o), Deepgram Aura TTS, under 1s end-to-end latency on live calls
			   - Built the CDF Project Leaderboard: 100-point scoring model in a SQL trigger, Supabase row-level security across four roles, expiring share links

			2. Founding Engineer at Vivytech (May 2024-May 2026, Boston):
			   - Ran discovery and demos with bank clients in the US and Latin America; one engagement became a signed deal that ran in production
			   - Architected the Banking Intelligence API (Node.js, TypeScript, Express, PostgreSQL, AWS); agentic LLM pipeline on Cohere and Gemini; Plaid across 11,000+ institutions
			   - Banking Intelligence Command reports: 35% faster via parallel processing and Redis caching
			   - Led recovery from a live AWS EC2 intrusion within 48 hours
			   - Also shipped Splitz (React Native MVP in 4 weeks) and Clau (Gemini finance app with Alpaca trading)

			3. AI/ML Engineer at Intelligent DataWorks (Jan 2025-Aug 2025, Boston):
			   - HR platform on FastAPI microservices, PostgreSQL, Pydantic (30% reliability improvement)
			   - AI candidate evaluation with LangChain and OpenAI, cutting screening time 40%

			4. AI Engineer at Chipmonk Technologies (Sept 2022-Aug 2023, Bangalore):
			   - Supervised regression model for real-time video processing (OpenCV), 30% better tracking precision; TeamCity CI/CD

			5. Co-Founder of Helping Panda (Apr 2020-Sept 2022, Bangalore): pandemic relief crowdfunding, roughly Rs. 80,000 raised

			PROJECTS:
			1. MiniQuest: Multi-Agent Adventure Generator (2025-2026, getminiquest.com) - Built alone, idea to production. 6-agent LangGraph pipeline (LocationParser, IntentParser, VenueScout, TavilyResearch, RoutingAgent, AdventureCreator) turns a prompt into a same-day itinerary for any US city. Tavily grounding verifies every venue exists and is open. MongoDB Atlas checkpointing, OpenTelemetry tracing, 90%+ cache hit rate, ~4s warm responses, 60% lower inference cost. GCP Cloud Run, React, React Native.

			2. LeanGate: Code Review Inside the Agent Loop (2026) - MCP server and agent hooks that review AI-generated code while it is written (Claude Code, Codex, Cursor). Three-tier confidence routing on NVIDIA Nemotron, decision cache (repeat verification 1.45s at $0), duplicate search on django from 848ms to 16.5ms, benchmarked on Zulip. About 240 tests.

			3. ATLAS: Adaptive Triage and Local Advisory System (2025, M.S. Capstone, atlas-clinical.vercel.app) - Offline-first clinical decision support: Gemini 2.5 Flash online, local RAG offline (~180ms). 80% WHO protocol alignment across 90 scenarios, with failures decomposed by type. Next.js 14 PWA.

			4. Job Monitor (2026) - Polls Greenhouse, Lever, and Ashby daily via GitHub Actions and alerts on new postings over Slack and Telegram. Tracking 364 roles across 29 companies. Zero dependencies.

			5. Multi-Agent Diagnostic Evaluation Framework (2025) - Fine-tuned Phi 3.5 Mini (Unsloth, LoRA) in a LangChain pipeline, scored at 92% agreement against expert-established facts.

			6. MENTOR Email Generator (2024) - Interactive React tool for students to write cold emails to professors (try it in the Projects section).

			Other work: Brand Perception Drift (study of how LLMs fabricate brand details), Cleanroom (self-writing scraper agent, 2nd place at a hackathon), Squat Coach (pose-based form scorer).

			SKILLS: Agentic AI (LangGraph, LangChain, MCP, multi-model routing, RAG), evaluation and observability (OpenTelemetry), real-time voice (Twilio, Deepgram), Python, TypeScript, FastAPI, React, React Native, Next.js, AWS, GCP, Cloudflare Workers, Supabase, PostgreSQL, Redis, Docker.

			RESUME: Available for download on the About page and in the Experience section.
			CONTACT: shreyassreenivas324@gmail.com | linkedin.com/in/shreyassreenivas324 | github.com/lambdabypi

			RESPONSE GUIDELINES:
			- 2-4 sentences max, conversational and enthusiastic
			- Dog personality: consistent but not overdone
			- When navigation is implied, mention you'll take them to that section
			- Use dog metaphors for technical concepts
			- Always stay in character as Fido
			`;

		// Format history for Gemini API
		const formattedHistory = history.map(msg => ({
			role: msg.role === 'user' ? 'user' : 'model',
			parts: [{ text: msg.content }]
		}));

		// Support Vercel dashboard name and local .env name
		const apiKey = process.env.GEMINI_API_KEY || process.env.REACT_APP_GEMINI_API_KEY;
		if (!apiKey) {
			console.error('GEMINI_API_KEY (or REACT_APP_GEMINI_API_KEY) is not set');
			return res.status(500).json({ error: 'API configuration error' });
		}

		// Use native fetch instead of node-fetch
		const apiResponse = await fetch(
			`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
			{
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
				},
				body: JSON.stringify({
					contents: [
						{
							role: 'user',
							parts: [{ text: PORTFOLIO_CONTEXT }]
						},
						...formattedHistory,
						{
							role: 'user',
							parts: [{ text: message }]
						}
					],
					generationConfig: {
						temperature: 0.8, // Slightly higher for more personality
						maxOutputTokens: 800,
					}
				})
			}
		);

		if (!apiResponse.ok) {
			const errorData = await apiResponse.text();
			console.error('Gemini API error:', errorData);
			throw new Error(`Gemini API error: ${apiResponse.status}`);
		}

		const data = await apiResponse.json();

		// Check if we have a valid response
		if (!data.candidates || !data.candidates[0] || !data.candidates[0].content) {
			throw new Error('Invalid response format from Gemini API');
		}

		const generatedText = data.candidates[0].content.parts[0].text;

		// Determine mood from response for the frontend
		const determineMood = (text) => {
			const lowerText = text.toLowerCase();
			if (lowerText.includes('excited') || lowerText.includes('woof') || lowerText.includes('*tail wagging*') || lowerText.includes('*excited')) {
				return 'excited';
			}
			if (lowerText.includes('curious') || lowerText.includes('*tilts head*') || lowerText.includes('*sniff*') || lowerText.includes('*curiously*')) {
				return 'curious';
			}
			if (lowerText.includes('proud') || lowerText.includes('amazing') || lowerText.includes('*proud*') || lowerText.includes('*proudly*')) {
				return 'proud';
			}
			if (lowerText.includes('playful') || lowerText.includes('*spins*') || lowerText.includes('*runs*') || lowerText.includes('*bouncing*')) {
				return 'playful';
			}
			if (lowerText.includes('sad') || lowerText.includes('*whimpers*') || lowerText.includes('sorry')) {
				return 'sad';
			}
			return 'happy';
		};

		// Return the response with mood information
		return res.status(200).json({
			message: generatedText,
			mood: determineMood(generatedText)
		});
	} catch (error) {
		console.error('Error in Gemini API request:', error);
		return res.status(500).json({
			error: 'Failed to process request',
			details: error.message
		});
	}
}