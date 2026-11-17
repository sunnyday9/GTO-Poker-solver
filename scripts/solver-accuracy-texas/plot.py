from pathlib import Path
import json,sys
sys.path.insert(0,str(Path('C:/Users/Zixuan Zhou/AppData/Local/Temp/riverlab-accuracy-matplotlib-20261114')))
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
root=Path('output/solver-accuracy-texas');target=root/'paired-weighted-gains-v1.png'
if target.exists():raise RuntimeError('Never overwrite plot')
r=json.loads((root/'acceptance-results-v1/artifacts/report.json').read_text(encoding='utf8'))['results']
plt.rcParams.update({'font.size':10,'axes.spines.top':False,'axes.spines.right':False})
fig,axes=plt.subplots(1,2,figsize=(12,4.6))
for i,unit in enumerate(['chips','prize-units']):
 ax=axes[i]
 for n,color in [(3,'#3D7F89'),(6,'#C26941'),(9,'#7765A3')]:
  old=[x for x in r if x['engine']=='baseline' and x['evaluation']['unit']==unit and str(n)+'way-' in x['caseId']];new=[next(v for v in r if v['engine']=='candidate' and v['caseId']==x['caseId'] and v['seed']==x['seed']) for x in old]
  ax.scatter([100*max(x['evaluation']['gains'])/x['gateScale'] for x in old],[100*max(x['evaluation']['gains'])/x['gateScale'] for x in new],label=f'{n} players',color=color,s=55,alpha=.8)
 ax.axhline(1,color='#333333',linestyle=':');ax.axvline(1,color='#333333',linestyle=':');ax.plot([.000001,30],[.000001,30],color='#AAAAAA',linestyle='--',linewidth=1);ax.set_xscale('log');ax.set_yscale('log');ax.set_xlabel('Prior engine worst-player gain (% declared scale)');ax.set_ylabel('Candidate worst-player gain (% declared scale)');ax.grid(alpha=.15);ax.set_title('Chip EV / starting pot' if unit=='chips' else 'ICM / total payouts');ax.legend(fontsize=9)
fig.suptitle('New weighted multiplayer controls: 10/24 → 14/24 passes',fontweight='bold');fig.text(.5,.015,'Five seconds per solve; dotted lines = 1% gate. Different unit scales stay in separate panels. Ten candidate failures retained.',ha='center',fontsize=8);fig.tight_layout(rect=[0,.04,1,.94]);fig.savefig(target,dpi=180);fig.savefig(root/'paired-weighted-gains-v1.svg');print(str(target))
