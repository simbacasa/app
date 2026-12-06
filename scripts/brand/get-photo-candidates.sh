#!/bin/bash
# Downloads candid sample-photo candidates (Unsplash License) and pushes them
# to a separate branch so Claude can review them. Doesn't touch your working copy.
set -e
cd ~/Desktop/SimbaCasa/website
[ -d .git ] || cd app
git fetch origin claude/project-thread-zexouk
rm -rf /tmp/sc-photos; git worktree prune
git worktree add -f /tmp/sc-photos -B claude/v31-photo-candidates origin/claude/project-thread-zexouk
mkdir -p /tmp/sc-photos/candidates && cd /tmp/sc-photos/candidates
for p in ILwWjJ2Y-Cg:coffee-pour PS7SeQ-LELY:table-group QSUD-V7Vyuo:tall-window wGtK3-JzSC4:women-table apq6sN79pec:man-bottle TIqih0Rh4_A:misc-a cfQmcc_DdQY:curtains-sun aSIwxclz8nw:bedroom-skylight 8p33K3DGGPI:desk-window oklBUMr5LQA:windowsill NhNccu6YZAE:attic-bedroom WQbtVXE1EYc:window-curtains ZxA5BfskVMw:woman-kitchen 1ib6oWrZwS8:misc-b vsgCACYJd40:dishes UI2LfsSeiW0:woman-window-table wFoo0y1Hr58:group-kitchen 8-56D4-e2vo:couple-cooking gxg7el3BRWE:record-books Lfby5twGKb0:records-wall 6krylyiVV2w:candles-dinner 36SwPD6jIlc:record-player K2pdQIcFXfo:table-record AbEVonOWqTg:chair-desk GszQGurX3x0:candles-table qzgw93YsuAs:berlin-balconies JfKEZP57ync:green-balconies qHN8RAhIC54:plants-wall; do
  id=${p%%:*}; name=${p#*:}
  curl -sL -m 60 -o "$name.jpg" "https://unsplash.com/photos/$id/download?force=true" || true
  if file "$name.jpg" | grep -q JPEG; then sips -Z 1400 "$name.jpg" >/dev/null; echo "ok   $name ($id)"; echo "$name $id" >> SOURCES.txt; else rm -f "$name.jpg"; echo "skip $name ($id)"; fi
done
cd /tmp/sc-photos && git add candidates && git commit -qm "Photo candidates for V3.1 (Unsplash License, review only)"
GH=$(ls /tmp/gh*/bin/gh /tmp/gh*/gh 2>/dev/null | head -1)
if [ -n "$GH" ]; then git -c credential.helper= -c credential.helper="!$GH auth git-credential" push -f origin claude/v31-photo-candidates; else git push -f origin claude/v31-photo-candidates; fi
echo "DONE"
