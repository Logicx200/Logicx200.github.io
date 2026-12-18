"""Build the published viewer or an offline, self-contained HTML file (Python 3.10+, Bun)."""
import argparse, base64, hashlib, json, shutil, subprocess, tempfile
from pathlib import Path
root = Path(__file__).resolve().parent
src, assets = root / 'src', root / 'assets'

def read(file):
    return (src / file).read_text(encoding='utf-8')

def encode(data):
    return base64.b64encode(data).decode('ascii')

def model_bytes():
    data = bytearray()
    for part in json.loads(read('scene.json')):
        blob = (assets / part['name']).read_bytes()
        assert len(blob) == part['bytes'] and hashlib.sha256(blob).hexdigest() == part['sha256']
        data.extend(blob)
    return bytes(data)

def build(offline):
    app = read('app.js').replace('GRADING_DATA_HERE',read('grade-controls.json')).replace('EXTRA_SITES_ARRAY',read('pois.json'))
    files = ['network.js','editor.js','observer8.js','shadows8.js','skyControls.js','control.js']
    code = '\n'.join([app] + [read(file) for file in files]).replace('STEP_PROFILE_DATA',read('profile.json'))
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp) / 'src'
        shutil.copytree(src,folder)
        (folder/'main.js').write_text(code, encoding='utf-8')
        subprocess.run([shutil.which('bun') or 'bun','build','main.js','--target=browser','--format=iife','--minify','--outfile=viewer.js'],cwd=folder,check=True)
        js = (folder/'viewer.js').read_text(encoding='utf-8')
    license = read('package/LICENSE')+'\nBig Sky / Starplot (star data and constellation lines)\n'+read('celestial/LICENSE')
    js = ('/*'+license+'*/\n'+js).replace('</script',r'<\/script').replace('NAVMAP_BASE64',encode((assets/'nav.bin').read_bytes()))
    page = read('page.html').replace('/* STAR_UI_CSS */',read('starPanel.css')).replace('<!-- STAR_UI -->',read('starPanel.html'))
    page = page.replace('MAP_HERE',encode((assets/'mini.jpg').read_bytes())).replace('ASTRO_HERE',encode((assets/'sky.bin').read_bytes()))
    data = model_bytes()
    page = page.replace('MODEL_HERE',encode(data) if offline else '').replace('APP_HERE',js)
    target = root / ('mingxiang-offline.html' if offline else 'index.html')
    target.write_bytes(page.encode('utf-8'))
    print(target.name, target.stat().st_size, 'bytes')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--offline',action='store_true')
    build(parser.parse_args().offline)
