// Page frames (T-300): a page holding the block that marks where each page goes is a frame, which
// other pages are shown in. What the editor, which draws the block, and the server, which marks the
// page as a frame at each save, agree on.

/** The block's ID, its name in saved pages (a page component's `uuid`). */
export const FRAME_PAGE_ID = '7d1f4c0e-52a9-4b3d-8f16-c9a0e7b25d34'

// How the block is written in a page's stored JSON. Text can't hold it: JSON escapes its quotes.
const BLOCK = `"type":"${FRAME_PAGE_ID}"`

/** How many places for a page a page's content holds, as it's stored: one makes it a frame. */
export const framePagesIn = (contentJson: string): number => contentJson.split(BLOCK).length - 1

/**
 * The most bytes a frame's content may have. It's in every answer that shows it, read from the
 * database, which costs about 10 ms of Cloudflare's CPU a megabyte (T-306): a page's whole allowance.
 */
export const MAX_FRAME_BYTES = 100_000
