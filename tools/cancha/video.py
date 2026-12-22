import sys,subprocess; sys.path.insert(0,'/tmp/rt')
import numpy as np
from rev import rev
p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','540x1170','-r','24','-i','-','-vf','hqdn3d=7:5:5:5,gblur=sigma=0.45','-c:v','libx264','-preset','slower','-crf','31','-pix_fmt','yuv420p','-profile:v','high','-g','66','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart','/root/mi-liga-gpt/img/bajada.mp4'],stdin=subprocess.PIPE)
for i in range(66):
    t=i/65; a=float(np.clip(1-(t-.25)/.5,0,1)); a=a*a*(3-2*a); p.stdin.write((rev(f'/tmp/rt/fr/{i}.bin',540,1170,.62,a)*255+.5).astype(np.uint8).tobytes())
p.stdin.close(); p.wait()
