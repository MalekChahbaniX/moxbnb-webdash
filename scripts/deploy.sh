#!/usr/bin/env bash
# Deploy the website on the server.
#
# Usage (from the moxbnb-webdash folder):
#   bash scripts/deploy.sh                # deploy the current branch
#   bash scripts/deploy.sh <branch-name>  # switch to <branch-name> and deploy it
#
# Steps: fetch the code, install dependencies, build, restart the PM2 process
# that runs this folder. The site keeps running if the build fails.
set -euo pipefail

cd "$(dirname "$0")/.."
APP_DIR="$(pwd)"
BRANCH="${1:-$(git rev-parse --abbrev-ref HEAD)}"

echo "==> Code: branch $BRANCH"
git fetch origin "$BRANCH"
git checkout "$BRANCH"
git pull --ff-only origin "$BRANCH"
echo "    commit: $(git log --oneline -1)"

echo "==> Dependencies"
npm ci --include=dev --no-audit --no-fund

echo "==> Build (the running site is not touched if this fails)"
npm run build

echo "==> Restart"
PM2_ID="$(pm2 jlist 2>/dev/null | node -e '
  let s = ""; process.stdin.on("data", d => s += d).on("end", () => {
    try {
      const p = JSON.parse(s).find(x => x.pm2_env && x.pm2_env.pm_cwd === process.argv[1]);
      if (p) process.stdout.write(String(p.pm_id));
    } catch {}
  });' "$APP_DIR")"
if [ -n "$PM2_ID" ]; then
  pm2 restart "$PM2_ID" --update-env
else
  echo "    No PM2 process found for $APP_DIR: restart it with: pm2 restart moxbnb-web"
  exit 1
fi
sleep 3
pm2 describe "$PM2_ID" | grep -E "status|restarts" | head -2
echo "    Done. Open https://moxbnb.com to check."
