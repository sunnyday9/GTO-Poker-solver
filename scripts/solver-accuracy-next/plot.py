from pathlib import Path
import csv,json,sys
sys.path.insert(0,str(Path('C:/Users/Zixuan Zhou/AppData/Local/Temp/riverlab-accuracy-matplotlib-20261114')))
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
root=Path('output/solver-accuracy-next');target=root/'convergence-curves-v1.png'
if target.exists():raise RuntimeError('Never overwrite plot')
rows=[]
for study in ['pilot','extension','optimized']:
 for row in json.loads((root/(study+'-results-v1')/'report.json').read_text(encoding='utf8'))['results']:
  if row['status']=='evaluated':rows.append({'study':study,'case':row['slot']['caseId'],'seed':row['slot']['budget']['seed'],'maxUpdates':row['slot']['budget']['maxUpdates'],'seconds':row['slot']['budget']['maxMs']/1000,'passes':row['diagnostics']['updates'],'setupMs':row['setupMs'],'trainingMs':row['trainingMs'],'evaluationMs':row['evaluationMs'],'gain0PercentPot':100*row['evaluation']['normalizedGains'][0],'gain1PercentPot':100*row['evaluation']['normalizedGains'][1],'maxGainPercentPot':100*max(row['evaluation']['normalizedGains']),'phase':row['diagnostics']['phase'],'infosets':row['diagnostics']['informationSets']})
with (root/'convergence-rows-v1.csv').open('x',newline='',encoding='utf8') as handle:
 writer=csv.DictWriter(handle,fieldnames=list(rows[0]));writer.writeheader();writer.writerows(rows)
plt.rcParams.update({'font.size':10,'axes.spines.top':False,'axes.spines.right':False})
fig,axes=plt.subplots(1,2,figsize=(12,4.8))
for case,label,color in [('queen-dry','Failing queen-high flop','#B95035'),('nine-draw','Draw-heavy control','#247881')]:
 for group,style in [('baseline','o-'),('optimized','s--')]:
  selected=[r for r in rows if case in r['case'] and r['maxUpdates']==100000 and (r['study']=='optimized')==(group=='optimized')]
  for seed in [7951,13007]:
   data=sorted([r for r in selected if r['seed']==seed],key=lambda r:r['seconds'])
   if not data:continue
   axes[0].plot([r['seconds'] for r in data],[r['maxGainPercentPot'] for r in data],style,color=color,alpha=1 if seed==7951 else .45,label=f'{label}, {group}' if seed==7951 else None)
   axes[1].plot([r['passes'] for r in data],[r['maxGainPercentPot'] for r in data],style,color=color,alpha=1 if seed==7951 else .45)
for ax in axes:
 ax.axhline(1,color='#333333',linestyle=':',label='1% pot gate');ax.set_yscale('log');ax.grid(alpha=.16);ax.set_ylabel('Worst-player unilateral gain (% starting pot)')
axes[0].set_xscale('log');axes[0].set_xlabel('Training budget (seconds)');axes[1].set_xscale('log');axes[1].set_xlabel('Completed target passes');axes[0].legend(fontsize=8,loc='lower left')
fig.suptitle('Exact finite-game convergence: unchanged operator, faster traversal',fontweight='bold');fig.text(.5,.01,'Exposed development games; seed labels are timing repeats for deterministic full-chance traversal. No broad-practice certificate.',ha='center',fontsize=8)
fig.tight_layout(rect=[0,.03,1,.94]);fig.savefig(target,dpi=180);fig.savefig(root/'convergence-curves-v1.svg');print(str(target))
