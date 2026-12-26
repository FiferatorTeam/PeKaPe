"""Skraca plik z opóźnieniami do tego, co pokazuje aplikacja. Użycie: python3 zywo.py updates.json zywo.gz"""
import datetime as D, gzip, json, sys
j = json.load(open(sys.argv[1], encoding='utf-8'))
now = D.datetime.fromisoformat(j['timestamp'][:19] + j['timestamp'][-6:]).timestamp()
day = D.datetime.fromtimestamp(now, D.timezone.utc).date()
first, out = str(day - D.timedelta(1)), []
for u in j['trip_updates']:
    sd = u['start_date']
    if sd < first: continue
    base = D.datetime.fromisoformat(sd + 'T00:00:00+00:00').timestamp()
    sec = lambda v: round(D.datetime.fromisoformat(v).timestamp() - base) if v else None
    s, last = [], None
    for x in u.get('stop_times') or []:
        a, d = sec(x.get('arrival')), sec(x.get('departure'))
        s += [x['stop_sequence'], (1 if x.get('confirmed') else 0) | (2 if x.get('cancelled') else 0), a, d]
        last = max(v for v in (a, d, last) if v is not None) if (a, d, last) != (None, None, None) else None
    if last is not None and base + last < now - 3 * 3600: continue   # dawno dojechał
    out.append([u['trip_id'], sd, u.get('agency_id', ''), u.get('numbers') or [], (1 if u.get('cancelled') else 0) | (2 if u.get('detour') else 0), s])
if len(out) < 1: sys.exit('Brak danych o pociągach')
b = gzip.compress(json.dumps({'t': j['timestamp'], 'u': out}, separators=(',', ':')).encode(), 9)
open(sys.argv[2], 'wb').write(b); print(len(out), 'pociągów,', len(b) // 1024, 'KB')
