"""Build a Linux x86-64 AppImage from the production site. No root or npm at runtime."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / 'tmp'
OUTPUT = ROOT / 'MidnightTrace.AppImage'
VERSION = '45.8.3'


def verify_archive(file, sha):
    with file.open('rb') as source:
        if hashlib.file_digest(source, 'sha256').hexdigest() != sha:
            raise RuntimeError(f'Checksum mismatch for {file.name}')
    return file


def download(folder, name, url, sha):
    file = folder / name
    subprocess.run(['curl', '-fLsS', '--max-time', '300', '--retry', '2', '--proto', '=https',
                    '-H', 'Accept: application/octet-stream', '-o', file, url], check=True)
    return verify_archive(file, sha)


def icon_png():
    return subprocess.check_output(['ffmpeg', '-v', 'error', '-nostdin', '-width', '256', '-height', '256',
                                    '-i', 'public/mark.svg', '-frames:v', '1', '-pix_fmt', 'rgba',
                                    '-c:v', 'png', '-f', 'image2pipe', 'pipe:1'])


def unpack_electron(folder, archive, *, linux=False):
    with zipfile.ZipFile(archive) as z:
        for member in z.infolist():
            name = member.filename
            if name == 'resources/default_app.asar':
                continue
            if name.startswith('locales/') and name not in ('locales/zh-CN.pak', 'locales/en-US.pak'):
                continue
            dest = Path(z.extract(member, folder))
            if linux:
                dest.chmod((member.external_attr >> 16) & 0o777)


def appdir(folder, archive):
    unpack_electron(folder, archive, linux=True)
    (folder / 'electron').rename(folder / 'midnight-trace')
    shutil.copyfile('desktop/AppRun', folder / 'AppRun')
    (folder / 'AppRun').chmod(0o755)
    shutil.copy2('desktop/midnight-trace.desktop', folder)
    icon = folder / 'midnight-trace.png'
    icon.write_bytes(icon_png())
    (folder / '.DirIcon').symlink_to(icon.name)
    install_game(folder, icon)


def install_game(folder, icon):
    target = folder / 'resources/app'
    target.mkdir(parents=True)
    shutil.copyfile(icon, target / 'icon.png')
    shutil.copy2('desktop/preload.cjs', target)
    package = json.loads(Path('package.json').read_text())
    manifest = dict(name=package['name'], version=package['version'], productName='零时暗线', main='main.cjs')
    (target / 'package.json').write_text(json.dumps(manifest))
    subprocess.run(['node_modules/.bin/esbuild', 'desktop/main.cjs', '--bundle', '--platform=node',
                    '--target=node22', '--external:electron', '--format=cjs',
                    f'--outfile={target / "main.cjs"}'], check=True)
    # Use only the Vite output. Never copy the worktree, .env, test fixtures or a user profile.
    for source in Path('dist').rglob('*'):
        if source.is_symlink() or source.name.startswith('.') or source.suffix == '.map':
            raise RuntimeError(f'Unexpected release file: {source}')
    shutil.copytree('dist', target / 'game')
    for name in ['react', 'react-dom', 'scheduler', 'lucide-react', 'three', 'undici']:
        shutil.copy2(f'node_modules/{name}/LICENSE', target / 'game/licenses' / f'{name}.txt')


def main():
    os.chdir(ROOT)
    WORK.mkdir(parents=True, exist_ok=True)
    # Keep downloads, extracted Electron and partial builds together. On
    # success the only file moved out of the temporary tree is the executable.
    with tempfile.TemporaryDirectory(dir=WORK, prefix='desktop-') as scratch:
        stage = Path(scratch)
        name = f'electron-v{VERSION}-linux-x64.zip'
        electron = download(stage, name,
                            f'https://github.com/electron/electron/releases/download/v{VERSION}/{name}',
                            '274b637d90afc70e027efac2423161769b4ccc953c3af248d0287af6e6fe5d4c')
        runtime = download(stage, 'runtime-x86_64',
                           'https://api.github.com/repos/AppImage/type2-runtime/releases/assets/657374641',
                           '617aa77314d57c8b8e4fae9c3f0b35af7b30d5529cb69e98f64f92510ed98a46')
        directory = stage / 'AppDir'
        binary = stage / OUTPUT.name
        appdir(directory, electron)
        subprocess.run(['mksquashfs', directory, binary, '-offset', str(runtime.stat().st_size),
                        '-all-root', '-noappend', '-no-xattrs', '-no-progress', '-processors', '4',
                        '-b', '256K', '-comp', 'zstd', '-Xcompression-level', '9'], check=True)
        with binary.open('r+b') as file:
            file.write(runtime.read_bytes())
        binary.chmod(0o755)
        binary.replace(OUTPUT)
    print(f'{OUTPUT}  ·  {OUTPUT.stat().st_size / 1024**2:.1f} MiB')


if __name__ == '__main__':
    main()
