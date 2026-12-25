# Generic road-based tokenizer

A static, configuration-driven TypeScript tokenizer. The engine is independent of the ENV syntax. It uses simple interfaces, an explicit context stack per road, persistent token histories, and a cooperative scheduler. It has no runtime dependencies.

## Files

- `generic-tokenizer.ts` — the generic engine, config interfaces, diagnostics, and road graph.
- `env-tokenizer.example.ts` — the ENV grammar adapted from the supplied config.
- `generic-tokenizer.test.ts` — 23 tests for generic semantics and ENV examples.
- `package.json`, `tsconfig.json` — test and optional strict TypeScript type-check commands.

## Run

With Node.js 24 (native TypeScript type stripping; no installation required):

```sh
npm test
```

To inspect with the TypeScript compiler, install the development dependencies and run:

```sh
npm install
npm run typecheck
```

The runtime tests passed on Node 24.24.0. The optional compiler check was not run in the delivery environment because `tsc` was not installed.

## Use the API

```ts
import { Tokenizer, tokenize } from './generic-tokenizer.ts'
import { contextCollection, envsCtx } from './env-tokenizer.example.ts'

const input = 'A=1   # c'
const lexer = new Tokenizer(contextCollection)
const tokens = lexer.tokenize(input, envsCtx)

console.log(tokens)
console.log(lexer.roads)     // all fork nodes, including discarded roads
console.log(lexer.roadEnds)  // retained road ID after completion

// Equivalent convenience function:
const sameTokens = tokenize(input, envsCtx, contextCollection)
```

The result:

```ts
[
  { type: 'VAR_NAME', value: 'A', startIndex: 0 },
  { type: 'EQ', value: '=', startIndex: 1 },
  { type: 'RAW_VALUE', value: '1', startIndex: 2 },
  { type: 'SPACE', value: '   ', startIndex: 3 },
  { type: 'HASH', value: '#', startIndex: 6 },
  { type: 'SPACE', value: ' ', startIndex: 7 },
  { type: 'SINGLE_LINE_COMMENT_CONTENT', value: 'c', startIndex: 8 },
]
```

All indices and lengths use JavaScript's UTF-16 code units. Whitespace and line terminators are retained as tokens if their templates match; filtering them out is the consumer's choice.

A different grammar, with no ENV contexts at all:

```ts
const root = {
  select: [
    { templates: [{ templateType: 'NUMBER', regex: /^\d+/ }] },
    { templates: [{ templateType: 'COMMA', string: ',' }] },
    { templates: [{ templateType: 'SPACE', regex: /^ +/ }] },
    { eof: true, exit: true },
  ],
}
const tokens = tokenize('12, 45', root)
```

## Execution model

### Road and token history

Each live road has its own cursor, context execution stack, open endless token (if any), and persistent token-history pointer. A fork shares the immutable token prefix and copies control state; it has a new road ID and exactly one parent. When a winner is retained, the active lane points at the winning road. No histories are merged. Discarded road metadata remains available in `roads` for inspection.

### Operators

- The selected operation is `sequence` before `select` before `templates`.
- `sequence` processes its children in order. A successful direct `exit` child ends that operator, an unsuccessful child fails it, and reaching the end without an exit repeats it.
- `select` processes candidates in declaration order. A successful direct `exit` child ends that operator; another successful child repeats it. If all children fail, the operator fails.
- `optional` makes a context successful even when its operation fails, retaining any matched prefix. In particular, the original optional `VALUE_PART` pattern can leave `RAW_VALUE` open while the source road moves to the parallel comment/line-end declarations.
- Ordinary failed `select` alternatives roll back their cursor and token history before the next alternative. Rollback never revives a discarded road or exits an already-open endless continuation to an unrelated sibling. After a fork is retained, later failure propagates rather than recovering its discarded source.
- Flags are interpreted by the immediate parent operator; a nested exit does not terminate an ancestor implicitly. A named reference inherits its definition's properties unless the inline reference overrides them.

### Templates

The first nonempty match wins. `regex` takes precedence over `string` whenever supplied, including on mismatch. Regex execution is limited to a match starting at index zero of the remaining input. Template matching never mutates the caller's `RegExp.lastIndex`. Empty matches do not create tokens and do not succeed. An absent `templateType` falls back to `contextType`; if neither is present, the config is invalid.

