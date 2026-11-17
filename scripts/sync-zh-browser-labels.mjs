// Keep existing UI automation selectors in sync with the editorial label changes.
import ts from 'typescript';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
const labels=JSON.parse(readFileSync('output/localization/updated-label-map.json','utf8')),changed=[];
for(const name of readdirSync('scripts').filter(n=>/^check-.*\.mjs$/.test(n)&&n!=='check-zh-editorial.mjs')){
 const file='scripts/'+name,source=readFileSync(file,'utf8'),ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true),patches=[];
 const visit=node=>{if(ts.isStringLiteral(node)&&labels[node.text]!==undefined){const quote=node.getText(ast)[0],next=quote+labels[node.text].replaceAll('\\','\\\\').replaceAll(quote,'\\'+quote)+quote;patches.push({start:node.getStart(ast),end:node.end,text:next});}else ts.forEachChild(node,visit);};visit(ast);
 if(patches.length){let updated=source;for(const p of patches.sort((a,b)=>b.start-a.start))updated=updated.slice(0,p.start)+p.text+updated.slice(p.end);writeFileSync(file,updated);changed.push({file,literals:patches.length});}
}
writeFileSync('output/localization/browser-label-sync.json',JSON.stringify(changed,null,2));console.log(JSON.stringify(changed));
