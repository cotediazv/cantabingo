# ============================================================
#  LUCES KRB - vuelta atras automatica (Code 0 / Cote, 5 dic: "que no vuelvan a repetirse")
#  Lo corre el vigilante (INICIAR_OCULTO.vbs) justo antes de abrir la suite. Nunca lo corre la suite nueva:
#  si la version nueva no compila o se cae, esto igual funciona.
#  - actualizacion-pendiente.txt: lo deja el actualizador al instalar (ticks|version nueva|version anterior).
#  - La primera vez que se abre la suite despues de instalar, se anota la hora en actualizacion-intento.txt.
#  - Si en 2 minutos la suite nueva no confirmo que arranco bien (borra actualizacion-pendiente.txt a los 45 s),
#    se devuelven los archivos de respaldo-anterior, se anota la version rechazada (no se vuelve a instalar)
#    y la suite anterior anota lo que paso en el registro de la noche (vuelta-atras.txt).
# ============================================================
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$pPend = Join-Path $root "actualizacion-pendiente.txt"; $pInt = Join-Path $root "actualizacion-intento.txt"
$pResp = Join-Path $root "respaldo-anterior"; $pRech = Join-Path $root "version-rechazada.txt"; $pAviso = Join-Path $root "vuelta-atras.txt"
try {
  if (-not (Test-Path $pPend)) { if (Test-Path $pInt) { Remove-Item $pInt -Force }; exit 0 }
  $ahora = [DateTime]::UtcNow.Ticks
  $desde = 0L; if (Test-Path $pInt) { try { $desde = [long](([IO.File]::ReadAllText($pInt)).Trim()) } catch { $desde = 0L } }
  $seg = ($ahora - $desde) / 1e7
  # primer intento (o uno muy viejo: el Dell estuvo apagado o la suite corrio un buen rato): se empieza a contar de nuevo
  if ($desde -le 0 -or $seg -gt 600) { [IO.File]::WriteAllText($pInt, $ahora.ToString()); exit 0 }
  if ($seg -lt 120) { exit 0 }
  # 2 minutos de intentos y la suite nueva no confirmo: vuelve a la version anterior
  $pp = ([IO.File]::ReadAllText($pPend)).Trim() -split '\|'
  $mala = ""; $ant = ""; if ($pp.Length -ge 2) { $mala = $pp[1] }; if ($pp.Length -ge 3) { $ant = $pp[2] }
  $arch = Join-Path $pResp "archivos"; $n = 0
  if (Test-Path $arch) {
    foreach ($f in @(Get-ChildItem $arch -Recurse -File)) {
      $rel = $f.FullName.Substring($arch.Length + 1); $dst = Join-Path $root $rel
      New-Item -ItemType Directory -Force -Path (Split-Path $dst) | Out-Null
      Copy-Item $f.FullName $dst -Force; $n++
    }
  }
  $pN = Join-Path $pResp "nuevos.txt"
  if (Test-Path $pN) { foreach ($rel in [IO.File]::ReadAllLines($pN)) { if ($rel.Trim() -ne "") { Remove-Item (Join-Path $root $rel.Trim()) -Force -ErrorAction SilentlyContinue } } }
  $pv = Join-Path $pResp "version.json"; if (Test-Path $pv) { Copy-Item $pv (Join-Path $root "version.json") -Force }
  [IO.File]::WriteAllText($pRech, $mala)
  $corta = { param($x) if ($x.Length -gt 7) { $x.Substring(0, 7) } else { $x } }
  [IO.File]::WriteAllText($pAviso, "VUELTA ATRAS AUTOMATICA: la version " + (& $corta $mala) + " no arranco en 2 minutos; se volvio a la version " + (& $corta $ant) + " (" + $n + " archivos devueltos). La " + (& $corta $mala) + " no se vuelve a instalar.")
  Remove-Item $pPend, $pInt -Force -ErrorAction SilentlyContinue
} catch {
  try { [IO.File]::AppendAllText((Join-Path $root "vuelta-atras-error.txt"), (Get-Date -Format "yyyy-MM-dd HH:mm:ss") + " " + $_.Exception.Message + "`r`n") } catch {}
}
exit 0
