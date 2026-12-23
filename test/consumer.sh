#!/usr/bin/env bash
# Installs the phone into a brand-new shadcn app the way a customer would, then
# type-checks and builds that app. Catches what the repo's own aliases hide:
# a missing type file, an undeclared import, a wrong install path.
set -euo pipefail

repo=$(cd "$(dirname "$0")/.." && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

cd "$repo"
npx shadcn build -o "$work/r" > /dev/null
npm pack --pack-destination "$work" > /dev/null
tarball=$(ls "$work"/*.tgz)
shadcn="shadcn@$(node -p "require('./node_modules/shadcn/package.json').version")"

cd "$work"
npx -y "$shadcn" init -t vite -b radix -n app --no-monorepo -y button input badge < /dev/null
cd app

# The composed item pulls its pieces from the published site, so add it first,
# then overwrite every piece with this checkout's copy.
npx -y "$shadcn" add "$work/r/phone.json" -y < /dev/null
pieces=$(find "$work/r" -name '*.json' ! -name phone.json ! -name registry.json)
npx -y "$shadcn" add $pieces -y --overwrite < /dev/null

# The items install the engine from GitHub; test this checkout's build instead.
npm install --no-audit --no-fund "$tarball"

cat > src/App.tsx <<'APP'
import { VoipPhoneProvider } from "@voipappz/phone"
import { CallButton } from "@/components/voipappz/call-button"
import { Phone } from "@/components/voipappz/phone"
import { PhoneDiagnostics } from "@/components/voipappz/phone-diagnostics"

export default function App() {
  return (
    <VoipPhoneProvider getPhoneToken={async () => (await fetch("/api/phone-token")).json()} autoConnect={false}>
      <CallButton number="200" />
      <Phone />
      <PhoneDiagnostics />
    </VoipPhoneProvider>
  )
}
APP

for file in "$repo"/registry/components/voipappz/*.tsx; do
  case "$file" in *.test.tsx) continue ;; esac
  cmp -s "$file" "src/components/voipappz/$(basename "$file")" || { echo "Installed $(basename "$file") differs from this checkout" >&2; exit 1; }
done
npm run build
echo "Consumer install OK"
