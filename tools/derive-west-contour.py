import sys, math
from pathlib import Path
W,H=41,43
rows=[tuple(map(float,line.split())) for line in Path(sys.argv[1]).read_text().splitlines()]
if len(rows)!=W*H or not all(1450<r[2]<2300 for r in rows):
    raise ValueError('Expected complete 41x43 Braies relief')
grid=[r[2] for r in rows]
def blur(src, dx, dy):
    weights=[math.exp(-.5*(v/5.4)**2) for v in range(-13,14)]
    return [
        sum(k*src[max(0,min(H-1,y+i*dy))*W+max(0,min(W-1,x+i*dx))] for i,k in zip(range(-13,14),weights))/sum(weights)
        for y in range(H) for x in range(W)
    ]
broad=blur(blur(grid,1,0),0,1)
detail=[max(-63,min(63,round((z-b)*.76))) for z,b in zip(grid,broad)]
print('relative relief, metres:', min(detail),max(detail),'distinct',len(set(detail)))
out=Path(sys.argv[2])
head="""// Relative topographic detail, not absolute elevation or a reconstruction.
// CC0 DTM 2.5 m, Autonomous Province of Bolzano / South Tyrol; see CREDITS.md.
export const columns=41, rows=43;
export const samples=new Int8Array([
"""
out.write_text(head+''.join(' '+','.join(map(str,detail[y*W:(y+1)*W]))+',\n' for y in range(H))+']);\n')
