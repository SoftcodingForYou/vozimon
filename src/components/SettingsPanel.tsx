import { useState } from 'react';
import type { Settings } from '../game/save';
import { Menu, LAYER, KeyHint, A, Bb, type Opt } from './ui';
import { KeyBindingsPanel } from './KeyBindingsPanel';
import { ConfirmDialog } from './ConfirmDialog';
import { canListen, listenStatus, prepareListening } from '../system/listen';
import { SpeechCheck, STATUS_TEXT, useListenCheck } from './SpeechCheck';

interface Props {
  settings: Settings;
  onChange: (s: Settings) => void;
  onClose: () => void;
  layer?: number;
}

type Page = 'main' | 'screen' | 'sound' | 'reading' | 'experimental';
const TITLES: Record<Page, string> = {
  main: 'Ajustes',
  screen: 'Pantalla',
  sound: 'Sonido',
  reading: 'Ejercicio de lectura',
  experimental: 'Experimental',
};
/** An option and what choosing it does. */
type Item = Opt & { act: () => void };

const yesNo = (on: boolean) => (on ? 'Sí' : 'No');

function toggleFullscreen() {
  const doc = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void };
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  if (document.fullscreenElement || doc.webkitFullscreenElement) {
    (document.exitFullscreen?.() ?? doc.webkitExitFullscreen?.()) as unknown;
  } else {
    (el.requestFullscreen?.() ?? el.webkitRequestFullscreen?.()) as unknown;
  }
}

/**
 * Ajustes: the microphone first (the game depends on it), then categories with their own pages:
 * Pantalla (letters, capitals, full screen), Sonido (music, sounds), Ejercicio de lectura (reading
 * aloud) and Experimental (features still being tried out: playing by voice, choosing the keys).
 */
export function SettingsPanel({ settings, onChange, onClose, layer = LAYER.dialog }: Props) {
  const [page, setPage] = useState<Page>('main');
  const [mainStart, setMainStart] = useState(0); // back from a category: it stays chosen
  const [keysOpen, setKeysOpen] = useState(false);
  const [ask, setAsk] = useState<'reading' | 'voice' | null>(null); // a grown-up decides about the microphone
  const [micOpen, setMicOpen] = useState(false);
  const [preparing, setPreparing] = useState<Promise<unknown> | undefined>();
  const [check] = useListenCheck(!micOpen); // checked again when the check panel closes
  const status = check ? listenStatus(check) : null;
  const micMissing = (settings.reading || settings.voice) && status !== null && status !== 'ok'; // red: a grown-up has to look at it

  const openCheck = (pending?: Promise<unknown>) => {
    setPreparing(pending);
    setMicOpen(true);
  };
  const backToMain = () => setPage('main');
  const back: Item = { label: 'Volver', act: backToMain };

  const pages: Record<Page, Item[]> = {
    main: [
      {
        label: `Micrófono: ${status ? STATUS_TEXT[status] : '…'}`,
        sub: 'Comprobar que puede escuchar',
        className: micMissing ? 'mic-need' : undefined,
        act: () => openCheck(),
      },
      { label: TITLES.screen, act: () => setPage('screen') },
      { label: TITLES.sound, act: () => setPage('sound') },
      { label: TITLES.reading, act: () => setPage('reading') },
      {
        label: TITLES.experimental,
        after: <> <span className="opt-warn">(podría no funcionar)</span></>,
        act: () => setPage('experimental'),
      },
      { label: 'Volver', act: onClose },
    ],
    screen: [
      {
        label: `Letra: ${settings.font === 'pixel' ? 'Píxel' : 'Fina'}`,
        sub: settings.font === 'pixel' ? 'Letra de videojuego antiguo' : 'Letra clara para aprender a leer',
        act: () => onChange({ ...settings, font: settings.font === 'pixel' ? 'fine' : 'pixel' }),
      },
      {
        label: `Mayúsculas: ${yesNo(settings.upper)}`,
        sub: settings.upper ? 'TODO EN MAYÚSCULAS' : 'Mayúsculas y minúsculas',
        act: () => onChange({ ...settings, upper: !settings.upper }),
      },
      { label: 'Pantalla completa', act: toggleFullscreen },
      back,
    ],
    sound: [
      { label: `Música: ${yesNo(settings.music)}`, act: () => onChange({ ...settings, music: !settings.music }) },
      { label: `Sonidos: ${yesNo(settings.sound)}`, act: () => onChange({ ...settings, sound: !settings.sound }) },
      back,
    ],
    reading: [
      {
        label: `Leer en voz alta: ${yesNo(settings.reading)}`,
        sub: 'Leer los nombres al micrófono',
        act: () => (settings.reading ? onChange({ ...settings, reading: false }) : setAsk('reading')),
      },
      back,
    ],
    experimental: [
      {
        label: `Jugar con la voz: ${yesNo(settings.voice)}`,
        sub: 'Decir «atacar», «mapa» o un nombre',
        act: () => (settings.voice ? onChange({ ...settings, voice: false }) : setAsk('voice')),
      },
      { label: 'Teclas', sub: 'Elige qué tecla hace cada cosa', act: () => setKeysOpen(true) },
      back,
    ],
  };
  const items = pages[page];

  const askText =
    ask === 'reading'
      ? canListen()
        ? 'Para adultos: el navegador escucha la voz para comprobar la lectura (a veces la envía a Google o Apple). ¿Activar el micrófono?'
        : 'Para adultos: este navegador no puede escuchar. Un adulto confirmará la lectura con ✓. ¿Activar?'
      : canListen()
        ? 'Para adultos: el micrófono escucha todo el rato mientras se juega, para entender «atacar», «mapa» o el nombre de un Vozimón (sin la voz en español instalada, el navegador la envía a Google o Apple). ¿Activar?'
        : 'Para adultos: este navegador no puede escuchar, pero los botones seguirán funcionando como siempre. ¿Activar?';

  return (
    <div className="dialog-backdrop">
      <div className="panel dialog settings">
        <p className="dialog-title">{TITLES[page]}</p>
        <Menu
          key={page}
          scroll
          options={items}
          initial={page === 'main' ? mainStart : 0}
          layer={layer}
          active={!keysOpen && !ask && !micOpen}
          onBack={page === 'main' ? onClose : backToMain}
          onSelect={(i) => {
            if (page === 'main') setMainStart(i);
            items[i]?.act();
          }}
        />
        <KeyHint>
          <A /> Cambiar &nbsp; <Bb /> Volver
        </KeyHint>
      </div>
      {ask && (
        <ConfirmDialog
          text={askText}
          yes="Activar"
          layer={layer + 5}
          onAnswer={(yes) => {
            const what = ask;
            setAsk(null);
            if (!yes) return;
            onChange(what === 'reading' ? { ...settings, reading: true } : { ...settings, voice: true });
            if (!canListen()) return;
            // asks for the microphone now, while the grown-up is here, and shows whether everything is ready
            openCheck(prepareListening());
          }}
        />
      )}
      {micOpen && <SpeechCheck layer={layer + 5} pending={preparing} onClose={() => setMicOpen(false)} />}
      {keysOpen && <KeyBindingsPanel keys={settings.keys} onChange={(keys) => onChange({ ...settings, keys })} onClose={() => setKeysOpen(false)} />}
    </div>
  );
}
