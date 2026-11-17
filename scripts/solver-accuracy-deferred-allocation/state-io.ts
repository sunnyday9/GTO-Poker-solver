import {createHash} from 'node:crypto';
import {createWriteStream} from 'node:fs';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {createGzip} from 'node:zlib';
import {join} from 'node:path';
import type {TrainingProfile} from './profile';
/** Stream archived state and fingerprints without cloning million-key maps.
 * Lookup reconstruction needs the numeric file; menu state stays separately
 * archived and hash-bound. Neither packet resumes the sampler or clock. */
export function strategyFingerprint(p:TrainingProfile){const t=p.trainer,h=createHash('sha256');h.update(JSON.stringify({schema:'research.allocation-strategy-stream.v1',representation:p.representation,allocation:p.allocation,maxNodes:t.maxNodes,exploration:t.exploration,rngState:t.rng.state,episodes:t.episodes}));h.update('\nN\n');for(const[k,n]of t.nodes)h.update(JSON.stringify([k,n.actions,n.regrets,n.sums,n.visits])+'\n');return h.digest('hex');}
export function menuFingerprint(p:TrainingProfile){const h=createHash('sha256');h.update(JSON.stringify({schema:'research.allocation-menu-stream.v1',maximum:p.menus.maximum,allocation:p.allocation}));for(const[k,v]of p.menus.rows)h.update('\n'+JSON.stringify([k,v]));return h.digest('hex');}
export async function writeState(p:TrainingProfile,directory:string){const t=p.trainer;function* numeric(){yield JSON.stringify({schema:'riverlab.outcome-checkpoint.v1',maxNodes:t.maxNodes,exploration:t.exploration,rngState:t.rng.state,episodes:t.episodes}).slice(0,-1)+',"nodes":[';let first=true;for(const entry of t.nodes){yield(first?'':',')+JSON.stringify(entry);first=false;}yield']}';}await pipeline(Readable.from(numeric()),createGzip(),createWriteStream(join(directory,'trainer-state.json.gz'),{flags:'wx'}));
 if(p.allocation==='deferred'){function* menus(){yield JSON.stringify({schema:'research.deferred-menus.v1',maximum:p.menus.maximum}).slice(0,-1)+',"rows":[';let first=true;for(const entry of p.menus.rows){yield(first?'':',')+JSON.stringify(entry);first=false;}yield']}';}await pipeline(Readable.from(menus()),createGzip(),createWriteStream(join(directory,'menu-state.json.gz'),{flags:'wx'}));}
}
