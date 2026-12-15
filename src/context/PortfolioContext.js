// src/context/PortfolioContext.js
import { createContext, useState, useRef, useEffect, useContext, useCallback } from 'react';
import { track } from '@vercel/analytics';
import geminiServiceInstance from '../services/GeminiService';
import { getMotionCapability, LIQUID_EXIT_MS } from '../hooks/useMotionCapability';

// Page sections, top to bottom. `label` is what the top nav shows.
export const SECTIONS = [
	{ id: 'intro', label: 'About' },
	{ id: 'projects', label: 'Projects' },
	{ id: 'experience', label: 'Experience' },
	{ id: 'skills', label: 'Skills' },
	{ id: 'outreach-builds', label: 'Outreach' },
	{ id: 'vr-projects', label: 'VR' },
	{ id: 'interests', label: 'Interests' },
	{ id: 'contact', label: 'Contact' },
];

// Page scroll position that puts a section at the top (minus its scroll-margin for the
// nav), from offsetTop so transforms on its ancestors don't skew it.
const sectionTop = (el) => {
	let y = 0;
	for (let n = el; n; n = n.offsetParent) y += n.offsetTop;
	return Math.max(0, y - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0));
};

// Create context
const PortfolioContext = createContext();

// Create custom hook for using the context
export const usePortfolio = () => useContext(PortfolioContext);

