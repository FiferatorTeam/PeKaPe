#!/bin/bash
# Sprawdza klucz API vagonWEB: limit i kilka pociągów PKP Intercity. Klucz jest w sekrecie VAGONWEB_KEY, nigdy w kodzie.
[ -n "$VAGONWEB_KEY" ] || { echo "Brak sekretu VAGONWEB_KEY"; exit 1; }
B=https://www.vagonweb.cz/api/v1
q(){ curl -sS -G --max-time 30 -o /tmp/o.json -w '%{http_code}' -A 'PeKaPe (FiferatorTeam@gmail.com)' -H "X-API-Key: $VAGONWEB_KEY" "$@"; }
c=$(q "$B/status/"); echo "status: $c"; head -c 600 /tmp/o.json; echo
[ "$c" = 200 ] || exit 1
OP=""; for o in PKPIC "PKP IC" IC; do c=$(q "$B/train/" --data-urlencode "operator=$o" --data-urlencode "number=83112"); echo "operator '$o': $c $(head -c 200 /tmp/o.json | tr '\n' ' ')"; sleep 3; [ "$c" = 200 ] && { OP=$o; break; }; done
[ -n "$OP" ] || exit 0
for n in 83112 81106 37108 38156; do c=$(q "$B/train/" --data-urlencode "operator=$OP" --data-urlencode "number=$n"); echo "$n: $c"
 [ "$c" = 200 ] && jq -c '.trains[]|{d:[.designations[]?|[.operator,.category,.number]],f:[.formations[]?|{validity,updated,v:[.vehicles[]?|{position,alternative,operator,type,code,series,classes}][0:4]}][0:2]}' /tmp/o.json | head -c 1500; echo; sleep 3; done
