import { createRoot } from 'react-dom/client';
import { StrictMode } from 'react';
import { SolverWorkspace } from '../../src/ui/SolverWorkspace';
import { SMALL_FORM } from '../../src/ui/solve-conditions';

createRoot(document.getElementById('root')!).render(<StrictMode><SolverWorkspace initialForm={{ ...SMALL_FORM, iterations: '100', targetPercent: '0' }}/></StrictMode>);
