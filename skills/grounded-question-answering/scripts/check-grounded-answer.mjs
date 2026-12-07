#!/usr/bin/env node
/**
 * Checks the citation contract of a grounded-question-answering reply.
 * It cannot decide whether the cited evidence is true. It enforces that:
 *   - required answer sections exist
 *   - every non-heading bullet in evidence-bearing sections ends in one or
 *     more valid citations
 *   - every citation resolves to a Sources entry
 *   - a source has a title, locator, and URL/path; no placeholder remains
 *   - podcasts/blogs are not used as factual support
 * Usage: node check-grounded-answer.mjs [--json] <answer.md>
 * Exits 1 on any problem, 2 on bad usage. Zero dependencies.
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const SECTIONS = ['answer', 'basis and confidence', 'conflicts and gaps', 'sources'];
const PLACEHOLDER = /\b(TODO|FIXME|TBD|XXX|insert citation|add source)\b/i;
const LOCATOR = /(?:https?:\/\/|(?:^|[\s`])(?:\.{0,2}\/)?[\w.-]+\/[^\s,`]+|\.md|\.js|\.ts|\.py|\.go|\.java|\.pdf|\.docx|\.xlsx|\.csv|\.ya?ml|\.json|:\d+(?:-\d+)?|section\s+\d|page\s+\d|sheet\s+|cell[s]?\s+[A-Z])/i;

export function sections(text) {
  const found = new Map();
  for (const [heading, name] of [...text.matchAll(/^##\s+(.+?)\s*$/gmi)].map(match => [match[0], match[1]])) {
    void heading;
    const start = [...text.matchAll(/^##\s+(.+?)\s*$/gmi)].find(match => match[1] === name)?.index;
    if (start === undefined) continue;
    const rest = text.slice(start + `## ${name}`.length).replace(/^\r?\n/, '');
    const end = /^##\s+/m.exec(rest)?.index ?? rest.length;
    found.set(name.toLowerCase().trim(), rest.slice(0, end));
  }
  return found;
}

export function sources(text) {
  const body = sections(text).get('sources') ?? '';
  const found = new Map();
  for (const line of body.split('\n')) {
    const match = /^-\s+\[(S\d+)\]\s+(.+)$/i.exec(line.trim());
    if (match) found.set(match[1].toUpperCase(), match[2]);
  }
  return found;
}

export function checkAnswer(text) {
  const problems = [];
  const foundSections = sections(text);
  for (const section of SECTIONS) {
    if (!foundSections.has(section)) problems.push({ rule: 'section', message: `missing "## ${section}" section` });
  }
  if (PLACEHOLDER.test(text)) problems.push({ rule: 'placeholder', message: 'placeholder text remains in the answer' });

  const sourceMap = sources(text);
  if (foundSections.has('sources') && !sourceMap.size) problems.push({ rule: 'sources', message: 'Sources has no numbered source entries' });
  for (const [id, value] of sourceMap) {
    if (!LOCATOR.test(value)) problems.push({ rule: 'locator', message: `${id} has no URL, path, section, page, sheet, region, or line locator` });
    if (/\b(blog|podcast)\b/i.test(value) && !/\b(lead only|not factual support)\b/i.test(value)) {
      problems.push({ rule: 'source-type', message: `${id} is labelled blog/podcast but does not say it is lead-only and not factual support` });
    }
  }

  const citations = [];
  for (const name of ['answer', 'basis and confidence', 'conflicts and gaps']) {
    const body = foundSections.get(name) ?? '';
    const bullets = [];
    let bullet = '';
    for (const raw of body.split('\n')) {
      const line = raw.trim();
      if (/^[*-]\s+/.test(line)) {
        if (bullet) bullets.push(bullet);
        bullet = line;
      } else if (bullet && line && !/^(?:```|~~~|#)/.test(line)) {
        bullet += ` ${line}`;
      } else if (!line && bullet) {
        bullets.push(bullet);
        bullet = '';
      }
    }
    if (bullet) bullets.push(bullet);
    for (const statement of bullets) {
      if (/^[*-]\s+(?:to resolve|evidence needed|needed to resolve|(?:the|both|all) bundled checks?\b|unchecked (?:source)?:|process limit:|verification limit:|unverified:|not verified(?: in this session)?:|confidence:|no exact normative (?:section|locator)\b)/i.test(statement)) continue;
      const matches = [...statement.matchAll(/\[((?:S\d+(?::[^\]]+)?)(?:\s*,\s*S\d+(?::[^\]]+)?)*)\]/gi)];
      if (!matches.length) {
        problems.push({ rule: 'citation', message: `${name}: a factual statement has no [S<n>] citation: ${statement.slice(0, 90)}` });
        continue;
      }
      for (const match of matches) citations.push(...(match[1].match(/S\d+/gi) ?? []).map(id => id.toUpperCase()));
    }
  }
  for (const id of citations) {
    if (!sourceMap.has(id)) problems.push({ rule: 'citation-target', message: `citation [${id}] has no matching Sources entry` });
  }
  for (const [id, value] of sourceMap) {
    if (!citations.includes(id) && !/lead only|not factual support/i.test(value)) problems.push({ rule: 'unused-source', message: `${id} is listed but never cited` });
  }
  return problems;
}

function main() {
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  const files = args.filter(arg => arg !== '--json');
  if (files.length !== 1) {
    console.error('Usage: node check-grounded-answer.mjs [--json] <answer.md>');
    process.exit(2);
  }
  let text;
  try {
    text = fs.readFileSync(files[0], 'utf8');
  } catch (error) {
    console.error(`check-grounded-answer: cannot read ${files[0]}: ${error.code ?? error.message}`);
    process.exit(2);
  }
  const problems = checkAnswer(text);
  if (json) console.log(JSON.stringify({ problems }, null, 2));
  else {
    for (const problem of problems) console.log(`${files[0]}: ${problem.rule}: ${problem.message}`);
    console.log(`Checked the grounded answer: ${problems.length} problem(s).`);
  }
  process.exit(problems.length ? 1 : 0);
}

if (process.argv[1] && fs.existsSync(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) main();
