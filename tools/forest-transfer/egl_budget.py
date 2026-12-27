"""Offline recipient-fragment link witness. Actual known V64R3 293 degree fragment sources,
paired with an interface vertex, not complete game geometry/draws nor a physical Intel GPU.
Run: python3 .../egl_budget.py /path/r3-compare16.zip /path/r3-compare32.zip
"""
import re, sys, zipfile, json, subprocess, ctypes as ct
from pathlib import Path
C=ct.c_int; U=ct.c_uint; P=ct.c_void_p; E=ct.CDLL('libEGL.so.1');G=ct.CDLL('libGLESv2.so.2')
def fn(lib,n,r,*args):
 f=getattr(lib,n);f.restype=r;f.argtypes=args;return f
display=fn(E,'eglGetPlatformDisplay',P,U,P,P)(0x31DD,None,None)
assert fn(E,'eglInitialize',U,P,P,P)(display,None,None);assert fn(E,'eglBindAPI',U,U)(0x30A0)
config=P();num=C();attrs=(C*7)(0x3033,1,0x3040,0x40,0x3024,8,0x3038)
assert fn(E,'eglChooseConfig',U,P,P,P,C,P)(display,attrs,ct.byref(config),1,ct.byref(num)) and num.value
ctx=fn(E,'eglCreateContext',P,P,P,P,P)(display,config,None,(C*3)(0x3098,3,0x3038));assert ctx;assert fn(E,'eglMakeCurrent',U,P,P,P,P)(display,None,None,ctx)
strGL=fn(G,'glGetString',ct.c_char_p,U);integer=fn(G,'glGetIntegerv',None,U,P);n=C();integer(0x8872,ct.byref(n))
createShader=fn(G,'glCreateShader',U,U);source=fn(G,'glShaderSource',None,U,C,P,P);compile=fn(G,'glCompileShader',None,U)
shaderI=fn(G,'glGetShaderiv',None,U,U,P);shaderLog=fn(G,'glGetShaderInfoLog',None,U,C,P,P)
create=fn(G,'glCreateProgram',U);attach=fn(G,'glAttachShader',None,U,U);link=fn(G,'glLinkProgram',None,U);progI=fn(G,'glGetProgramiv',None,U,U,P);progLog=fn(G,'glGetProgramInfoLog',None,U,C,P,P);uniform=fn(G,'glGetActiveUniform',None,U,U,C,P,P,P,P)
def shader(kind,src):
 h=createShader(kind);s=ct.c_char_p(src.encode());source(h,1,ct.byref(s),None);compile(h);ok=C();shaderI(h,0x8b81,ct.byref(ok));log=ct.create_string_buffer(8192);shaderLog(h,8192,None,log);assert ok.value,log.value.decode();return h
def compileFrag(fs):
 pre=subprocess.run(['cpp','-P','-undef','-x','c','-'],input=re.sub(r'^#(?:version|extension).*?$','',fs,flags=re.M),text=True,capture_output=True,check=True).stdout
 outs=re.findall(r'\bin\s+(?:(?:lowp|highp|mediump)\s+)?(\w+)\s+(\w+)\s*(\[\s*\d+\s*\])?\s*;',pre)
 vs='#version 300 es\nprecision highp float; precision highp int; in vec4 q;\n'+''.join(f'out {typ} {name}{arr};\n' for typ,name,arr in outs)+'void main(){gl_Position=q;'
 for typ,name,arr in outs:
  for i in range(int(arr.strip('[] ')) if arr else 1):vs+=name+(f'[{i}]' if arr else '')+'='+typ+'(q.x);'
 vs+='}\n';pr=create();attach(pr,shader(0x8b31,vs));attach(pr,shader(0x8b30,fs));link(pr);ok=C();progI(pr,0x8b82,ct.byref(ok));log=ct.create_string_buffer(8192);progLog(pr,8192,None,log);assert ok.value,log.value.decode()
 N=C();progI(pr,0x8b86,ct.byref(N));unis={}
 for i in range(N.value):
  typ=U();nm=ct.create_string_buffer(512);size=C();uniform(pr,i,512,None,ct.byref(size),ct.byref(typ),nm)
  if typ.value in [0x8b5e,0x8b60,0x8b62,0x8dc1,0x8dc5,0x8dca,0x8dd2]:unis[nm.value.decode()]=size.value
 return {'count':sum(unis.values()),'samplers':unis,'declaredVaryings':len(outs)}
src=Path('dist/canopy-transfer.mjs').read_text();vis=src.split('const vis=`',1)[1].split('`;',1)[0]
report={'scope':'Actual R3 game fragment sources linked to generated matching interface vertex; EGL software, no game draw or FPS. Capture is Balanced, not High.','renderer':strGL(0x1f01).decode(),'maxFragmentUnits':n.value,'programs':[]}
for cap,zpath in zip([16,32],sys.argv[1:]):
 z=zipfile.ZipFile(zpath);a=json.loads(z.read(next(k for k in z.namelist() if k.startswith('verge-comparison') and k.endswith('.json'))));r=next(r for r in a['images'] if r['kind']=='candidate' and r['name']=='forest293')
 for name,flag,sha in r['source']:
  fs=z.read(sha+'.frag.glsl').decode();old=compileFrag(fs);point='void main() {';assert fs.count(point)==1
  # At this late, already-expanded compiler output, insert next to the same
  # existing indirect-only AO block. There is no new varying, material input,
  # direct light, alpha, sampler array, render pass or synthetic shadow.
  hit='vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;';assert fs.count(hit)==1
  wp='vWmCompatWorld' if 'varying vec3 vWmCompatWorld;' in fs else 'vPassBiomeWorld';ns=fs.replace(point,vis+'\n'+point).replace(hit,'reflectedLight.indirectDiffuse*=wmSkyAccess('+wp+');\n'+hit)
  new=compileFrag(ns);assert old['count']+1==new['count']<=cap and new['samplers']['wmCanopyClosure']==1
  report['programs'].append({'source':sha,'name':name,'intendedProfile':cap,'base':old,'candidate':new,'GL_LINK_STATUS':True})
  if cap==32 and name=='natural:forest_ground_04':
   # Deliberately exhaust remaining native slots on an actual old game fragment;
   # synthetic pressure only, NOT the game's High source or a physical Intel cap.
   room=n.value-old['count'];assert 0<room<=8
   specs=''.join('uniform sampler2D wmBudgetPressure%d;\n'%i for i in range(room))
   dot=''.join('reflectedLight.indirectDiffuse+=texture2D(wmBudgetPressure%d,vPassBiomeWorld.xz*.01).rgb*.01;\n'%i for i in range(room))
   fs2=fs.replace(point,specs+point).replace(hit,dot+hit);orig=compileFrag(fs2);assert orig['count']==n.value
   forced=ns.replace(point,specs+point).replace(hit,dot+hit);err=''
   try:compileFrag(forced)
   except AssertionError as e:err=str(e)
   assert err and ('sampler' in err.lower() or 'texture' in err.lower()),err
   report['nativeExhaustionNegativeControl']={'deliberatePressureSamplers':room,'measuredWorkingProgramUnits':orig['count'],'hardwareAdvertisedLimit':n.value,'guardDecision':'keep original (no transfer compiled in production)','forcedOverBudgetDriverLinkMessage':err}
print(json.dumps(report,indent=2))
