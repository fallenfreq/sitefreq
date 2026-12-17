<template>
	<SfPageShell title="Glossary">
		<div class="sl-stack sf-gap-lg">
			<p>
				The words the docs use that a reader might not know, each defined once. The docs'
				own copy is docs/glossary.md, made from the same data.
			</p>
			<section v-for="group in groups" :key="group.kind" class="sl-stack sf-gap-md">
				<h2 class="sf-heading-2">{{ group.heading }}</h2>
				<dl class="sl-stack sf-gap-md">
					<div v-for="term in group.terms" :id="anchor(term.name)" :key="term.name">
						<dt class="sf-heading-3">{{ term.name }}</dt>
						<dd class="sl-stack sf-gap-2xs">
							<p>
								<template v-for="(part, index) in parts(term)" :key="index">
									<code v-if="index % 2" class="sf">{{ part }}</code>
									<template v-else>{{ part }}</template>
								</template>
							</p>
							<p v-if="term.more?.length || term.see?.length">
								<template v-if="term.more?.length">
									More:
									<template v-for="(item, index) in term.more" :key="index"
										><a class="sf" :href="hrefOf(item)">{{ labelOf(item) }}</a
										>{{ index < term.more.length - 1 ? '; ' : '. ' }}</template
									>
								</template>
								<template v-if="term.see?.length">
									See also:
									<template v-for="(name, index) in term.see" :key="name"
										><a class="sf" :href="`#${anchor(name)}`">{{ name }}</a
										>{{ index < term.see.length - 1 ? ', ' : '.' }}</template
									>
								</template>
							</p>
						</dd>
					</div>
				</dl>
			</section>
		</div>
	</SfPageShell>
</template>

<script setup lang="ts">
import SfPageShell from '#/components/ui/SfPageShell.vue'
// The docs' glossary as a page of the site, from the same data as docs/glossary.md
// (docs/README.md, "The glossary").
import { parseDoc, routeOf, sectionId } from '#/utils/docs'
import {
	definitionOf,
	GLOSSARY,
	TERM_KINDS,
	type More,
	type Term,
	type TermKind,
} from '@sitefreq/design-system/glossary'
import { slug } from 'github-slugger'
import { publicDocs } from 'virtual:public-docs'

const HEADINGS: Record<TermKind, string> = {
	spec: "The system's words",
	css: "CSS's words",
	'root-theme': "The root theme's words",
	editor: "The editor's words",
}
const REPOSITORY = 'https://github.com/fallenfreq/sitefreq/blob/main/'

const groups = TERM_KINDS.map((kind) => ({
	kind,
	heading: HEADINGS[kind],
	terms: GLOSSARY.filter((term) => term.kind === kind).sort((a, b) =>
		a.name.localeCompare(b.name),
	),
})).filter((group) => group.terms.length)

// A heading's id as GitHub makes one, so "See also" and the docs' links to a term work the same
// here as on docs/glossary.md.
const anchor = (name: string) => slug(name)

// The definition split at its backticks: odd parts are code.
const parts = (term: Term) => (definitionOf(term) ?? '').split('`')

// A public doc's section on the site (a section named by the doc's title is the doc); any other
// doc on GitHub, as the site shows maintainers' docs only to admins.
const PUBLIC = new Map(publicDocs.map(({ file, source }) => [file, parseDoc(source, file).title]))
function hrefOf(item: More) {
	if (!('doc' in item)) return item.url
	const file = item.doc.replace(/^docs\//, '')
	const title = PUBLIC.get(file)
	if (title === undefined) return REPOSITORY + item.doc
	return routeOf(file) + (item.section === title ? '' : '#' + sectionId(item.section))
}
const labelOf = (item: More) => ('doc' in item ? `${item.doc}, "${item.section}"` : item.title)
</script>
