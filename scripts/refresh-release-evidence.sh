#!/bin/sh
set -eu

root=$(cd "$(dirname "$0")/.." && pwd)
record=${RECORD_AGENT_EVIDENCE_BIN:-"$root/scripts/record-agent-evidence.sh"}

usage() {
	cat <<'EOF'
Usage: scripts/refresh-release-evidence.sh [options]

Refresh stale or missing behavior recordings in a real interactive terminal.
vaultx will prompt for the authenticator code before Ollama Cloud runs.

Options:
  --model <name>       Ollama model (default: deepseek-v4.1-flash)
  --runs <n>           Runs per case (default: 3)
  --parallel <n>       Cases to run at the same time (default: 1)
  --skill <name>       Refresh every case for one skill
  --failed-from <where> Retry cases that failed in a prior comparison
  --case <skill#eval>  Refresh one case; repeat for several cases
  --list-models        Print available models and exit
  --help               Show this help

With no --skill or --case, every stale or missing recording is refreshed.
EOF
}

case "${1:-}" in
-h|--help)
	usage
	exit 0
	;;
esac

cd "$root"
exec "$record" "$@"
