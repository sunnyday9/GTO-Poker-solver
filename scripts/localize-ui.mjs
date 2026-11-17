import ts from 'typescript';
import {readFileSync,writeFileSync,readdirSync,mkdirSync} from 'node:fs';
const keys=new Set();
const id=name=>ts.factory.createIdentifier(name);
const call=(name,value)=>ts.factory.createCallExpression(id(name),undefined,[value]);
for(const name of readdirSync('src/ui').filter(n=>n.endsWith('.tsx'))){
  const path=`src/ui/${name}`,input=readFileSync(path,'utf8');
  if(input.includes("{ tr, d } from './i18n'"))continue;
  const source=ts.createSourceFile(path,input,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
  const result=ts.transform(source,[context=>{
    const visit=node=>{
      if(ts.isJsxText(node)&&node.text.trim()){
        const text=node.text.replace(/\s+/g,' ');keys.add(text.trim());
        return ts.factory.createJsxExpression(undefined,call('tr',ts.factory.createStringLiteral(text)));
      }
      if(ts.isJsxAttribute(node)&&['aria-label','aria-valuetext','title','placeholder','alt'].includes(node.name.getText(source))&&node.initializer){
        const initializer=node.initializer;
        if(ts.isStringLiteral(initializer)){keys.add(initializer.text);return ts.factory.updateJsxAttribute(node,node.name,ts.factory.createJsxExpression(undefined,call('tr',initializer)));}
        if(ts.isJsxExpression(initializer)&&initializer.expression)return ts.factory.updateJsxAttribute(node,node.name,ts.factory.createJsxExpression(undefined,call('d',ts.visitNode(initializer.expression,visit))));
      }
      if(ts.isJsxExpression(node)&&node.expression&&!ts.isJsxAttribute(node.parent)){
        const expression=ts.visitNode(node.expression,visit),text=node.expression.getText(source);
        // Original names, identifiers and recorded history text are data, not interface copy.
        if(/(?:\.name|\.raw|\.title|\.text|\.sourceName|\.timestampLocal|\.id)\b/.test(text)&&!text.includes(' ? ')&&!text.includes('`'))return ts.factory.updateJsxExpression(node,expression);
        return ts.factory.updateJsxExpression(node,call('d',expression));
      }
      if(ts.isStringLiteral(node)&&/[A-Za-z]{2} [A-Za-z]{2}/.test(node.text)&&!node.text.includes('className'))keys.add(node.text.trim());
      return ts.visitEachChild(node,visit,context);
    };
    return node=>ts.visitNode(node,visit);
  }]);
  const transformed=result.transformed[0];
  const output=ts.createPrinter({newLine:ts.NewLineKind.LineFeed}).printFile(transformed);
  const emptyCount=file=>{let n=0;const walk=node=>{if(ts.isJsxExpression(node)&&!node.expression)n++;ts.forEachChild(node,walk);};walk(file);return n;};
  const parsedOutput=ts.createSourceFile(path,output,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
  if(emptyCount(parsedOutput)>emptyCount(source))throw new Error(`Localization removed JSX expressions in ${path}; refusing to overwrite.`);
  writeFileSync(path,"import { tr, d } from './i18n';\n"+output);
  result.dispose();
}
mkdirSync('output/i18n',{recursive:true});writeFileSync('output/i18n/keys.json',JSON.stringify([...keys].sort(),null,2));
console.log(`Localized JSX in src/ui; ${keys.size} candidate source strings saved.`);
