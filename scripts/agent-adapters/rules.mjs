/**
 * How a held command rule (ask or deny) matches, the same way for every
 * adapter. A rule such as "terraform apply" holds `terraform apply`, and
 * also `terraform -chdir=infra apply`, where options come before the
 * subcommand. Each part of a compound command is checked on its own.
 */

const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The parts of a shell command, split at ;, &&, ||, |, &, and newlines. */
export function commandParts(command) {
  return String(command ?? '').split(/&&|\|\||[;|&\n]/).map(part => part.trim()).filter(Boolean);
}

/** Whether a rule such as "terraform apply" holds this command. */
export function holds(rule, command) {
  const [first, ...rest] = rule.trim().split(/\s+/);
  const pattern = rest.length
    ? new RegExp(`^${escape(first)}(?:\\s+\\S+)*?\\s+${rest.map(escape).join('\\s+')}(?:\\s|$)`)
    : new RegExp(`^${escape(first)}(?:\\s|$)`);
  return commandParts(command).some(part => pattern.test(part));
}

/** Claude Code permission rules for a held command: the prefix form, and
 * the form with options before the subcommand. */
export function claudeRules(rule) {
  const [first, ...rest] = rule.trim().split(/\s+/);
  return rest.length ? [`Bash(${rule.trim()} *)`, `Bash(${first} * ${rest.join(' ')} *)`] : [`Bash(${first} *)`];
}
