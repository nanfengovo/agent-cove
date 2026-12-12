"""Generate the public observatory cast. Usage:
blender -b --factory-startup --python-exit-code 1 -P art/crew.py
Append -- codex to rebuild a single seat. Add --blend after -- for native files.
"""
from pathlib import Path
import sys
import bpy

# hair root, midtone, tip, outline, jacket, shadow, highlight, shirt, trim, accent, iris
crew = {
    'codex':    '103345 206467 58c9a5 102933 17706b 102632 42aca2 fff3d8 ebad67 6ae4c9 1b9ca2',
    'gemini':   'a54742 ff995f ffd891 712c3a 574776 292744 a679a5 fff5e2 f5b85a 6ce6de 198c87',
    'deepseek': '657d94 c8dbe1 e7ffff 434365 345770 183144 459484 f9fbf1 eebb67 9dedde b07822',
    'claude':   '3c1a4d 743c80 e096b9 301737 703d76 2e294e b883a8 ffe5d8 fbc597 ff99b8 bf4a75',
    'kimi':     '633625 a86236 ffbd65 56272a b63639 532f3f eb7e5c fff8e7 fddda8 6cd59f 3d9948',
    'qwen':     '411528 9c2645 ef8072 431439 353148 421e36 9a3550 fff0d4 f7b65c dbc0ff 7554ac',
}

folder=Path(__file__).resolve().parent
output=folder.parent/'public'/'models'
output.mkdir(parents=True,exist_ok=True)
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
selected=[k for k in args if not k.startswith('--')] or list(crew)
for name in selected:
    prefix='' if name=='deepseek' else name+'-'
    for part in ['head','body']:
        source=folder/(part+'.py')
        scope=dict(__file__=str(source), style=list(crew).index(name), title=name,
                   palette_hex=crew[name].split(), glb=output/(prefix+part+'.glb'))
        exec(compile(source.read_text(),str(source),'exec'),scope)
        if '--blend' in args:
            bpy.ops.wm.save_as_mainfile(filepath=str(folder/f'{name}-{part}.blend'),compress=True)
