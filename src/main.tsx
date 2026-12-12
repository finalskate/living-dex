import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import '@fontsource/nunito/500.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import './styles/tokens.css';
import './styles/app.css';
import { App } from './app';
import { loadSave } from './core/store';

// Nouvelle version : cherchée à l'ouverture, mais aussi quand l'appli revient au
// premier plan (téléphone : elle reste souvent en arrière-plan) et toutes les heures.
registerSW({
  immediate: true,
  onRegisteredSW(_url, reg) {
    if (!reg) return;
    const check = () => { if (navigator.onLine) reg.update().catch(() => {}); };
    setInterval(check, 3600e3);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
  }
});

loadSave().then(({ data }) => {
  render(<App initial={data} />, document.getElementById('root')!);
});
