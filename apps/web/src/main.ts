import '@fontsource-variable/noto-sans'
import '@lichess-org/chessground/assets/chessground.base.css'
import '@lichess-org/chessground/assets/chessground.brown.css'
import '@lichess-org/chessground/assets/chessground.cburnett.css'
import './app.css'
import './shell/prefs.svelte'
import { mount } from 'svelte'
import App from './shell/App.svelte'

mount(App, { target: document.getElementById('app')! })
