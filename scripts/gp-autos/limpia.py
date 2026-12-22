# Limpia la textura de color de un auto del Grand Prix (la usa glb.js). La textura viene en muchos pedacitos (el atlas
# automático de la matriz) con negro entre ellos: al achicarla, ese negro se mete en los bordes y salen manchas. Primero se
# estira el color de cada pedazo sobre el negro de alrededor (relleno de bordes) y después se achica a 1024. Luego, por
# triángulo del modelo: en cada triángulo que es casi todo pintura del
# equipo, lo que no es pintura ni blanco (las manchas oscuras del capó del amarillo, del casco, las rayas sucias) se pinta
# con la pintura de ese mismo triángulo. Lo blanco (franjas del traje, focos) y los triángulos oscuros (goma, asiento, toma
# del capó) no se tocan. Uso: python3 limpia.py textura.png malla.json salida.png matiz [lado]
import json
import sys
import numpy as np
from PIL import Image

src, malla, dst, h0 = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4])
LADO = int(sys.argv[5]) if len(sys.argv) > 5 else 1024
m = json.load(open(malla)); uv = np.array(m['uv'], dtype=np.float64).reshape(-1, 2); I = np.array(m['i']).reshape(-1, 3)
FZL = m.get('f', [])  # triángulos del capó (con su área): ahí se limpia aunque el triángulo no sea casi todo pintura
FZ = {int(f[0]): k for k, f in enumerate(FZL)}
PE = set(m.get('pe', []))  # triángulos del pecho del conejo: los restos del logo borroso se pintan del blanco del traje


BAR = [None]


def triangulos(W, H, cada):
    # recorre los píxeles de cada triángulo en la textura (un poco más grande, medio píxel, por el filtrado)
    P = uv * [W, H]
    for k, t in enumerate(I):
        a, b2, c = P[t[0]], P[t[1]], P[t[2]]
        x0 = int(max(0, np.floor(min(a[0], b2[0], c[0]) - 1))); x1 = int(min(W - 1, np.ceil(max(a[0], b2[0], c[0]) + 1)))
        y0 = int(max(0, np.floor(min(a[1], b2[1], c[1]) - 1))); y1 = int(min(H - 1, np.ceil(max(a[1], b2[1], c[1]) + 1)))
        if x1 < x0 or y1 < y0:
            continue
        den = (b2[1] - c[1]) * (a[0] - c[0]) + (c[0] - b2[0]) * (a[1] - c[1])
        if abs(den) < 1.0:
            # triángulo diminuto o aplastado en la textura (pasa al simplificar): se toma el píxel de su centro y los de al lado
            cx = int((a[0] + b2[0] + c[0]) / 3); cy = int((a[1] + b2[1] + c[1]) / 3)
            ys0, ys1, xs0, xs1 = max(0, cy - 1), min(H - 1, cy + 1), max(0, cx - 1), min(W - 1, cx + 1)
            BAR[0] = None
            cada((slice(ys0, ys1 + 1), slice(xs0, xs1 + 1)), np.ones((ys1 - ys0 + 1, xs1 - xs0 + 1), bool), k)
            continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        l1 = ((b2[1] - c[1]) * (X - c[0]) + (c[0] - b2[0]) * (Y - c[1])) / den
        l2 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / den
        l3 = 1 - l1 - l2
        # medio píxel de margen, medido en cada lado del triángulo
        la = np.hypot(b2[0] - c[0], b2[1] - c[1]); lb = np.hypot(c[0] - a[0], c[1] - a[1]); lc = np.hypot(a[0] - b2[0], a[1] - b2[1])
        ar = abs(den) / 2
        dentro = (l1 * 2 * ar / max(la, 1e-9) >= -0.7) & (l2 * 2 * ar / max(lb, 1e-9) >= -0.7) & (l3 * 2 * ar / max(lc, 1e-9) >= -0.7)
        BAR[0] = (l1, l2, l3)  # (las coordenadas baricéntricas de cada píxel: el buzo y las orejas se pintan por píxel)
        if dentro.any():
            cada((slice(y0, y1 + 1), slice(x0, x1 + 1)), dentro, k)


