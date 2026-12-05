/* ==========================================================================
 * Schémas des guides : dessinés à la main, SEULEMENT quand le plan est sûr.
 *   safari-frlg-* : Parc Safari de Rouge Feu / Vert Feuille. Les trois
 *   sorties du Centre (nord, ouest, est) se voient sur la vue d'ensemble de
 *   Poképédia ; taux par zone : PokéAPI = Poképédia. Les passages entre
 *   zones extérieures ne sont pas dessinés (pas vérifiés).
 * ========================================================================== */

interface Box { x: number; y: number; title: string; lines: [string, boolean][] }

function Zone({ b }: { b: Box }) {
  const h = 30 + b.lines.length * 17;
  return (
    <g>
      <rect x={b.x} y={b.y} width={104} height={h} rx={10} class="gs-box" />
      <text x={b.x + 52} y={b.y + 19} class="gs-title">{b.title}</text>
      {b.lines.map(([t, strong], i) => <text x={b.x + 52} y={b.y + 38 + i * 17} class={strong ? 'gs-line gs-strong' : 'gs-line'}>{t}</text>)}
    </g>
  );
}

function Safari({ rf }: { rf: boolean }) {
  const bug = rf ? 'Insécateur' : 'Scarabrute';
  const north: Box = { x: 128, y: 6, title: 'Zone nord', lines: [['Leveinard 4 %', true], ['Tauros 1 %', false]] };
  const west: Box = { x: 4, y: 104, title: 'Zone ouest', lines: [['Tauros 4 %', true], ['Kangourex 1 %', false], ['cabane : CS Surf', false]] };
  const centre: Box = { x: 128, y: 104, title: 'Centre', lines: [[`${bug} 4 %`, true], ['Leveinard 1 %', false]] };
  const east: Box = { x: 252, y: 104, title: 'Zone est', lines: [['Kangourex 4 %', true], [`${bug} 1 %`, false]] };
  return (
    <svg viewBox="0 0 360 250" class="guide-schema" role="img"
      aria-label={`Parc Safari : depuis l’entrée, le Centre (${bug} 4 %) ; sortie nord : Leveinard 4 % ; sortie ouest : Tauros 4 % ; sortie est : Kangourex 4 %.`}>
      {/* Sorties du Centre */}
      <path d="M180 104 V70" class="gs-link" />
      <path d="M128 130 H108" class="gs-link" />
      <path d="M232 130 H252" class="gs-link" />
      <path d="M180 220 V168" class="gs-link" />
      <Zone b={north} /><Zone b={west} /><Zone b={centre} /><Zone b={east} />
      <rect x={140} y={212} width={80} height={32} rx={8} class="gs-entry" />
      <text x={180} y={233} class="gs-title gs-entry-t">Entrée</text>
    </svg>
  );
}

export function GuideSchema({ id }: { id: string }) {
  if (id === 'safari-frlg-rf' || id === 'safari-frlg-vf') return <figure class="guide-shot"><Safari rf={id === 'safari-frlg-rf'} /><figcaption>Schéma : quelle sortie du Centre prendre pour chaque rare (4 % = sa zone).</figcaption></figure>;
  return null;
}
