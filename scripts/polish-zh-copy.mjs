// Source-only editorial tool. Never imported by the application.
import ts from 'typescript';
import {readFileSync,writeFileSync,readdirSync,mkdirSync} from 'node:fs';
import path from 'node:path';
const edits=JSON.parse(readFileSync(process.argv.find(a=>a.endsWith('.json'))??'.scratch/tutorial-improvements/zh-copy-edits.json','utf8'));
const files=dir=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.join(dir,e.name)):/\.tsx?$/.test(e.name)?[path.join(dir,e.name)]:[]);
const inventory=[],changed=[];
for(const file of [...files('src/tutorial'),...files('src/ui')]){
 if(file.endsWith('frozen-polarized.ts'))continue;
 const source=readFileSync(file,'utf8'),ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true),patches=[];
 const visit=node=>{
  if(ts.isStringLiteralLike(node)||[ts.SyntaxKind.TemplateHead,ts.SyntaxKind.TemplateMiddle,ts.SyntaxKind.TemplateTail].includes(node.kind)){
   const raw=node.getText(ast);if(!/[\u3400-\u9fff]/.test(raw))return;
   // Keep legacy glossary search aliases, adding new wording separately in glossary.ts.
   let alias=false;for(let p=node.parent;p;p=p.parent)if(ts.isPropertyAssignment(p)&&(ts.isStringLiteral(p.name)?p.name.text:p.name.getText(ast))==='aliases')alias=true;
   if(alias)return;
   inventory.push({file,line:ast.getLineAndCharacterOfPosition(node.getStart(ast)).line+1,text:node.text});
   let next=raw;const exact=edits.exact[node.text];
   if(exact!==undefined&&ts.isStringLiteralLike(node))next=raw[0]+exact.replaceAll('\\','\\\\').replaceAll(raw[0],'\\'+raw[0])+raw.at(-1);
   else for(const [from,to]of edits.phrases)next=next.replaceAll(from,to);
   if(process.argv.includes('--apply')&&next!==raw)patches.push({start:node.getStart(ast),end:node.end,text:next});return;
  }ts.forEachChild(node,visit);
 };visit(ast);
 if(patches.length){let updated=source;for(const patch of patches.sort((a,b)=>b.start-a.start))updated=updated.slice(0,patch.start)+patch.text+updated.slice(patch.end);writeFileSync(file,updated);changed.push({file,literals:patches.length});}
}
mkdirSync('output/localization',{recursive:true});
writeFileSync('output/localization/zh-copy-inventory.json',JSON.stringify(inventory,null,2));
writeFileSync('output/localization/zh-copy-changes.json',JSON.stringify(changed,null,2));
console.log(JSON.stringify({scannedChineseLiterals:inventory.length,filesChanged:changed.length,literalsChanged:changed.reduce((n,f)=>n+f.literals,0)}));