### Endless tokens

Entering an endless context emits a logical token event and stores its start/type. Optional endless scanning begins at the current cursor; required endless scanning begins one code unit later. When the following token is found, the open token is finalized up to that token's start, and an empty span is discarded. An explicit EOF control can also finalize it. Consecutive open endless tokens are invalid. Direct endless children of a `select` are rejected.

### Parallel roads

1. A direct `parallel` child always reports failure to its source, even if it is optional. The new road starts from the same cursor and stack, with the declaration entered on that road. It inherits an open token but not the source's free-scanning checkpoint, so its prefix must match at the fork position.
2. A reference is atomic in a parallel declaration. Its first token establishes eligibility. For an explicitly declared operator, eligibility follows the last (or direct exit) child of a sequence or the selected path of a select. A token must actually begin on this path; the EOF control is the explicit non-token exception. An optional final context that matches no token does not qualify. If the declaration finishes without eligibility, its road is dropped, rather than evaluating unrelated siblings.
3. Roads are cooperatively scheduled: each previously active road advances at most one token event (an actual token, endless opening, or explicit EOF) or one scan-index transition per round. Scanning is incremental so other roads can progress without waiting for a full input scan. An eligible road pauses for arbitration. Newly created roads enter the next round.
4. The eligible road with the earliest eligibility-token start index wins. A tie uses creation order, which preserves declaration order for a shared fork position and gives earlier scan positions priority across positions. A road is not discarded while an unresolved earlier-priority contender could still beat it. If no eligible road exists when the source finishes its decision, the source is retained.
5. Retention is a commitment at eligibility, not completion of the entire root grammar. Subsequent syntax errors can still fail the retained road. This matters when an opener such as `${` has already been recognized but its closing brace is missing.

## Necessary adaptations to the supplied ENV config

There were inconsistencies in the supplied grammar rather than in the requested architecture:

1. `$` matches an empty span at end of input, but the tokenizer explicitly rejects zero-length matches. `ENVS` also had no direct exit child. The example uses one new, generic context flag, `eof: true`, to test physical EOF without emitting a token; the root has `{ eof: true, exit: true }`. `LINE_END` selects either a physical CRLF/CR/LF token or an EOF control. The repeated root line-ending child matches physical terminators only.
2. The substitution referenced `VAR_NAME` by name without a corresponding collection entry; the example registers that context.
3. The nested parallel sequences `SPACE -> COMMENT` and `SPACE? -> LINE_END` lacked an exit child. Their final contexts now have `exit: true`.
4. The supplied optional `VALUE_PART` is compatible with the engine and valid examples (a regression test demonstrates this). However, an optional context can also swallow a failed substitution *after* its opener has been retained. The strict example instead uses a required `SUBSTITUTION_AND_REST` reference. This lets a recognized but malformed substitution fail instead of being accepted. This reference recurses into `VALUE` after a valid substitution.
5. The strict example recognizes a comment after an empty assignment if separated by whitespace (`A= # comment`), while `A=#comment` is raw value text. This required an additional parallel declaration before consuming leading value whitespace.

## Errors and limits

- `InvalidConfigError`: missing root, unresolved reference, no matcher, missing token type, consecutive endless tokens, direct endless in `select`, non-progressing operator, or execution/nesting limit exceeded.
- `TokenizationError`: input cannot be completely matched. `index` and `expected` describe the furthest observed failure and may include speculative expectations from unsuccessful roads.
- Default execution budget: 5,000,000 operations; override via `new Tokenizer(contextCollection, { maxOperations: ... })`. Context-stack depth is capped at 2,048 frames. The strict example uses recursion across substitutions, so extremely long substitution chains are bounded by that limit.
- This is a static tokenizer, not a streaming parser, and parallelism is logical scheduling rather than threads or workers. The engine does not promise linear work for arbitrary ambiguous grammars: it preserves every fork's diagnostic metadata and can create many candidate roads during long endless scans. Only tokenize trusted configurations; arbitrary regexes can be expensive independently of the VM's execution budget.
