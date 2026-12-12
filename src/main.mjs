import {initialLanguage,setLanguage,localize} from './i18n/index.mjs';
import {fitBrowser} from "./ui/viewport.mjs";

import {mountGame} from './app.mjs';
import {makeScene} from './render/scene.mjs';
setLanguage(initialLanguage(window));
localize(document);
fitBrowser(window,document.documentElement);
mountGame(makeScene);
window.dispatchEvent(new Event('porch:boot'));
