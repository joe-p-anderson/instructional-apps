// Diodes Tool: the stylesheet link each Mode's root carries (every rule in diodes.css is scoped
// to .dd-tool).

import { h } from '../../framework/v1/ui-kit.js';

export const toolStyles = () => h('link', { rel: 'stylesheet', href: new URL('./diodes.css', import.meta.url).href });
