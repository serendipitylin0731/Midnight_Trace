"""Build a portable x64 Windows game directory from WSL or Linux."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

from package import ROOT, VERSION, WORK, download, icon_png, install_game, unpack_electron, verify_archive


ARCHIVE = f'electron-v{VERSION}-win32-x64.zip'
SHA256 = 'ecd177071a451c969516cc945187ea1c9dcd5c95804c852081e8d36a994c7600'


def package_windows(output, archive=None):
    if output.exists() or output.is_symlink():
        raise FileExistsError(f'Choose a new output directory to preserve existing files: {output}')
    output.parent.mkdir(exist_ok=True, parents=True)
    WORK.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=WORK, prefix='win-build-') as scratch:
        stage = Path(scratch)
        if archive:
            runtime = verify_archive(archive, SHA256)
        else:
            url = f'https://github.com/electron/electron/releases/download/v{VERSION}/{ARCHIVE}'
            runtime = download(stage, ARCHIVE, url, SHA256)
        folder = stage / 'MidnightTrace'
        unpack_electron(folder, runtime)
        icon = stage / 'icon.png'
        icon.write_bytes(icon_png())
        install_game(folder, icon)
        subprocess.run(['node', 'desktop/brand.mjs', str(folder)], check=True)
        (folder / 'electron.exe').unlink()
        # A cross-drive copy may take time. Publish only the complete directory.
        with tempfile.TemporaryDirectory(dir=output.parent, prefix='midnight-export-') as staging:
            ready = Path(staging) / 'MidnightTrace'
            shutil.copytree(folder, ready, copy_function=shutil.copyfile)
            if output.exists() or output.is_symlink():
                raise FileExistsError(output)
            ready.rename(output)
    print(output / 'MidnightTrace.exe')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT / 'release/MidnightTrace')
    parser.add_argument('--archive', type=Path, help='Use a previously downloaded Electron zip')
    args = parser.parse_args()
    dest = args.output.absolute()
    local = args.archive.absolute() if args.archive else None
    os.chdir(ROOT)
    package_windows(dest, local)
