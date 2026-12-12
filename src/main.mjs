import {fitBrowser} from "./ui/viewport.mjs";

import {mountGame} from './app.mjs';
import {makeScene} from './render/scene.mjs';
fitBrowser(window,document.documentElement);
mountGame(makeScene);
