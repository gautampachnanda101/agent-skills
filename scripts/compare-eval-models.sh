#!/bin/sh
# Starts the compare-eval-models wizard. If OPENAI_API_KEY is unset, vaultx
# supplies it from the reference in OLLAMA_VAULT_REF (default vault:ollama/key)
# and prompts for your authenticator code in this terminal; everything after
# that is the wizard. The value is never printed or written to a file.
#
# Usage: scripts/compare-eval-models.sh [options]   (--help lists the options)
set -eu

root=$(cd "$(dirname "$0")/.." && pwd)
wizard="$root/scripts/compare-eval-models.mjs"

case "${1:-}" in -h | --help) exec node "$wizard" --help ;; esac
[ -z "${OPENAI_API_KEY:-}" ] || exec node "$wizard" "$@"

command -v vaultx >/dev/null 2>&1 || {
	echo "Set OPENAI_API_KEY, or install vaultx and store the key as ollama/key." >&2
	exit 2
}
# vaultx reads vaultx.env from the current directory; the file holds only a reference.
scratch=$(mktemp -d "${TMPDIR:-/tmp}/compare-eval-models.XXXXXX")
trap 'rm -rf "$scratch"' EXIT
printf 'OPENAI_API_KEY=%s\n' "${OLLAMA_VAULT_REF:-vault:ollama/key}" >"$scratch/vaultx.env"
status=0
(cd "$scratch" && vaultx run -- node "$wizard" "$@") || status=$?
exit "$status"