export const PortfolioProvider = ({ children }) => {
	// Read initial section from URL hash (e.g. /#projects)
	const getInitialSection = () => {
		const hash = window.location.hash.replace('#', '');
		return SECTIONS.some((s) => s.id === hash) ? hash : 'intro';
	};

	// Section state
	const [activeSection, setActiveSection] = useState(getInitialSection);
	const [isAnimating, setIsAnimating] = useState(false);
	const [selectedProject, setSelectedProject] = useState(null);
	// The optional 3D world ("Explore 3D"); /#world opens it directly
	const [worldOpen, setWorldOpen] = useState(() => window.location.hash === '#world');
	const [selectedVRProject, setSelectedVRProject] = useState(null);

	// Chat assistant state
	const [showAssistant, setShowAssistant] = useState(false);
	const [minimized, setMinimized] = useState(false);
	const [userMessage, setUserMessage] = useState('');
	const [chatMessages, setChatMessages] = useState([
		{
			id: 0,
			sender: 'bot',
			message: "Woof! Hi there! I'm Fido! 🐕 *tail wagging intensifies* I'm so excited to help you learn about my amazing human Shreyas! Ask me anything about his projects, skills, or experience! *happy panting*",
			isGeminiResponse: true,
			timestamp: new Date().toISOString(),
			mood: 'excited'
		}
	]);
	const [isTyping, setIsTyping] = useState(false);
	const [isProcessing, setIsProcessing] = useState(false);
	const [hasScrolledToBottom, setHasScrolledToBottom] = useState(true);
	const [shouldScrollToBottom, setShouldScrollToBottom] = useState(true);
	const [showNewMessageIndicator, setShowNewMessageIndicator] = useState(false);
	const [chatResetKey, setChatResetKey] = useState(0);

	// Contact form state
	const [contactForm, setContactForm] = useState({
		name: '',
		email: '',
		message: ''
	});

	// Refs
	const messagesEndRef = useRef(null);
	const messagesContainerRef = useRef(null);
	const userScrolledRef = useRef(false);
	const mousePosition = useRef({ x: 0, y: 0 });

	// Set by SectionStage while scene mode is on; returns a cleanup that unregisters it.
	const stageNav = useRef(null);
	const registerStageNav = useCallback((fn) => {
		stageNav.current = fn;
		return () => { if (stageNav.current === fn) stageNav.current = null; };
	}, []);

	// Navigate to a section of the single-page layout. Short hops scroll smoothly. Long
	// jumps on capable desktops happen under the liquid transition: it pours over the page,
	// the page jumps while covered, then it drains away. Reduced motion jumps instantly.
	const changeSection = (section) => {
		// Scene mode (SectionStage) owns navigation, the URL and the active section.
		if (stageNav.current) {
			if (stageNav.current(section)) track('section_viewed', { section });
			return;
		}
		const el = document.getElementById(section);
		if (!el || isAnimating) return;
		window.history.pushState(null, '', `#${section}`);
		track('section_viewed', { section });

		const { reduced, rich } = getMotionCapability();
		const distance = Math.abs(sectionTop(el) - window.scrollY);
		if (rich && distance > window.innerHeight * 1.5) {
			setIsAnimating(true);
			setTimeout(() => {
				// Measured from layout, not getBoundingClientRect: the liquid's sag stretches
				// <main> at this moment, which would overshoot by ~4% of the page height.
				window.scrollTo({ top: sectionTop(el), behavior: 'instant' });
				setActiveSection(section);
				setIsAnimating(false);
			}, LIQUID_EXIT_MS);
		} else {
			window.scrollTo({ top: sectionTop(el), behavior: reduced ? 'auto' : 'smooth' });
			setActiveSection(section);
		}
	};

	// Handle chat messages with dog personality
	const handleSendMessage = async (messageOverride = null) => {
		const msgToSend = messageOverride !== null ? messageOverride.trim() : userMessage.trim();
		if (!msgToSend || isProcessing) return;

		setShouldScrollToBottom(true);
		setShowNewMessageIndicator(false);
		setUserMessage('');

		setChatMessages(prev => [...prev, {
			id: prev.length,
			sender: 'user',
			message: msgToSend,
			timestamp: new Date().toISOString()
		}]);

		setIsTyping(true);
		setIsProcessing(true);

		try {
			const { response, shouldNavigate, targetSection, mood } =
				await geminiServiceInstance.generateResponse(msgToSend);

			if (shouldNavigate && targetSection) {
				setTimeout(() => changeSection(targetSection), 500);
			}

			setChatMessages(prev => [...prev, {
				id: prev.length,
				sender: 'bot',
				message: response,
				mood: mood || 'happy',
				isGeminiResponse: true,
				timestamp: new Date().toISOString()
			}]);
		} catch (error) {
			console.error('Error processing message:', error);
			setChatMessages(prev => [...prev, {
				id: prev.length,
				sender: 'bot',
				message: "*whimpers softly* 🐕 Sorry, I'm having trouble understanding right now... Could you try asking again? *hopeful tail wag*",
				mood: 'sad',
				isGeminiResponse: false,
				timestamp: new Date().toISOString()
			}]);
		} finally {
			setIsTyping(false);
			setIsProcessing(false);
		}
	};

	// Handle key down for chat input
	const handleKeyPress = (e) => {
		if (e.key === 'Enter' && !e.shiftKey) {
			e.preventDefault();
			handleSendMessage();
		}
	};

	// Handle contact form changes
	const handleContactChange = (e) => {
		const { name, value } = e.target;
		setContactForm({
			...contactForm,
			[name]: value
		});
	};

	// Handle contact form submission
	const handleContactSubmit = () => {
		// In a real app, you would submit to a backend here
		console.log('Contact form submitted:', contactForm);
		alert('Thanks for reaching out! Shreyas will get back to you soon.');
		setContactForm({ name: '', email: '', message: '' });
	};

	// Scroll only the chat's own message list. (scrollIntoView would also scroll the page,
	// which now scrolls, yanking the reader away from what they were reading.)
	const scrollChatToEnd = () => {
		const list = messagesContainerRef.current;
		if (list) list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' });
	};

	// Check if we should scroll to bottom when new messages arrive
	useEffect(() => {
		// If user hasn't scrolled up, scroll to bottom automatically
		if (shouldScrollToBottom && messagesEndRef.current) {
			const list = messagesContainerRef.current;
			if (list) list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' });
		} else if (!shouldScrollToBottom && !isTyping) {
			// Show new message indicator
			setShowNewMessageIndicator(true);
		}
	}, [chatMessages, shouldScrollToBottom, isTyping]);

	// Reset userScrolled when user scrolls to bottom manually
	useEffect(() => {
		if (hasScrolledToBottom) {
			userScrolledRef.current = false;
			setShouldScrollToBottom(true);
			setShowNewMessageIndicator(false);
		}
	}, [hasScrolledToBottom]);

	// Handle scroll events to enable "new message" indicator
	const handleScroll = () => {
		if (messagesContainerRef.current) {
			const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
			const isAtBottom = scrollHeight - scrollTop - clientHeight < 50;

			// Update scroll position state
			setHasScrolledToBottom(isAtBottom);

			// If user scrolls up, mark as user-initiated scroll
			if (!isAtBottom && !userScrolledRef.current) {
				userScrolledRef.current = true;
				setShouldScrollToBottom(false);
			}
		}
	};

	// Scroll to bottom manually
	const scrollToBottom = () => {
		if (messagesEndRef.current) {
			scrollChatToEnd();
			setShouldScrollToBottom(true);
			userScrolledRef.current = false;
			setShowNewMessageIndicator(false);
		}
	};

	// Format timestamp for display
	const formatTimestamp = (timestamp) => {
		try {
			return new Date(timestamp).toLocaleTimeString([], {
				hour: '2-digit',
				minute: '2-digit'
			});
		} catch (e) {
			return '';
		}
	};

	// Clear chat history with dog personality
	const clearChatHistory = () => {
		if (window.confirm("Are you sure you want to clear our conversation? 🐕 I'll miss our chat!")) {
			setChatMessages([
				{
					id: 0,
					sender: 'bot',
					message: "Woof! Hi there! I'm Fido! 🐕 *tail wagging intensifies* I'm so excited to help you learn about my amazing human Shreyas! Ask me anything about his projects, skills, or experience! *happy panting*",
					isGeminiResponse: true,
					timestamp: new Date().toISOString(),
					mood: 'excited'
				}
			]);
			setShouldScrollToBottom(true);
			setChatResetKey(k => k + 1);
			setShowNewMessageIndicator(false);
		}
	};

	// Context value
	const contextValue = {
		// Section state
		activeSection,
		setActiveSection,
		isAnimating,
		selectedProject,
		setSelectedProject,
		selectedVRProject,
		setSelectedVRProject,
		changeSection,
		registerStageNav,
		worldOpen,
		setWorldOpen,

		// Chat state
		showAssistant,
		setShowAssistant,
		minimized,
		setMinimized,
		userMessage,
		setUserMessage,
		chatMessages,
		isTyping,
		isProcessing,
		showNewMessageIndicator,
		chatResetKey,

		// Chat functions
		handleSendMessage,
		handleKeyPress,
		handleScroll,
		scrollToBottom,
		formatTimestamp,
		clearChatHistory,

		// Contact state
		contactForm,
		handleContactChange,
		handleContactSubmit,

		// Refs
		messagesEndRef,
		messagesContainerRef,
		mousePosition
	};

	return (
		<PortfolioContext.Provider value={contextValue}>
			{children}
		</PortfolioContext.Provider>
	);
};

export default PortfolioContext;