"""Create a per-user launcher for the AppImage, without moving the game or its sidecar."""
import base64
import json
import os
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile

from package import ROOT, OUTPUT, icon_png


def desktop_entry(icon):
    data = Path(os.environ.get('XDG_DATA_HOME') or Path.home() / '.local/share')
    target = data / 'applications/midnight-trace.desktop'
    image = data / 'icons/hicolor/256x256/apps/midnight-trace.png'
    target.parent.mkdir(parents=True, exist_ok=True)
    image.parent.mkdir(parents=True, exist_ok=True)
    exe = str(OUTPUT).replace('%', '%%')
    desktop = (ROOT / 'desktop/midnight-trace.desktop').read_text()
    desktop = desktop.replace('Exec=midnight-trace', 'Exec=' + json.dumps(exe, ensure_ascii=False))
    if target.exists() and target.read_text() != desktop:
        raise FileExistsError(target)
    image.write_bytes(icon)
    target.write_text(desktop)
    target.chmod(0o755)
    print(target)


def quote(text):
    return "'" + text.replace("'", "''") + "'"


def windows_shortcut(icon):
    with tempfile.TemporaryDirectory() as work:
        ico = Path(work) / 'midnight-trace.ico'
        # Windows icons store a 256px frame as an unmodified PNG.
        ico.write_bytes(struct.pack('<HHHBBBBHHII', 0, 1, 1, 0, 0, 0, 0, 1, 32, len(icon), 22) + icon)
        source = subprocess.check_output(['wslpath', '-w', str(ico)], text=True).strip()
        distro = os.environ['WSL_DISTRO_NAME']
        # WSLg treats redundant quotes on the distro as part of its name.
        # Quote only individual arguments that need it.
        args = subprocess.list2cmdline(['-d', distro, '--', str(OUTPUT)])
        old_args = f'-d "{distro}" -- "{OUTPUT}"'
        script = r"""
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$launcher = Join-Path $env:ProgramFiles 'WSL\wslg.exe'
if (!(Test-Path -LiteralPath $launcher)) { $launcher = Join-Path $env:SystemRoot 'System32\wslg.exe' }
if (!(Test-Path -LiteralPath $launcher)) { throw 'WSLg is unavailable' }
$desktop = [Environment]::GetFolderPath('DesktopDirectory')
$folder = Join-Path $env:LOCALAPPDATA 'MidnightTrace'
$icon = Join-Path $folder 'midnight-trace.ico'
$appArgs = __ARGS__
$oldArgs = __OLD_ARGS__
$shell = New-Object -ComObject WScript.Shell
foreach ($name in 'MidnightTrace.lnk','MidnightTrace-WSL.lnk') {
  $file = Join-Path $desktop $name
  $link = $shell.CreateShortcut($file)
  if ((Test-Path -LiteralPath $file) -and
      (($link.TargetPath -ne $launcher) -or ($link.Arguments -notin @($appArgs, $oldArgs)))) { continue }
  [IO.Directory]::CreateDirectory($folder) | Out-Null
  Copy-Item -LiteralPath __SOURCE__ -Destination $icon -Force
  $link.TargetPath = $launcher
  $link.Arguments = $appArgs
  $link.IconLocation = $icon + ',0'
  $link.Description = '零时暗线 · Midnight Trace'
  $link.Save()
  $check = $shell.CreateShortcut($file)
  if ($check.TargetPath -ne $launcher -or $check.Arguments -ne $appArgs) { throw 'Shortcut check failed' }
  [Console]::OutputEncoding = [Text.Encoding]::UTF8
  Write-Output $name
  exit 0
}
throw 'Both desktop shortcut names are in use'
""".replace('__SOURCE__', quote(source))
        script = script.replace('__ARGS__', quote(args)).replace('__OLD_ARGS__', quote(old_args))
        payload = base64.b64encode(script.encode('utf-16le')).decode('ascii')
        subprocess.run(['powershell.exe', '-NoProfile', '-NonInteractive', '-OutputFormat', 'Text',
                        '-EncodedCommand', payload],
                       check=True)


if __name__ == '__main__':
    if not OUTPUT.is_file():
        raise SystemExit('Run npm run desktop first')
    os.chdir(ROOT)
    if os.environ.get('WSL_DISTRO_NAME') and shutil.which('powershell.exe'):
        windows_shortcut(icon_png())
    else:
        desktop_entry(icon_png())
