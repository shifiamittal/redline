"""close.py NN status 'ticks' 'comment' [decision|reason ...] ; ticks: 'all' or comma list of 1-based criteria"""
import sys,glob,re
nn,status,ticks,comment,*dec=sys.argv[1:]
import subprocess
r=subprocess.check_output(["git","rev-parse","--show-toplevel"],text=True).strip()+"/"
p=glob.glob(f"{r}.scratch/redline-v1/issues/{nn}-*.md")[0]; t=open(p).read()
t=re.sub(r"\*\*Status:\*\* .*",f"**Status:** {status}",t,count=1)
n=0
def f(m):
    global n; n+=1
    return "- [x]" if ticks=="all" or str(n) in ticks.split(",") else m.group(0)
t=re.sub(r"^- \[[ x]\]",f,t,flags=re.M)
if comment: t=t.rstrip()+("\n" if "## Comments" in t else "\n\n## Comments\n")+"\n"+comment+"\n"
open(p,"w").write(t)
b=r+"BUILD-REPORT.md"; t=open(b).read(); m="\n## Notes to carry"
rows="".join(f"| {d.split('|')[0].strip()} | {d.split('|')[1].strip()} |\n" for d in dec)
assert m in t; t=t.replace(m,rows+m,1); open(b,"w").write(t)
print(nn,status,"criteria",n)
