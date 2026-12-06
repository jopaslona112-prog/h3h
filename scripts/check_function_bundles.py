"""Import compiled function entrypoints offline, catching omitted dependencies."""
from pathlib import Path
import subprocess,sys,tempfile,zipfile

source=Path(sys.argv[1]).resolve()
names=['visit','letter','health','admin-auth','content','media']
with tempfile.TemporaryDirectory(prefix='h3h-function-check-') as temporary:
    root=Path(temporary).resolve()
    for name in names:
        target=root/name
        with zipfile.ZipFile(source/(name+'.zip')) as archive:
            if archive.testzip() is not None: raise SystemExit('Invalid function ZIP: '+name)
            for member in archive.namelist():
                if not (target/member).resolve().is_relative_to(target):
                    raise SystemExit('Unsafe path in function ZIP: '+name)
            archive.extractall(target)
    code="""
import {access} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
globalThis.fetch=()=>{throw Error('Network disabled during function import verification');};
for(const name of ['visit','letter','health','admin-auth','content','media']){
  const base=join(process.argv[1],name);
  let entry=join(base,name+'.mjs');
  try{await access(entry);}catch{entry=join(base,'netlify/functions',name+'.mjs');}
  await import(pathToFileURL(entry));
}
console.log('PASS: six compiled function entrypoints import with network disabled.');
"""
    result=subprocess.run(['node','--input-type=module','-e',code,str(root)],check=False)
    if result.returncode: raise SystemExit(result.returncode)
