"""Read a source-bearing .app in memory. Never unpack files into the project."""
import json
import os
from pathlib import Path
import sys
from urllib.parse import unquote
import zipfile


def sources(root):
    files = {}
    for base, dirs, names in os.walk(root):
        dirs[:] = [d for d in dirs if d not in {'.git', '.claude', '.alpackages', 'node_modules',
                                               '.output', '.snapshots', 'bin', 'obj'}
                   and not (Path(base) / d / 'app.json').exists()]
        for name in names:
            if name.lower().endswith('.al'):
                file = Path(base) / name
                if file.is_symlink() or not file.resolve().is_relative_to(root.resolve()):
                    raise ValueError('Linked AL source')
                files[file.relative_to(root).as_posix()] = file
    return files


def read_reference(root, package):
    remaining = sources(root)
    if not remaining:
        raise ValueError('Missing project sources')
    with zipfile.ZipFile(package) as archive:
        entries = archive.infolist()
        if len(entries) > 25000 or sum(item.file_size for item in entries) > 512 * 1024**2:
            raise ValueError('Package exceeds inspection limits')
        if archive.namelist().count('SymbolReference.json') != 1:
            raise ValueError('Expected one SymbolReference.json')
        for item in entries:
            name = unquote(item.filename, errors='strict').replace('\\', '/')
            if not name.lower().endswith('.al'):
                continue
            file = remaining.pop(name[4:], None) if name.startswith('src/') else None
            if not file or file.read_text(encoding='utf-8-sig') != archive.read(item).decode('utf-8-sig').replace('\r\n', '\n'):
                raise ValueError('Package source mismatch: ' + name)
        if remaining:
            raise ValueError('Package lacks matching AL sources')
        return json.loads(archive.read('SymbolReference.json').decode('utf-8-sig'))


def objects(namespace, key):
    yield from namespace.get(key, [])
    for child in namespace.get('Namespaces', []):
        yield from objects(child, key)


def summarize(ref):
    tables = {}
    for table in objects(ref, 'Tables'):
        props = {p['Name']: p['Value'] for p in table.get('Properties', [])}
        if table['Id'] in tables:
            raise ValueError('Duplicate table ID')
        tables[table['Id']] = dict(id=str(table['Id']), name=table['Name'].lower(),
                                   temporary=props.get('TableType') == 'Temporary',
                                   inherent=props.get('InherentPermissions', ''), grants=[])
    for kind in ('PermissionSets', 'PermissionSetExtensions'):
        for role in objects(ref, kind):
            for entry in role.get('Permissions', []):
                if entry.get('PermissionObject', 0) != 0 or entry.get('Id') not in tables:
                    continue
                rights = ''.join(op for bit, op in enumerate('RIMD-rimd')
                                 if op != '-' and entry['Value'] & (1 << bit))
                if rights:
                    tables[entry['Id']]['grants'].append(dict(role=role['Name'], rights=rights))
    return dict(identity=[ref[k] for k in ('AppId', 'Name', 'Publisher', 'Version')], tables=list(tables.values()))


if __name__ == '__main__':
    try:
        print(json.dumps(summarize(read_reference(Path(sys.argv[1]), Path(sys.argv[2])))))
    except Exception as error:
        sys.exit('Cannot verify compiled symbols: ' + str(error))
