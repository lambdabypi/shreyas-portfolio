// src/components/layout/pageScroll.js
// How far "down the page" the visitor is, for the background's star parallax. In the
// normal flowing page that is window.scrollY. In scene mode (SectionStage) the window
// never scrolls, so the stage reports a virtual position: the total scrolled inside
// scenes, carried over unchanged when one scene replaces another.
let stageScroll = null;

export const setStageScroll = (value) => { stageScroll = value; };
export const getPageScroll = () => (stageScroll === null ? window.scrollY : stageScroll);
