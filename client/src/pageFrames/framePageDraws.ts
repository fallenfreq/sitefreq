import type { Component, InjectionKey } from 'vue'

/** What `frame-page` draws, where it sits: the page, in the app's frame; a box saying where it goes, in
 * the editor; nothing where it's null or not given, so a frame shown as a page has a gap there. */
export const framePageDraws: InjectionKey<Component | null> = Symbol('framePageDraws')
