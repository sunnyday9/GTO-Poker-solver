import {mkdirSync,writeFileSync,existsSync,readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {Deal,HoldemState} from '../../src/solver/holdem';
import {card} from '../../src/solver/cards';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite reproduction');mkdirSync(out,{recursive:true});
const fixture={config:{stacks:[6,6,6,100,100],button:2,smallBlind:1,bigBlind:2,ante:0,betSizes:[.5,1],maxAggressions:null},holes:[['As','Kd'],['Ah','Ks'],['Ad','Kh'],['2s','3s'],['4s','5s']],board:['Qc','Jc','Tc','4h','5h'],actions:['r:6','call','call','fold','fold'],independentlyExpected:[7,7,7,99,98]};
let state=HoldemState.initial(fixture.config,new Deal(fixture.holes.map(h=>h.map(card)),fixture.board.map(card),false));const actions=[];
for(const action of fixture.actions){actions.push({actor:state.player,action});state=state.child(action);}
const settlement=state.settle(),result={fixture,actions,committed:state.data.committed,folded:state.data.folded,local:settlement,expectedMatches:JSON.stringify(settlement.stacks)===JSON.stringify(fixture.independentlyExpected),sourceSha256:createHash('sha256').update(readFileSync('src/solver/holdem.ts')).digest('hex')};writeFileSync(join(out,'reproduction.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
