#!/bin/sh
set -eu

root=$(cd "$(dirname "$0")/.." && pwd)
compare=${COMPARE_EVAL_MODELS_BIN:-"$root/scripts/compare-eval-models.sh"}

model=deepseek-v4.1-flash
runs=3
parallel=1
skill=
failed_from=
cases=
list_models=false

usage() {
	cat <<'EOF'
Usage: scripts/record-agent-evidence.sh [options]

Record genuine behavior evidence with Ollama Cloud, in three passes by
default. The wrapper uses vaultx and prompts for the authenticator code.

Options:
  --model <name>       Ollama model (default: deepseek-v4.1-flash)
  --runs <n>           Runs per case (default: 3)
  --parallel <n>       Cases to run at the same time (default: 1)
  --skill <name>       Record every case for one skill
  --failed-from <where> Retry cases that failed in a prior comparison
  --case <skill#eval>  Record one case; repeat for several cases
  --list-models        Print available models and exit
  --help               Show this help

With no --skill or --case, stale or missing recordings are recorded.
EOF
}

set -- "$@"
while [ "$#" -gt 0 ]; do
	case "$1" in
		--model)
			[ "$#" -ge 2 ] || { echo "record-agent-evidence: --model needs a value" >&2; exit 2; }
			model=$2
			shift 2
			;;
		--runs)
			[ "$#" -ge 2 ] || { echo "record-agent-evidence: --runs needs a value" >&2; exit 2; }
			runs=$2
			shift 2
			;;
		--parallel)
			[ "$#" -ge 2 ] || { echo "record-agent-evidence: --parallel needs a value" >&2; exit 2; }
			parallel=$2
			shift 2
			;;
		--skill)
			[ "$#" -ge 2 ] || { echo "record-agent-evidence: --skill needs a value" >&2; exit 2; }
			[ -z "$skill" ] || { echo "record-agent-evidence: --skill may be specified only once" >&2; exit 2; }
			skill=$2
			shift 2
			;;
		--failed-from)
			[ "$#" -ge 2 ] || { echo "record-agent-evidence: --failed-from needs a value" >&2; exit 2; }
			[ -z "$failed_from" ] || { echo "record-agent-evidence: --failed-from may be specified only once" >&2; exit 2; }
			failed_from=$2
			shift 2
			;;
		--case)
			[ "$#" -ge 2 ] || { echo "record-agent-evidence: --case needs a value" >&2; exit 2; }
			cases="${cases}${cases:+ }$2"
			shift 2
			;;
		--list-models)
			list_models=true
			shift
			;;
		-h|--help)
			usage
			exit 0
			;;
		*)
			echo "record-agent-evidence: unknown argument: $1" >&2
			usage >&2
			exit 2
			;;
	esac
done

case "$runs" in ''|*[!0-9]*|0) echo "record-agent-evidence: --runs must be a whole number of 1 or more" >&2; exit 2 ;; esac
case "$parallel" in ''|*[!0-9]*|0) echo "record-agent-evidence: --parallel must be a whole number of 1 or more" >&2; exit 2 ;; esac
case "$skill" in ''|*[a-z0-9-]*) ;; *) echo "record-agent-evidence: invalid --skill value" >&2; exit 2 ;; esac

if [ "$list_models" = true ]; then
	exec "$compare" --list-models --yes
fi

args="--model $model --runs $runs --parallel $parallel --record --yes"
if [ -n "$skill" ]; then
	args="$args --skill $skill"
fi
if [ -n "$failed_from" ]; then
	args="$args --failed-from $failed_from"
fi

old_ifs=$IFS
IFS=' '
for case_value in $cases; do
	args="$args --case $case_value"
done
IFS=$old_ifs

# Word splitting is intentional here: values are simple names and skill#eval IDs.
# shellcheck disable=SC2086
exec $compare $args
