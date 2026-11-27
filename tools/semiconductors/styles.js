// Semiconductors Tool: the stylesheet link each Mode's root carries (every rule in
// semiconductors.css is scoped to .sc-tool).

import { h } from '../../framework/v1/ui-kit.js';

export const toolStyles = () => h('link', { rel: 'stylesheet', href: new URL('./semiconductors.css', import.meta.url).href });
