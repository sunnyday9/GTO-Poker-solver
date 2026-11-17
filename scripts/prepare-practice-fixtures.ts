import {writeFileSync} from 'node:fs';
import {start,defaults} from '../src/practice/session';
import {Random} from '../src/solver/game';
const fixtures=[6,9].map(seats=>start({...defaults(seats as 6|9),stacks:Array(seats).fill(1),ante:5},new Random(52),44));
writeFileSync('output/playwright/practice-posts-fixtures.json',JSON.stringify(fixtures));console.log(fixtures.map(s=>({seats:s.setup.seats,stacks:s.stacks,finishes:s.finishes})));
