# @sitefreq/tsconfig

The type settings for code built on the platform: the platform's own packages and a site build on
them, and add their own. Strict ([@tsconfig/strictest](https://github.com/tsconfig/bases)), with
`verbatimModuleSyntax`.

```jsonc
// tsconfig.app.json
{
	"extends": ["@vue/tsconfig/tsconfig.dom.json", "@sitefreq/tsconfig"],
}
```

A site's own config, or its folder's, adds its JavaScript version, its globals and how it
resolves: the browser's, Node's or Workers'.
