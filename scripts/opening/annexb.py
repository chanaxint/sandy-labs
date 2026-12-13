"""Writes the journey film's first frames as a plain H.264 (Annex B) stream.

The site's film is stored for WebCodecs (length-prefixed samples in .bin parts, indexed by
a .json), which ffmpeg cannot read directly. Usage: annexb.py <size> <last frame> <out.h264>
(run from the repo root; size is 1080, 1440 or 2160).
"""
import json,base64,sys,struct
size,last,out=sys.argv[1],int(sys.argv[2]),sys.argv[3]
m=json.load(open(f'public/media/journey/journey-{size}.h264.json'))
d=base64.b64decode(m['description'])
n_sps=d[5]&0x1f; p=6; ps=[]
for _ in range(n_sps):
    l=struct.unpack('>H',d[p:p+2])[0]; ps.append(d[p+2:p+2+l]); p+=2+l
n_pps=d[p]; p+=1
for _ in range(n_pps):
    l=struct.unpack('>H',d[p:p+2])[0]; ps.append(d[p+2:p+2+l]); p+=2+l
part=m['parts'][0]; blob=open('public/media/journey/'+part['url'],'rb').read()
keys=set(m['keyframes']); sc=b'\0\0\0\1'
with open(out,'wb') as f:
    for i in range(last+1):
        o,s=m['offsets'][i],m['sizes'][i]
        assert o+s<=part['end']
        b=blob[o:o+s]
        if i in keys:
            for x in ps: f.write(sc+x)
        q=0
        while q<len(b):
            l=struct.unpack('>I',b[q:q+4])[0]; f.write(sc+b[q+4:q+4+l]); q+=4+l
print('ok')
