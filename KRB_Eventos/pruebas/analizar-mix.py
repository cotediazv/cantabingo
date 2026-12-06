# Donde cambia cada cancion en un mix (Code 4, 6 dic). Uso: python3 -I pruebas/analizar-mix.py MIX.mp3   (necesita librosa)
# - Si el canal izquierdo es un click (no se parece al derecho), lista los golpes y los cambios de tempo del click:
#   asi salieron los tiempos del Mix 1 (PISTAS en show.html, en segundos desde el primer golpe).
# - Si no, muestra cada 5 s el tempo y el tono de la musica: los cambios marcan las canciones (Mix 2, 3 y 4: estimado).
import sys, numpy as np, librosa
f = sys.argv[1]
y, sr = librosa.load(f, sr=22050, mono=False)
L, R = y[0], y[1]
if abs(np.corrcoef(L[:sr * 120], R[:sr * 120])[0, 1]) < 0.2:
    hop = 32; e = np.array([np.abs(L[i:i + hop]).max() for i in range(0, len(L) - hop, hop)])
    thr = 0.3 * np.percentile(e, 99.5); t = []
    for i, v in enumerate(e):
        if v > thr and (not t or i * hop / sr - t[-1] > 0.12): t.append(i * hop / sr)
    t = np.array(t); d = np.diff(t); print('click en L: %d golpes, el primero a los %.2f s' % (len(t), t[0]))
    bpm = 60 / np.array([np.mean(d[max(0, i - 8):i + 8]) for i in range(len(d))]); last = None
    for i in range(len(bpm)):
        if last is None or abs(bpm[i] - last) / last > 0.04: print('golpe %4d  %7.2f s (desde el primero %7.2f)  %.0f BPM' % (i + 1, t[i], t[i] - t[0], bpm[i])); last = bpm[i]
else:
    m = librosa.to_mono(y); hop = 512
    oenv = librosa.onset.onset_strength(y=m, sr=sr, hop_length=hop)
    tg = librosa.feature.tempogram(onset_envelope=oenv, sr=sr, hop_length=hop, win_length=768)
    bp = librosa.tempo_frequencies(tg.shape[0], sr=sr, hop_length=hop); ok = (bp > 70) & (bp < 200)
    ch = librosa.feature.chroma_cqt(y=m, sr=sr, hop_length=hop); step = int(5 * sr / hop); notas = 'C C# D D# E F F# G G# A A# B'.split()
    for i in range(0, tg.shape[1], step):
        s = slice(i, i + step); print('%5d s  %5.1f BPM  tono %s' % (i * hop / sr, bp[ok][np.argmax(tg[ok, s].mean(axis=1))], notas[np.argmax(ch[:, s].mean(axis=1))]))
