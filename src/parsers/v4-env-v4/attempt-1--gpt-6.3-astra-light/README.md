# Generic TypeScript tokenizer

Run `node test.ts` with Node 24. No external dependencies.

```ts
import { tokenize } from './tokenizer.ts'
import { contextCollection } from './env.ts'
const tokens = tokenize('A=1   # c', contextCollection, 'ENVS')
```

Indices are UTF-16 offsets, end exclusive. All text is retained including trivia.
The caller supplies a root name or context. Input must be consumed completely.
InvalidConfig indicates a grammar problem. SyntaxError indicates unmatched input.
The reported offset may include speculative attempts.

## Grammar decisions

* Explicit eof is a zero-width assertion without a token. Empty template matches still fail.
* ENV registers VAR_NAME, adds an EOF exit to ENVS and gives each VALUE alternative
  a complete sequence with its own exit. The original VALUE_PART and both closing
  sequences lacked exits. The original grammar cannot run unchanged.
* stopBefore is an optional anchored guard on endless scanning. A delimiter is
  attempted at the boundary before the guard prevents scanning past it.
  ENV reserves dollar-open-brace for substitutions. Unclosed substitutions fail.
  A comment after a value needs whitespace. Immediately after EQ, initial spaces
  are consumed by EXPRESSION, so A= #text has literal value #text.
* Failed attempts roll back to their immutable prefix. Endless scanning retries
  the remaining sequence at successive offsets. It requires a following child
  and an exit in the suffix. Deep nesting is limited to 512.

## Parallel scope

Consecutive parallel children of select form a race. Each generator yields on
a token attempt, including speculative nested attempts. Only completed branches
compete. The earliest start of the exit child wins, with declaration order
breaking ties. If all fail, select tries the next normal option. A parallel
sequence child is evaluated in isolation. This is a local approximation of
global road scheduling. It does not keep a separate source continuation across
operator boundaries or commit on the first token of an unfinished final child.
Endless spans are materialized at candidate boundaries without a separate yield.
Long ambiguous scans can be quadratic. Use bounded delimiters where possible.
