"""Cuts the screen recordings to the narration. python cut.py RECDIR OUT.mp4"""
import os, subprocess, sys
R, out = sys.argv[1], sys.argv[2]
# (output start, source, source in, source out); each clip runs to the next clip's start
E = [
 (0.0,'segO',0,20),(23.7,'segO',20,36),
 (32.8,'raw',28,41),
 (43.06,'raw',42,56,(470,652,450,52)),(52.0,'raw',86,104),(62.2,'raw',80,86),(65.7,'raw',146,156),
 (70.36,'raw',170,176),(74.0,'raw',200,212),(81.5,'raw',216,222),(84.1,'raw',244,262),(97.8,'raw',266,270),(99.8,'raw',286,296),
 (104.68,'raw',298,302),(108.0,'raw',470,484),
 (120.1,'raw',348,376),(131.5,'raw',380,392),(136.3,'raw',394,404),(141.7,'raw',412,420),
 (146.3,'raw',526,546),(156.5,'raw',584,590),(159.3,'raw',590,600),(163.5,'raw',610,628),
 (172.52,'raw',646,674),(181.5,'raw',678,700),(189.9,'segB',0,10),(197.4,'segB',12,21),(202.0,'segB',24,34),(206.3,'segA',10,20),
 (209.5,'segC',0,20,(725,1222,480,62)),(217.3,'segC',120,134),(222.1,'segD',64,84),(230.5,'segD',100,120),
 (236.84,'segE',0,8),(240.0,'segE',26,30),(244.0,'segE',34,54),
]
END = 256.0
T = os.path.join(R, 'clips'); os.makedirs(T, exist_ok=True); lst = []
for i, (s, src, a, b, *blur) in enumerate(E):
    d = (E[i+1][0] if i+1 < len(E) else END) - s; k = d / (b - a); f = f'{T}/c{i:02d}.mp4'
    vf = f'setpts=(PTS-STARTPTS)*{k:.5f},fps=30,scale=1434:1080,format=yuv420p'
    if blur:  # hide a personal detail (x, y, w, h in source pixels) under a heavy blur
        x, y, w, h = blur[0]
        vf = f'split[m][c];[c]crop={w}:{h}:{x}:{y},boxblur=12:4[b];[m][b]overlay={x}:{y},' + vf
    subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-ss',str(a),'-t',str(b-a),'-i',f'{R}/{src}.mov',
        '-vf',vf,'-an','-t',f'{d:.3f}',
        '-c:v','libx264','-preset','veryfast','-crf','16',f],check=True)
    lst.append(f"file '{f}'"); print(f'{s:7.2f} {src}:{a}-{b} x{1/k:.2f}')
open(f'{T}/list.txt','w').write('\n'.join(lst))
subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-f','concat','-safe','0','-i',f'{T}/list.txt','-c','copy',out],check=True)
