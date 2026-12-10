// src/components/sections/InterestsSection.js
import { GlassHeader } from '../ui/GlassComponents';
import InterestGrid from './InterestsGrid';

// Main Interests Section component
const InterestsSection = () => {

	return (
		<div className="w-full flex justify-center">
			<div className="w-full max-w-4xl bg-transparent backdrop-blur-lg rounded-lg shadow-lg flex flex-col border border-white/30">
				<GlassHeader title="Interests & Hobbies" />

				<div className="p-6">
					{/* Introduction */}
					<div className="mb-8">
						<p className="text-white mb-4">
							Beyond technology and professional endeavors, I enjoy exploring various interests that keep me balanced and inspired. Here's a glimpse into my personal world outside of work.
						</p>
					</div>

					{/* Timeline Experience */}
					<InterestGrid />
				</div>
			</div>
		</div>
	);
};

export default InterestsSection;