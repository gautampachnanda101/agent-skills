# Source policy

## Priority, in order

1. **Provided sources** — files, repositories, records, standards, and URLs
   named by the user for this question.
2. **Vetted sources** — targets explicitly named by the repository's
   `vetted-sources.yaml` and reached within that configuration's access and
   data rules.
3. **Established standards and official APIs** — final or released normative
   specifications from recognised standards bodies, RFCs, W3C/IETF/IEEE/ISO/NIST-style documents, and official API references. Cite exact document versions, sections, endpoints, parameters, schema fields, status codes, or error codes.
4. **Vetted secondary sources** — maintained first-party documentation or
   reference implementations that explain, but do not replace, primary
   evidence.

Priority decides where to start; it does not overrule a conflict. A current
primary implementation record can supersede an older comment, and a newer
standard can supersede an older standard version. State the dates and versions.

## Excluded as evidence for an unconfirmed fact

- Podcasts, interviews, panels, and transcripts of them
- Personal blogs and promotional articles
- Community posts and answers without a maintained primary source
- README badges, package metadata, search summaries, or generated descriptions
  used without opening the linked implementation or specification

These may suggest vocabulary, people, or links. Verify the resulting claim in
a provided, vetted, standard, or primary implementation source.

## Conflict rules

- **Specification vs implementation:** cite both, state the normative section
  and the exact implementation path, and state conditions such as version or
  deployment configuration.
- **Two implementations:** do not generalize one to another. State each scope.
- **Older vs newer:** prefer the version the question asks about; otherwise
  state which version was current at the access date and what changed.
- **Primary vs commentary:** commentary cannot override the primary source.
- **Inaccessible source:** report it as unchecked. Do not substitute a search
  snippet for the missing source.
- **Unresolved conflict:** confidence is `unresolved`; list the evidence needed
  to decide.

## Locators

A source entry is not complete without a locator that another person can check:

| Source | Locator |
| --- | --- |
| Web page/API | Final URL plus heading/section, anchor, endpoint, method, parameter, schema field, status/error code, table, or exact passage |
| Markdown/text | Path and line range |
| Repository | Owner/name or local path, ref/commit, path, and line or symbol |
| PDF/Word | File, page or heading/paragraph, and extractor |
| Spreadsheet | File, sheet, and cell range or table |
| Image | File, region coordinates, and OCR/manual-reading method |
