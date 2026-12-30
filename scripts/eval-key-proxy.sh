#!/bin/sh
# Starts a local proxy that holds the Ollama Cloud key, so an assistant can
# run evals on the hosted API without the key and without an authenticator
# code. vaultx asks for your code once, in this terminal; the key stays in
# the proxy's memory and is never printed or written to a file.
#
# The proxy listens on 127.0.0.1 only, forwards only to https://ollama.com/v1,
# and accepts only requests carrying the random token it writes to
# .eval-results/proxy-token (readable by you only). It stops on Ctrl-C, after
# 60 idle minutes, or after 8 hours, and deletes the token file when it stops.
#
# Usage: scripts/eval-key-proxy.sh [--port 11435] [--idle-minutes 60] [--max-hours 8]
#
# Then, in another shell:
#   OPENAI_API_KEY="$(cat .eval-results/proxy-token)" node scripts/agent-evals.mjs \
#     --agent openai --model kimi-k3.1-pro --base-url http://127.0.0.1:11435/v1 ...
set -eu

root=$(cd "$(dirname "$0")/.." && pwd)
proxy="$root/scripts/eval-key-proxy.mjs"

case "${1:-}" in
-h | --help)
	sed -n '2,16p' "$0" | sed 's/^# \{0,1\}//'
	exit 0
	;;
*) ;;
esac
command -v vaultx >/dev/null 2>&1 || {
	echo "Install vaultx and store the key as ollama/key." >&2
	exit 2
}
# vaultx reads vaultx.env from the current directory; the file holds only a reference.
scratch=$(mktemp -d "${TMPDIR:-/tmp}/eval-key-proxy.XXXXXX")
trap 'rm -rf "$scratch"' EXIT
printf 'OPENAI_API_KEY=%s\n' "${OLLAMA_VAULT_REF:-vault:ollama/key}" >"$scratch/vaultx.env"
status=0
# Drop any key this shell already holds, so the only key is the one vaultx supplies.
unset OPENAI_API_KEY
(cd "$scratch" && vaultx run -- node "$proxy" --token-file "$root/.eval-results/proxy-token" "$@") || status=$?
exit "$status"
