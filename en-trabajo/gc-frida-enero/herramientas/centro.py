# mide al pixel: fin de la línea chica, alto del título y comienzo de «+ KARAOKE»
import numpy as np
from PIL import Image
def cerca(a,c,t=40): return np.linalg.norm(a[...,:3].astype(float)-c,axis=2)<t
def medir(png):
  im=Image.open(png).convert('RGBA'); sc=im.size[0]//1080; a=np.asarray(im); op=a[...,3]>230
  tit=cerca(a,(166,140,240))&op; yel=cerca(a,(244,191,90))&op; cre=cerca(a,(243,236,224))&op
  rt=np.where(tit[:,60*sc:1020*sc].sum(1)>40*sc)[0]
  # bloque más grande de filas del título
  blocks=np.split(rt,np.where(np.diff(rt)>3)[0]+1); b=max(blocks,key=len); t0,t1=b[0],b[-1]
  small=(yel|cre)[:,60*sc:1020*sc].sum(1)>3*sc
  above=np.where(small[:t0])[0]; kl1=above.max()
  py=np.where((yel)[t1+1:,700*sc:1020*sc].sum(1)>3*sc)[0]; p0=t1+1+py.min()
  return kl1/sc,t0/sc,t1/sc,p0/sc
