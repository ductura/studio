#!/usr/bin/env bash
# Instalacija paketa sustava na GitHubovu računalu: scripts/paketi.sh <naredba koja zove apt>.
# Azureovo zrcalo zna slati toliko sporo da instalacija traje i pola sata, a apt tada ne prelazi na drugo jer veza radi.
# Zato svaki pokušaj ima rok, a nakon prvog neuspjeha uzima se glavni poslužitelj Ubuntua. Preuzeto ostaje za idući pokušaj.
set -u
ROK=${ROK:-300}
echo 'Acquire::http::Timeout "20"; Acquire::Retries "3";' | sudo tee /etc/apt/apt.conf.d/99studio >/dev/null
for pokusaj in 1 2 3; do
  sudo env "PATH=$PATH" timeout -k 20 "$ROK" "$@" && exit 0
  echo "::warning::Instalacija paketa, pokušaj $pokusaj nije uspio."
  sudo dpkg --configure -a || true
  sudo find /etc/apt -type f \( -name '*.list' -o -name '*.sources' -o -name 'apt-mirrors.txt' \) -exec sed -i 's|azure\.archive\.ubuntu\.com|archive.ubuntu.com|g' {} +
done
exit 1
