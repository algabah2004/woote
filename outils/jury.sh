#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
service=woote-tunnel
if [[ ${1:-} == workslocal ]]; then
  service=woote-direct
  if ! systemctl --user is-active --quiet "$service"; then
    dossier="$PWD/donnees/relais"
    mkdir -p "$dossier"
    npm install --prefix "$dossier" --ignore-scripts --no-audit --no-fund workslocal@0.1.3
    systemd-run --user --collect --unit="$service" --working-directory="$dossier" --setenv=HOME="$dossier" "$(command -v node)" "$dossier/node_modules/workslocal/dist/index.js" http 8092
  fi
elif ! systemctl --user is-active --quiet woote-tunnel; then
  systemd-run --user --collect --unit=woote-tunnel -p Restart=on-failure -p RestartSec=10 "$HOME/.local/bin/cloudflared" tunnel --no-autoupdate --protocol http2 --url http://127.0.0.1:8092
else
  # Après la veille, le processus peut tourner avec une adresse révoquée.
  instance=$(systemctl --user show "$service" -p InvocationID --value)
  if journalctl --user "_SYSTEMD_INVOCATION_ID=$instance" -n 25 -o cat --no-pager | grep -F 'Tunnel not found' >/dev/null; then
    systemctl --user restart woote-tunnel
  fi
fi
for n in {1..40}; do
  instance=$(systemctl --user show "$service" -p InvocationID --value)
  domaine=$(journalctl --user "_SYSTEMD_INVOCATION_ID=$instance" -o cat --no-pager | grep -oE '[a-z0-9-]+\.(trycloudflare\.com|workslocal\.exposed)' |tail -1 || true)
  if [[ -n "$domaine" ]]; then
    node outils/relier-voix.mjs "$domaine"
    systemctl --user stop woote-jury 2>/dev/null || true
    systemd-run --user --collect --unit=woote-jury -p Restart=on-failure --working-directory="$PWD" --setenv=WOOTE_INVITATION="$domaine" "$(command -v node)" serveur/jury.js
    echo "Présentation avec QR http://localhost:8090/pitch.html"
    echo "Mairie locale http://localhost:8090/?mairie=1"
    echo "Mairie distante https://$domaine/?mairie=1"
    echo "Formulaire https://$domaine/village.html"
    exit 0
  fi
  sleep 1
done
echo "Le tunnel n'a pas fourni d'adresse." >&2
exit 1
