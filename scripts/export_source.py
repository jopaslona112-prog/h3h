"""Export complete source, replacing private config and excluding old function bundles.
Usage: python scripts/export_source.py /absolute/path/H3H_v18_NetlifyDrop.zip
"""
import hashlib
import json
import pathlib
import re
import sys
import zipfile

root = pathlib.Path(__file__).resolve().parent.parent
output = pathlib.Path(sys.argv[1]).resolve()
if output.suffix.lower() != '.zip' or output.is_relative_to(root):
    raise SystemExit('Choose a ZIP path outside the project.')
entries = {}
for directory in ['public', 'netlify', 'checks', 'tools', 'scripts']:
    for path in sorted((root / directory).rglob('*')):
        if path.is_symlink():
            raise SystemExit('Symlink rejected: ' + str(path.relative_to(root)))
        if not path.is_file() or '__pycache__' in path.parts:
            continue
        name = path.relative_to(root).as_posix()
        if name == 'netlify/lib/bot-config.mjs':
            continue
        entries[name] = path.read_bytes()
for path in sorted(root.glob('*.md')):
    entries[path.name] = path.read_bytes()
for name in ['VERSION.json', 'netlify.toml', '.env.example', '.gitignore', 'package.json', 'package-lock.json']:
    entries[name] = (root / name).read_bytes()
entries['netlify/lib/bot-config.mjs'] = (root / 'netlify/lib/bot-config.example.mjs').read_bytes()
token_pattern = re.compile(rb'\b[0-9]{6,12}:[A-Za-z0-9_-]{30,}\b')
for name, data in entries.items():
    if token_pattern.search(data):
        raise SystemExit('Potential embedded Telegram credential in ' + name)
inventory = {name: hashlib.sha256(data).hexdigest() for name, data in sorted(entries.items())}
entries['SOURCE_SHA256.json'] = (json.dumps(inventory, indent=2, ensure_ascii=False) + '\n').encode()
output.parent.mkdir(parents=True, exist_ok=True)
with zipfile.ZipFile(output, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
    for name, data in sorted(entries.items()):
        archive.writestr(name, data)
with zipfile.ZipFile(output) as archive:
    if archive.testzip() is not None:
        raise SystemExit('ZIP integrity failure')
    for name, expected in inventory.items():
        if hashlib.sha256(archive.read(name)).hexdigest() != expected:
            raise SystemExit('SHA256 mismatch: ' + name)
print(json.dumps({'files':len(entries),'bytes':output.stat().st_size,'sha256':hashlib.sha256(output.read_bytes()).hexdigest(),'output':str(output)}))
