# Golpes que va a contar el motor (el mismo detector KRB.Click.Procesar, compilado de motor/krb_eventos.ps1) en el click de la
# pista final. Los agrega a an/nuevo/<pista>.json: "motor" (segundo del archivo de cada golpe detectado) y "motor_dudoso" (donde
# el detector ve golpes muy juntos o un hueco: ahi el conteo en vivo podria ser distinto y desde ahi los cambios van por segundo).
# Uso: python3 an_golpes_motor.py <pista> <wav>   (necesita golpes/det.exe: ver golpes/det.cs)
import sys, json, subprocess, numpy as np
pid, wav = sys.argv[1], sys.argv[2]
N = json.load(open('an/nuevo/%s.json' % pid))
raw = 'golpes/%s.raw' % pid
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-ar', '44100', '-ac', '2', '-f', 's16le', raw], check=True)
canal = {'L': 'izquierdo', 'R': 'derecho'}[N['canal_click']]
D = np.array([float(x) for x in subprocess.run(['mono', 'golpes/det.exe', raw, canal], capture_output=True, text=True, check=True).stdout.split()])
d = np.diff(D); med = float(np.median(d)); dud = []
for i in range(len(d)):
    loc = float(np.median(d[max(0, i - 8):i + 8]))
    if d[i] < 0.6 * loc or d[i] > 1.0: dud.append(round(float(D[i + 1]), 3))
if len(D) and abs(D[0] - N['cuenta_desde']) > 0.03: dud.insert(0, 0.0)   # el primer golpe del motor no es el de la cuenta
N['motor'] = [round(float(x), 3) for x in D]; N['motor_dudoso'] = dud
json.dump(N, open('an/nuevo/%s.json' % pid, 'w'))
print('%s: el motor cuenta %d golpes (los mios: %d); dudosos: %s' % (pid, len(D), len(N['golpes']), dud or 'ninguno'))
