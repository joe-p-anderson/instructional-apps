// Gaussian Statistics Tool: its stylesheet, linked inside each Mode's root so any page that
// mounts the Tool is styled.
import { h } from '../../framework/v1/ui-kit.js';

export const toolStyles = () => h('link', { rel: 'stylesheet', href: new URL('./gaussian-stats.css', import.meta.url).href });
