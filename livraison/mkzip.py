import zipfile, pathlib
files = ['README.md', 'LICENSE', 'constat.md', 'BILAN.md', 'DEMO.md', 'CHECKLIST.md', 'national.ps1']
EXCLUS = {'__pycache__', 'bin', 'obj', '.git', 'logs', 'node_modules', 'dist', '.angular'}
for d in ['.claude/skills/greenskill-analyser', 'pieges', 'test_aveugle', 'mesures', 'atelier', 'interface', 'sujet_national', 'sujet_national-corrige',
          'open_source/microblog', 'open_source/microblog-corrige']:
    files += [p.as_posix() for p in pathlib.Path(d).rglob('*')
              if p.is_file() and not EXCLUS & set(p.parts) and p.suffix != '.db']
for lic in ['open_source/microblog/LICENSE', 'open_source/microblog-corrige/LICENSE']:
    assert lic in files, 'licence MIT manquante : ' + lic
with zipfile.ZipFile('livraison/greenskill-secours.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    for f in files:
        z.write(f, 'greenskill/' + f)
z = zipfile.ZipFile('livraison/greenskill-secours.zip')
print('erreur:', z.testzip())
for i in z.infolist(): print(i.filename, i.file_size)
print(len(z.infolist()), 'fichiers')