def rellena(im, C, veces):
    # estira el color de lo cubierto (C) sobre lo que no lo está, de a un píxel por vuelta
    im = im.copy(); C = C.copy()
    for _ in range(veces):
        S = np.zeros_like(im); N = np.zeros(C.shape, np.float32)
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)):
            cs = np.roll(np.roll(C, dy, 0), dx, 1); S += np.roll(np.roll(im, dy, 0), dx, 1) * cs[..., None]; N += cs
        nuevo = ~C & (N > 0)
        if not nuevo.any():
            break
        im[nuevo] = S[nuevo] / N[nuevo][..., None]; C = C | nuevo
    return im, C


img0 = Image.open(src).convert('RGB')
big = np.asarray(img0).astype(np.float32) / 255
BH, BW = big.shape[:2]
C = np.zeros((BH, BW), bool)


def marca(sub, dentro, k):
    c = C[sub]; c |= dentro; C[sub] = c


triangulos(BW, BH, marca)
big, _ = rellena(big, C, 12)
im = np.asarray(Image.fromarray((np.clip(big, 0, 1) * 255).astype(np.uint8)).resize((LADO, LADO), Image.LANCZOS)).astype(np.float32) / 255
c2 = np.asarray(Image.fromarray(C.astype(np.uint8) * 255).resize((LADO, LADO), Image.BOX)) > 128
im, _ = rellena(im, c2, 6)
H, W = im.shape[:2]
mx = im.max(2); mn = im.min(2); d = mx - mn + 1e-6
r, g, b = im[..., 0], im[..., 1], im[..., 2]
h = np.where(mx == r, (g - b) / d % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
s = d / (mx + 1e-6)
dh = np.abs((h - h0 + 180) % 360 - 180)
M = (dh < 30) & (s > 0.3) & (mx > 0.18)
blanco = (s < 0.3) & (mx > 0.62)
med = np.median(im[M & (mx >= np.median(mx[M]))], axis=0)  # la pintura sin sombras (la mitad más clara)
out = im.copy(); n = [0]
# en el capó, los triángulos diminutos (pedacitos que tomaron la textura del borde negro del atlas: las manchas negras del
# amarillo) se pintan enteros; la toma negra del capó queda, porque sus triángulos son grandes
pintar = {int(f[0]) for f in FZL if f[1] < 2e-4}


bl = []


def blancos(sub, dentro, k):
    if k in PE:
        bl.append(im[sub][dentro & blanco[sub]])


triangulos(W, H, blancos)
traje = np.median(np.concatenate(bl), axis=0) if bl and sum(len(b) for b in bl) else np.array([0.93, 0.93, 0.95])


# las islas: grupos chicos de triángulos que no son pintura ni blanco, rodeados de pintura (las manchas oscuras del celeste,
# los puntos del amarillo). Se buscan por vecinos en el modelo (lados compartidos, por posición) y, si el grupo es chico, se
# pinta entero del color del equipo. La goma, el asiento y el visor son grupos grandes y quedan como están
fr = np.zeros(len(I)); fb = np.zeros(len(I))


fo = np.zeros(len(I))


def mide(sub, dentro, k):
    fr[k] = M[sub][dentro].mean(); fb[k] = blanco[sub][dentro].mean(); fo[k] = (mx[sub][dentro] < 0.25).mean()


triangulos(W, H, mide)
ISLA = set(); BL = set(); RJ = set(); BORDE = set()


def ISLA_arr(st, nn):
    z = np.zeros(nn, bool); z[list(st)] = True
    return z


if 'q' in m:
    Q = np.array(m['q']).reshape(-1, 3)
    key = {}
    vid = np.array([key.setdefault(tuple(np.round(Q[v] * 2000).astype(int)), len(key)) for v in range(len(Q))])
    T3 = vid[I]
    area = 0.5 * np.linalg.norm(np.cross(Q[I[:, 1]] - Q[I[:, 0]], Q[I[:, 2]] - Q[I[:, 0]]), axis=1)
    pint = fr >= 0.5
    otro = ~pint & (fb < 0.5)
    lados = {}
    for k, t in enumerate(T3):
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
            lados.setdefault((min(a, b), max(a, b)), []).append(k)
    vec = [[] for _ in range(len(I))]
    for ts in lados.values():
        for a in ts:
            for b in ts:
                if a != b:
                    vec[a].append(b)
    visto = np.zeros(len(I), bool); AMAX = float(m.get('amax', 0.004))
    for k0 in range(len(I)):
        if visto[k0] or not otro[k0]:
            continue
        grupo = [k0]; visto[k0] = True; i0 = 0; borde_p = 0; borde_o = 0
        while i0 < len(grupo):
            k = grupo[i0]; i0 += 1
            for j in vec[k]:
                if otro[j]:
                    if not visto[j]:
                        visto[j] = True; grupo.append(j)
                elif pint[j]:
                    borde_p += 1
                else:
                    borde_o += 1
        if area[grupo].sum() < AMAX and borde_p > 2 * borde_o:
            ISLA.update(grupo)
    print('islas', len(ISLA))
    # ronda 4 (Code 0, 22 dic): el traje del conejo sin manchas rojas y blancas revueltas, y sin vetas blancas sueltas en la
    # carrocería. En el cuerpo del conejo (entre el asiento y el casco) cada triángulo queda entero de lo que más tiene, blanco
    # o pintura; después, en todo el auto, los grupos chicos de un color rodeados del otro pasan al de alrededor (una veta
    # blanca fina no es un foco: los focos están rodeados de su marco negro, no de pintura)
    cen = Q[I].mean(1)
    # el cuerpo del conejo: blanco entero (como el traje de la imagen aprobada), salvo los guantes (adelante, a la altura del
    # volante), que quedan de lo que más tienen
    conejo = (cen[:, 1] > 0.13) & (cen[:, 1] < 0.43) & (np.abs(cen[:, 0]) < 0.16) & (cen[:, 2] > -0.32) & (cen[:, 2] < 0.26)
    conejo &= ~((cen[:, 1] < 0.27) & ((cen[:, 2] < -0.15) | (cen[:, 2] > 0.12)) & ~((np.abs(cen[:, 0]) < 0.1) & (cen[:, 1] > 0.195) & (cen[:, 2] > -0.18) & (cen[:, 2] < -0.14)))  # sin el borde de la cabina ni el tablero (son del auto); la espalda baja del conejo sí (ronda 7d: quedaba una mancha del color)
    # ronda 5 (Code 0, 22 dic): el guante entero del color del equipo y la manga blanca con un corte limpio (el corte es el
    # plano z = 0,1 a la altura del volante)
    guante = conejo & (cen[:, 2] > 0.1) & (cen[:, 1] > 0.24)
    claro = fo < 0.5  # lo que no es negro (la goma, el asiento, el visor, la rejilla quedan)
    traje_ = conejo & ~guante & claro
    esB = fb >= 0.5
    esP = pint | ISLA_arr(ISLA, len(I))
    esB = np.where(guante, False, np.where(traje_, True, esB)); esP = np.where(guante & claro, True, np.where(traje_, False, esP))
    # ronda 6 (Code 0, 22 dic: «salpicaduras blancas cerca de la visera y en el borde de abajo»): el casco entero del color del
    # equipo (es una esfera de centro (0; 0,53; -0,096) y radio 0,133), salvo los audífonos grises (una bolita a cada lado) y las orejas
    dC = np.linalg.norm(cen - np.array([0, 0.53, -0.096]), axis=1)
    oreja0 = (cen[:, 1] > 0.6) & (dC > 0.146)
    # ronda 7 (Code 0, 22 dic: «el anillo gris bajo la visera» y las manchas blancas de abajo del casco): también el borde de
    # abajo del casco, por delante bajo la visera y por los costados, hasta el cuello (el borde baja hasta y = 0,37; los hombros
    # quedan más abajo); los audífonos quedan grises (su disco)
    rA = np.hypot(cen[:, 1] - 0.5, cen[:, 2] + 0.09)
    audif0 = (np.abs(cen[:, 0]) > 0.11) & (rA < 0.058)
    casco0 = ((cen[:, 1] > 0.43) | ((dC < 0.175) & (cen[:, 1] > 0.375)) | ((dC < 0.185) & (cen[:, 1] > 0.395) & (cen[:, 2] > -0.06)) | ((dC < 0.21) & (cen[:, 1] > 0.37))) & claro & ~oreja0 & ~audif0 & (np.abs(cen[:, 0]) < 0.17) & (cen[:, 2] > -0.3) & (cen[:, 2] < 0.1)
    esB = np.where(casco0, False, esB); esP = np.where(casco0, True, esP)
    # la pintura entera (sin la mancha gris de atrás de cada costado, sin las motas de la punta y sin los focos rotos: los
    # focos van dibujados encima, en gp-auto3d.js): atrás a los costados y adelante, todo lo que no es negro
    cola = (cen[:, 2] < -0.3) & ((np.abs(cen[:, 0]) > 0.11) | (cen[:, 2] < -0.42)) & (cen[:, 1] > 0.1) & (cen[:, 1] < 0.26)
    punta = (cen[:, 2] > 0.3) & (cen[:, 1] > 0.12) & (cen[:, 1] < 0.3)
    aleron = (cen[:, 2] < -0.36) & (cen[:, 1] > 0.21) & (cen[:, 1] < 0.4)
    audif = (np.abs(cen[:, 0]) > 0.11) & (np.hypot(cen[:, 1] - 0.5, cen[:, 2] + 0.09) < 0.085)  # los audífonos del casco (un disco a cada lado)
    nuca = (cen[:, 1] >= 0.38) & (cen[:, 1] < 0.6) & (cen[:, 2] < 0.0) & (fr + fb >= 0.3) & ~audif  # el casco por detrás, hasta el cuello: entero del color
    focoR = (np.abs(cen[:, 0]) > 0.1) & (cen[:, 2] > 0.3) & (cen[:, 1] > 0.12) & (cen[:, 1] < 0.23)  # los focos rotos, con su marco negro: van dibujados encima
    auto_ = ((cola | punta | aleron | nuca) & claro) | focoR
    esP = esP | auto_; esB = esB & ~auto_
    # el casco: cada triángulo entero de lo que más tiene (blanco o pintura), para que el borde de la nuca quede parejo
    casco = (cen[:, 1] >= 0.43) & claro & ~conejo & ~nuca & ~audif & ~casco0 & (fr + fb >= 0.3)  # (sin los audífonos ni el interior gris de las orejas)
    esB = np.where(casco, fb > fr, esB); esP = np.where(casco, fr >= fb, esP)
    print('cola', int(cola.sum()), 'punta', int(punta.sum()), 'alerón', int(aleron.sum()), 'nuca', int(nuca.sum()), 'casco', int(casco.sum()))
    for _ in range(2):
        for cls, otra in ((esB, esP), (esP, esB)):
            visto = np.zeros(len(I), bool)
            for k0 in range(len(I)):
                if visto[k0] or not cls[k0]:
                    continue
                grupo = [k0]; visto[k0] = True; i0 = 0; bo = 0; bx = 0
                while i0 < len(grupo):
                    k = grupo[i0]; i0 += 1
                    for j in vec[k]:
                        if cls[j]:
                            if not visto[j]:
                                visto[j] = True; grupo.append(j)
                        elif otra[j]:
                            bo += 1
                        else:
                            bx += 1
                lim = 0.003
                if area[grupo].sum() < lim and bo > 2 * bx:
                    cls[grupo] = False; otra[grupo] = True
    # (ronda 7b, Code 0: «la manchita del casco junto al audífono»: la limpieza de grupos chicos devolvía al gris un par de
    # triángulos del casco al lado del audífono; el casco va entero del color)
    esP = esP | casco0; esB = esB & ~casco0
    # (ronda 7e, Code 0: «restos rojos sueltos en el muslo, la cadera y la pierna de atrás»): eran los triángulos oscuros del
    # borde del cuerpo (junto al asiento y la punta de la rodilla), que la matriz pintó mitad oscuro y mitad del color. Los que
    # tocan el buzo y están a la altura de las piernas y la cadera: su color pasa a blanco y lo oscuro queda
    BORDE = set()
    zona = ~claro & (np.abs(cen[:, 0]) < 0.17) & (cen[:, 1] > 0.1) & (cen[:, 1] < 0.3) & (cen[:, 2] > -0.25) & (cen[:, 2] < 0.3)
    toca = traje_.copy()
    for _ in range(3):  # hasta tres triángulos del buzo
        nuevo = [k for k in np.nonzero(zona & ~toca)[0] if any(toca[j] for j in vec[k])]
        toca[nuevo] = True; BORDE.update(int(k) for k in nuevo)
    # y la cadera junto al asiento y la punta de las rodillas: los triángulos del color pegados al buzo, enteros blancos
    cadera = esP & claro & ~guante & (np.abs(cen[:, 0]) < 0.18) & (cen[:, 1] > 0.12) & (cen[:, 1] < 0.3) & (cen[:, 2] > -0.27) & ((cen[:, 2] < 0.0) | ((cen[:, 1] < 0.24) & (np.abs(cen[:, 0]) < 0.15) & (cen[:, 2] < 0.3)))
    cad = []
    for _ in range(4):  # hasta cuatro triángulos del buzo
        nuevo = [k for k in np.nonzero(cadera & ~traje_)[0] if any(traje_[j] for j in vec[k])]
        esB[nuevo] = True; esP[nuevo] = False; traje_[nuevo] = True; cad += nuevo
    # (el costado de la cadera, entre el cuerpo y el asiento: ahí no llegan los vecinos)
    lado_ = (np.abs(cen[:, 0]) > 0.04) & (np.abs(cen[:, 0]) < 0.12) & (cen[:, 1] > 0.14) & (cen[:, 1] < 0.2) & (cen[:, 2] > -0.19) & (cen[:, 2] < -0.15)
    BORDE.update(int(k) for k in np.nonzero(lado_ & ~claro)[0])
    w_ = np.nonzero(lado_ & claro & esP)[0]; esB[w_] = True; esP[w_] = False; traje_[w_] = True
    print('borde del cuerpo', len(BORDE), 'cadera', len(cad), 'costado', int(lado_.sum()))
    BL = set(np.nonzero(esB & (conejo | (fb < 0.5)))[0].tolist())  # fuera del conejo, lo blanco que ya era blanco queda con su textura (los focos)
    RJ = set(np.nonzero(esP & ~pint)[0].tolist())
    print('traje blanco', len(BL), 'a pintura', len(RJ))


def limpia(sub, dentro, k):
    Mi = M[sub][dentro]
    if k in BORDE:
        cambia = dentro & M[sub]
        o = out[sub]; o[cambia] = traje; out[sub] = o; n[0] += int(cambia.sum()); return
    if k in PE and not casco0[k]:  # (el borde de abajo del casco, bajo la visera, no es pecho: va del color, ronda 7)
        cambia = dentro & ~(blanco[sub] & (s[sub] < 0.12)) & (mx[sub] > 0.2)
        o = out[sub]; o[cambia] = traje; out[sub] = o; n[0] += int(cambia.sum()); return
    if k in pintar:
        col = med; cambia = dentro
        o = out[sub]; o[cambia] = col; out[sub] = o; n[0] += int(cambia.sum()); return
    # la carrocería (y el casco y los guantes) de un color plano del equipo (Code 0, 22 dic: la matriz traía vetas, puntos y
    # manchas que no se iban): el triángulo que es casi todo pintura, entero; el del borde, solo su pintura y sus manchas
    if k in BL:
        o = out[sub]; o[dentro] = traje; out[sub] = o; n[0] += int(dentro.sum()); return
    fr = Mi.mean()
    if fr >= 0.5 or k in ISLA or k in RJ or (k in FZ and fr > 0.2):
        cambia = dentro
    elif fr > 0.15:
        cambia = dentro & (M[sub] | ((mx[sub] < 0.45) & ~blanco[sub] & (mx[sub] > 0.12)))
    else:
        return
    o = out[sub]; o[cambia] = med; out[sub] = o; n[0] += int(cambia.sum())


triangulos(W, H, limpia)
print('pintados', n)
# ronda 6 (Code 0, 22 dic: «el buzo sale blanco plano»; «las orejas, chatas y sin el interior gris»): como la imagen aprobada,
# el buzo lleva franjas del color del equipo a los costados (torso, brazos y piernas), los hombros y las rodillas del color, y
# las orejas el interior gris claro. Se pinta por píxel con la posición y la normal suavizada de cada punto del modelo: los
# límites siguen la forma del cuerpo, lisos (no triángulo por triángulo)
if 'q' in m:
    NV = np.zeros((len(key), 3))
    fn = np.cross(Q[I[:, 1]] - Q[I[:, 0]], Q[I[:, 2]] - Q[I[:, 0]])
    QW = np.zeros((len(key), 3)); QW[T3.ravel()] = Q[I.ravel()]  # el modelo suavizado (sin el ruido de la malla simplificada): sus normales dan franjas de borde liso
    E = np.concatenate([T3[:, [0, 1]], T3[:, [1, 2]], T3[:, [2, 0]]]); E = np.concatenate([E, E[:, ::-1]])
    gr = np.bincount(E[:, 0], minlength=len(key)).astype(float)[:, None] + 1e-9
    for _ in range(25):
        S_ = np.zeros_like(QW)
        np.add.at(S_, E[:, 0], QW[E[:, 1]]); QW = 0.4 * QW + 0.6 * S_ / gr
    fn = np.cross(QW[T3[:, 1]] - QW[T3[:, 0]], QW[T3[:, 2]] - QW[T3[:, 0]])
    for j in range(3):
        np.add.at(NV, T3[:, j], fn)
    NV /= np.linalg.norm(NV, axis=1, keepdims=True) + 1e-12
    GRIS = np.array([0.6, 0.615, 0.65]); cuenta = [0, 0, 0]
    oreja = oreja0
    buzo = traje_ & ~casco0  # (el borde de abajo del casco no es buzo: queda del color)
    def maxf(A, r):  # el máximo en una ventana de (2r+1)^2 (solo numpy)
        B = A.copy()
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                B = np.maximum(B, np.roll(np.roll(A, dy, 0), dx, 1))
        return B

    def suave(A, sg):  # desenfoque gaussiano separable
        n = int(3 * sg); g = np.exp(-0.5 * (np.arange(-n, n + 1) / sg) ** 2); g /= g.sum()
        A = np.apply_along_axis(lambda r: np.convolve(r, g, 'same'), 0, A)
        return np.apply_along_axis(lambda r: np.convolve(r, g, 'same'), 1, A)

    def interp(A, u, v):  # bilineal
        u = np.clip(u, 0, A.shape[0] - 1.001); v = np.clip(v, 0, A.shape[1] - 1.001); i0 = u.astype(int); j0 = v.astype(int); fu = u - i0; fv = v - j0
        return A[i0, j0] * (1 - fu) * (1 - fv) + A[i0 + 1, j0] * fu * (1 - fv) + A[i0, j0 + 1] * (1 - fu) * fv + A[i0 + 1, j0 + 1] * fu * fv
    G = 0.004
    ve = np.unique(I[oreja].ravel()); qe = Q[ve]  # la silueta de cada oreja de frente, en (x, y), achicada: el panel gris del interior
    x0e, y0e = 0.0, 0.55; EM = np.zeros((int(0.25 / G), int(0.4 / G)))
    ix = np.clip(((np.abs(qe[:, 0]) - x0e) / G).astype(int), 0, EM.shape[0] - 1); jy = np.clip(((qe[:, 1] - y0e) / G).astype(int), 0, EM.shape[1] - 1)
    EM[ix, jy] = 1; EM = maxf(EM, 1)
    for a_ in range(EM.shape[0]):  # relleno: cada columna, de punta a punta (la oreja es convexa)
        w_ = np.nonzero(EM[a_])[0]
        if len(w_):
            EM[a_, w_[0]:w_[-1] + 1] = 1
    EM = 1 - maxf(1 - EM, 6)  # achicada 6 celdas: el borde del color
    EM = suave(EM, 1.5)

    def mapa(A, a, b, o1, o2):
        return interp(A, (a - o1) / G, (b - o2) / G)

    def detalles(sub, dentro, k):
        if not (buzo[k] or oreja[k]):
            return
        if BAR[0] is None:  # un triángulo diminuto en la textura: todo con el valor de su centro
            l1 = l2 = l3 = np.full(dentro.shape, 1 / 3)
        else:
            l1, l2, l3 = BAR[0]
        t = T3[k]; v = I[k]
        P = l1[..., None] * Q[v[0]] + l2[..., None] * Q[v[1]] + l3[..., None] * Q[v[2]]
        o = out[sub]; ax = np.abs(P[..., 0])
        if buzo[k]:
            c = np.zeros(dentro.shape, bool)  # (las franjas, el puño y los costados se dibujan en el sombreador: gp-auto3d.js, buzo())
            c &= dentro; o[c] = med; o[dentro & ~c] = traje; cuenta[0] += int(c.sum())
        elif oreja[k]:
            Nn = l1[..., None] * NV[t[0]] + l2[..., None] * NV[t[1]] + l3[..., None] * NV[t[2]]
            # ronda 7 (Code 0, 22 dic: «las vetas blancas de las orejas de frente»): el borde del gris, suave (mezclado con el color
            # según la máscara desenfocada, no en escalera de píxeles), y nada blanco dentro de la oreja
            al = np.clip((mapa(EM, ax, P[..., 1], x0e, y0e) - 0.36) / 0.28, 0, 1) * np.clip((Nn[..., 2] + 0.25) / 0.2, 0, 1)
            gris = dentro & (al > 0.5)
            a_ = al[dentro][:, None]  # (la mezcla, un poco más oscura en el medio: si no, el teñido del equipo la deja como un halo blanco)
            o[dentro] = (a_ * GRIS + (1 - a_) * med) * (1 - 0.5 * a_ * (1 - a_)); cuenta[1] += int(gris.sum())
            OG[sub] = OG[sub] | (dentro & (al > 0.05))
        out[sub] = o

    OG = np.zeros(out.shape[:2], bool)  # (lo gris de las orejas: mate, sin brillo blanco)
    triangulos(W, H, detalles)
    print('buzo del equipo', cuenta[0], 'orejas grises', cuenta[1], 'casco limpio', cuenta[2])
Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).save(dst)
# la rugosidad nueva (textura de metal/rugosidad, sin metal): la pintura y lo blanco lisos y brillantes como la imagen
# aprobada, lo oscuro (goma, asiento) mate. La de la matriz traía las mismas manchas del borde del atlas (puntos negros)
o2 = np.clip(out, 0, 1); mx2 = o2.max(2); s2 = (mx2 - o2.min(2)) / (mx2 + 1e-6)
rug = np.where((mx2 < 0.3) & (s2 < 0.4), 0.72, 0.28)
if 'q' in m:
    rug = np.where(OG, 0.75, rug)  # el interior gris de las orejas, mate (de frente se veía como vetas blancas por el brillo)
# (el rojo, que glTF no usa, guarda el brillo para la vista del juego: specularMap de Phong en gp3d.js)
mr = np.stack([np.where(rug > 0.5, 0.15, 1.0), rug, np.zeros_like(rug)], 2)
Image.fromarray((mr * 255).astype(np.uint8)).resize((LADO // 2, LADO // 2), Image.BOX).save(dst[:-4] + '-mr.png')
