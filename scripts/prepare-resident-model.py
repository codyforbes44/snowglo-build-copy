"""Optimize the CC0 MPFB example, retaining its rig and facial expressions.
Usage: python scripts/prepare-resident-model.py path/to/mpfb.glb public/avatars/resident.glb
Source: https://github.com/met4citizen/TalkingHead/blob/main/avatars/mpfb.glb
"""
import sys,struct,json,io,copy
from PIL import Image
source,out=sys.argv[1:]
raw=open(source,'rb').read(); length=struct.unpack_from('<I',raw,12)[0]
doc=json.loads(raw[20:20+length]); binary=raw[28+length:]
keep={'eyeBlinkLeft','eyeBlinkRight','mouthSmileLeft','mouthSmileRight','browInnerUp','eyeSquintLeft','eyeSquintRight'}
for mesh in doc['meshes']:
 names=mesh.get('extras',{}).get('targetNames',[]); chosen=[i for i,n in enumerate(names) if n in keep]
 for p in mesh['primitives']:
  if 'targets' in p:
   if chosen:p['targets']=[p['targets'][i] for i in chosen]
   else:p.pop('targets')
 if chosen:
  mesh['extras']['targetNames']=[names[i] for i in chosen];mesh['weights']=[0]*len(chosen)
 else:mesh.pop('weights',None);mesh.pop('extras',None)
used=set()
for mesh in doc['meshes']:
 for p in mesh['primitives']:
  used.update(p['attributes'].values())
  if 'indices' in p:used.add(p['indices'])
  for target in p.get('targets',[]):used.update(target.values())
for skin in doc.get('skins',[]):
 if 'inverseBindMatrices' in skin:used.add(skin['inverseBindMatrices'])
mapping={old:new for new,old in enumerate(sorted(used))}
doc['accessors']=[doc['accessors'][i] for i in sorted(used)]
for mesh in doc['meshes']:
 for p in mesh['primitives']:
  p['attributes']={k:mapping[v] for k,v in p['attributes'].items()}
  if 'indices' in p:p['indices']=mapping[p['indices']]
  for t in p.get('targets',[]):
   for k,v in t.items():t[k]=mapping[v]
for skin in doc.get('skins',[]):
 if 'inverseBindMatrices' in skin:skin['inverseBindMatrices']=mapping[skin['inverseBindMatrices']]
views=doc['bufferViews'];newviews=[];newbin=bytearray();viewmap={}
def append(data,meta=None):
 while len(newbin)%4:newbin.append(0)
 i=len(newviews);v=copy.deepcopy(meta or {});v.update(buffer=0,byteOffset=len(newbin),byteLength=len(data));newviews.append(v);newbin.extend(data);return i
def use(i):
 if i not in viewmap:
  v=views[i];offset=v.get('byteOffset',0);viewmap[i]=append(binary[offset:offset+v['byteLength']],v)
 return viewmap[i]
for a in doc['accessors']:
 if 'bufferView' in a:a['bufferView']=use(a['bufferView'])
 if 'sparse' in a:
  for k in ['indices','values']:a['sparse'][k]['bufferView']=use(a['sparse'][k]['bufferView'])
for i,img in enumerate(doc['images']):
 v=views[img['bufferView']];offset=v.get('byteOffset',0);im=Image.open(io.BytesIO(binary[offset:offset+v['byteLength']]))
 im.thumbnail((2048,2048) if i==0 else (1024,1024),Image.Resampling.LANCZOS)
 b=io.BytesIO()
 if i in (3,4):im.save(b,format='PNG',optimize=True);img['mimeType']='image/png'
 else:im.convert('RGB').save(b,format='JPEG',quality=92 if i==0 else 87);img['mimeType']='image/jpeg'
 img['bufferView']=append(b.getvalue())
doc['bufferViews']=newviews;doc['buffers']=[{'byteLength':len(newbin)}]
doc['asset']['copyright']='MPFB example by met4citizen / MakeHuman Community. CC0 1.0. See /avatars/credits.txt.'
js=json.dumps(doc,separators=(',',':')).encode()
js+=b' '*((-len(js))%4);newbin+=b'\0'*((-len(newbin))%4)
result=struct.pack('<III',0x46546c67,2,28+len(js)+len(newbin))+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(newbin),0x004e4942)+newbin
open(out,'wb').write(result);print(f'Optimized resident: {len(result):,} bytes; {len(doc["accessors"])} accessors')
