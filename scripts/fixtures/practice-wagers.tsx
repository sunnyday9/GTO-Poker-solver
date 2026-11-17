import { createRoot } from 'react-dom/client';
import { PracticeWorkspace } from '../../src/ui/PracticeWorkspace';
import { useLocale } from '../../src/ui/i18n';
import '../../src/ui/tokens.css';
import '../../src/ui/styles.css';
import { act, current, defaults, PRACTICE_KEY, start, stateOf } from '../../src/practice/session';
import { Random } from '../../src/solver/game';

// Authored display fixture, not a trained policy or strategy-quality reference.
if (new URLSearchParams(location.search).has('history')) {
  let session = start({ ...defaults(), hero: 3 }, new Random(17), 41);
  while (stateOf(current(session)).player >= 0) {
    const state = stateOf(current(session));
    const actions = state.actions();
    session = act(session, state.callCost ? 'call' : 'check', state.player === 3 ? undefined : {
      engine: 'outcome-cfr-abstract-v1', objective: 'icm', episodes: 0, passes: 0, elapsedMs: 0,
      fallback: 1, rootVisits: 0, quality: 'unmeasured', supplied: true,
      distribution: actions.map(id => ({ id, frequency: 1 / actions.length })),
    });
  }
  localStorage.setItem(PRACTICE_KEY, JSON.stringify(session));
}

function Fixture() {
  const { toggleLocale } = useLocale();
  return <><button onClick={toggleLocale}>Change language</button><PracticeWorkspace active/></>;
}
createRoot(document.getElementById('root')!).render(<Fixture/>);
