#!/bin/bash
# Zapisuje folder jako jedyny commit na osobnej gałęzi, żeby repozytorium nie rosło. Użycie: publikuj.sh gałąź folder
set -euo pipefail
G=$(mktemp -d); export GIT_INDEX_FILE="$G/index"
git --work-tree="$2" add -A -f .
C=$(git -c user.name='PeKaPe' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' commit-tree "$(git write-tree)" -m "Dane $(date -u +%FT%H:%MZ)")
git push -f origin "$C:refs/heads/$1"
