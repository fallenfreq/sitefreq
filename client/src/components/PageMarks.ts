// Marks where the frame's page goes (pageFrames/FrameOutlet.vue), with a comment before it and one after, which a page
// drawn ahead of time is cut at (`@sitefreq/api/drawingCut`): the frame is stored once, and each
// page's part on its own. Made with Vue's Comment nodes, as a template's comments are left out of a
// production build.
import { PAGE_END_MARK, PAGE_START_MARK } from '@sitefreq/api/drawingCut'
import { Comment, h, type FunctionalComponent } from 'vue'

const PageMarks: FunctionalComponent = (_props, { slots }) => [
	h(Comment, PAGE_START_MARK),
	slots['default']?.(),
	h(Comment, PAGE_END_MARK),
]

export default PageMarks
