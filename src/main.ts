import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-500-italic.css';
import '@fontsource/allura';
import './styles/installation.css';
import { palette } from './config/art';
import { mountExperience } from './ui/experience';

const root = document.documentElement.style;
root.setProperty('--space', palette.space);
root.setProperty('--ice', palette.ice);
root.setProperty('--star-white', palette.white);
root.setProperty('--aurora', palette.aurora);

const dispose = mountExperience();
if (import.meta.hot) import.meta.hot.dispose(dispose);
