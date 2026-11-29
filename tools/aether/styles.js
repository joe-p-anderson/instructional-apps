// Aether Tool: the stylesheet link each Mode's root carries (every rule in aether.css is scoped
// to .ae-tool).

import { h } from '../../framework/v1/ui-kit.js';

export const toolStyles = () => h('link', { rel: 'stylesheet', href: new URL('./aether.css', import.meta.url).href });
