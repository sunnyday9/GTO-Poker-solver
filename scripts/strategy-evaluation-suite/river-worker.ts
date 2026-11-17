import { heldOutPositions, developmentPositions } from '../independent-evaluation/fixtures';
import { compareRiver } from '../independent-evaluation/compare';
const [id, mode] = process.argv.slice(2);
const position = [...heldOutPositions, ...developmentPositions].find(position => position.id === id);
if (!position || !['smoke', 'full', 'development'].includes(mode)) throw new Error('Require pinned river case and explicit mode.');
console.log(JSON.stringify(compareRiver(position, { iterations: mode === 'full' ? 10000 : 200, perCaseMs: 59000 }, 'candidate')));
