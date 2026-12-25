import { test } from 'node:test'
import assert from 'node:assert/strict'
import { InvalidConfigError, TokenizationError, Tokenizer, tokenize } from './generic-tokenizer.ts'
import type { Context, Token } from './generic-tokenizer.ts'
import { tokenizeEnv, envsCtx, contextCollection } from './env-tokenizer.example.ts'

const literal = (type: string, string: string, exit = false): Context => ({ templates: [{ templateType: type, string }], exit })
const eof: Context = { eof: true, exit: true }
const raw: Context = { contextType: 'RAW', endless: true, optional: true }
const shape = (tokens: Token[]) => tokens.map(t => [t.type, t.value, t.startIndex])
const values = (tokens: Token[]) => tokens.map(t => t.value)
const types = (tokens: Token[]) => tokens.map(t => t.type)
const completeCoverage = (source: string, tokens: Token[]) => {
  assert.equal(values(tokens).join(''), source)
  let index = 0
  for (const token of tokens) {
    assert.equal(token.startIndex, index)
    assert.ok(token.value.length > 0)
    index += token.value.length
  }
}

// The three examples from the supplied config.
test('ENV: plain value and EOF', () => {
  assert.deepEqual(shape(tokenizeEnv('A=1')), [['VAR_NAME', 'A', 0], ['EQ', '=', 1], ['RAW_VALUE', '1', 2]])
})
test('ENV: a space+comment parallel path beats the EOF path', () => {
  assert.deepEqual(shape(tokenizeEnv('A=1   # c')), [
    ['VAR_NAME', 'A', 0], ['EQ', '=', 1], ['RAW_VALUE', '1', 2],
    ['SPACE', '   ', 3], ['HASH', '#', 6], ['SPACE', ' ', 7], ['SINGLE_LINE_COMMENT_CONTENT', 'c', 8],
  ])
})
test('ENV: optional RAW_VALUE of length zero is discarded', () => {
  assert.deepEqual(shape(tokenizeEnv('A=${B}    ')), [
    ['VAR_NAME', 'A', 0], ['EQ', '=', 1], ['DOLLAR_LCURLY', '${', 2],
    ['VAR_NAME', 'B', 4], ['RCURLY', '}', 5], ['SPACE', '    ', 6],
  ])
})

test('ENV: substitutions, interior whitespace, URLs, adjacent substitutions, CRLF', () => {
  const source = 'A=https://site/${ B }raw${C}${D}  // comment\r\nB=two words\n'
  const tokens = tokenizeEnv(source)
  completeCoverage(source, tokens)
  assert.deepEqual(tokens.filter(t => t.type === 'RAW_VALUE').map(t => t.value), ['https://site/', 'raw', 'two words'])
  assert.equal(tokens.filter(t => t.type === 'DOLLAR_LCURLY').length, 3)
  assert.deepEqual(tokens.filter(t => t.type === 'LINE_END').map(t => t.value), ['\r\n', '\n'])
})

test('ENV: comments need preceding whitespace within values', () => {
  assert.deepEqual(types(tokenizeEnv('A=1#c')), ['VAR_NAME', 'EQ', 'RAW_VALUE'])
  assert.deepEqual(types(tokenizeEnv('A=//url')), ['VAR_NAME', 'EQ', 'RAW_VALUE'])
  assert.deepEqual(types(tokenizeEnv('A= #c')), ['VAR_NAME', 'EQ', 'SPACE', 'HASH', 'SINGLE_LINE_COMMENT_CONTENT'])
})

test('ENV: comments, blank lines, empty values, all line end forms', () => {
  const source = '# first\r\n// second\r\n\r  \t\nA=\nB=\t\rC=3  '
  const tokens = tokenizeEnv(source)
  completeCoverage(source, tokens)
  assert.deepEqual(tokens.filter(t => t.type === 'SINGLE_LINE_COMMENT_CONTENT').map(t => t.value), ['first', 'second'])
  assert.deepEqual(tokenizeEnv(''), [])
  assert.deepEqual(types(tokenizeEnv('#')), ['HASH'])
  assert.deepEqual(types(tokenizeEnv('A=')), ['VAR_NAME', 'EQ'])
})

test('ENV: syntax errors are not silently accepted', () => {
  for (const source of ['A', '1=wrong', 'A=${oops', 'A=${}', 'A=${B\n}', 'A=${B C}', 'A=${1}']) {
    assert.throws(() => tokenizeEnv(source), TokenizationError, source)
  }
})

// Generic operators, with no ENV-specific contexts or names.
test('sequence repeats; optional exit succeeds; nested exit is local', () => {
  const nested: Context = { sequence: [literal('A', 'a', true)] }
  const repeated: Context = { sequence: [nested, { ...literal('END', '!'), exit: true }] }
  assert.deepEqual(types(tokenize('a!', repeated)), ['A', 'END'])
  const root: Context = { sequence: [literal('A', 'a'), { ...literal('OPT', 'x'), optional: true, exit: true }] }
  assert.deepEqual(types(tokenize('a', root)), ['A'])
  const loop: Context = { sequence: [literal('A', 'a'), { ...literal('B', 'b'), exit: true }] }
  assert.throws(() => tokenize('aa', loop), TokenizationError)
  const repeating: Context = { sequence: [literal('A', 'a'), literal('B', 'b'), { ...literal('END', '!'), parallel: true, exit: true }] }
  // The parallel flag on a mandatory sequence child makes its source fail.
  assert.throws(() => tokenize('abab!', repeating), TokenizationError)
})

test('select repeats on a non-exit child and exits only on its own exit child', () => {
  const root: Context = { select: [literal('A', 'a'), literal('B', 'b'), eof] }
  assert.deepEqual(types(tokenize('abba', root)), ['A', 'B', 'B', 'A'])
  assert.throws(() => tokenize('abba', { select: [literal('A', 'a'), literal('B', 'b')] }), TokenizationError)
})

test('select rolls back a failed ordinary alternative including its token prefix', () => {
  const root: Context = { select: [
    { exit: true, sequence: [literal('BAD_PREFIX', 'a'), literal('X', 'x', true)] },
    { exit: true, sequence: [literal('GOOD_PREFIX', 'a'), literal('B', 'b', true)] },
  ] }
  assert.deepEqual(types(tokenize('ab', root)), ['GOOD_PREFIX', 'B'])
})

test('sequence priority over select and templates; select priority over templates', () => {
  const root: Context = { sequence: [literal('SEQ', 'a', true)], select: [literal('SELECT', 'a', true)], templates: [{ templateType: 'TEMPLATE', string: 'a' }] }
  assert.deepEqual(types(tokenize('a', root)), ['SEQ'])
  assert.deepEqual(types(tokenize('a', { select: root.select, templates: root.templates })), ['SELECT'])
})

test('template matcher priority, zero-length rejection, regex begins at cursor, fallback type', () => {
  const root: Context = { contextType: 'FALLBACK', templates: [
    { templateType: 'ZERO', regex: /^/ },
    { templateType: 'MISMATCH', string: 'a', regex: /^b/ },
    { templateType: 'NOT_AT_START', regex: /b/ },
    { string: 'ab' },
  ] }
  assert.deepEqual(shape(tokenize('ab', root)), [['FALLBACK', 'ab', 0]])
  assert.throws(() => tokenize('', { templates: [{ templateType: 'ZERO', regex: /^$/ }] }), TokenizationError)
  assert.deepEqual(tokenize('', eof), [])
  const regex = /^a/g
  regex.lastIndex = 99
  assert.deepEqual(types(tokenize('aa', { select: [{ templates: [{ templateType: 'A', regex }] }, eof] })), ['A', 'A'])
  assert.equal(regex.lastIndex, 99)
})

test('required endless searches from next index; optional endless from current index', () => {
  const root: Context = { sequence: [raw, literal('STOP', '!', true)] }
  assert.deepEqual(shape(tokenize('!', root)), [['STOP', '!', 0]])
  assert.deepEqual(shape(tokenize('abc!', root)), [['RAW', 'abc', 0], ['STOP', '!', 3]])
  assert.deepEqual(shape(tokenize('!!', { sequence: [{ ...raw, optional: false }, literal('STOP', '!', true)] })), [['RAW', '!', 0], ['STOP', '!', 1]])
  assert.throws(() => tokenize('!', { sequence: [{ ...raw, optional: false }, literal('STOP', '!', true)] }), TokenizationError)
})

const boundaryRoot = (alternatives: Context[]): Context => ({ sequence: [
  raw,
  { select: [...alternatives, { eof: true, exit: true } ] },
  { contextType: 'TAIL', endless: true, optional: true },
  eof,
] })
const parallelLiteral = (type: string, string: string): Context => ({ ...literal(type, string, true), parallel: true })

test('parallel eligibility: final context start outranks fork start and declaration order', () => {
  const late: Context = { parallel: true, exit: true, sequence: [
    literal('PREFIX', 'ax'), literal('LATE', 'z', true),
  ] }
  const root = boundaryRoot([late, parallelLiteral('EARLY', 'x')])
  assert.deepEqual(shape(tokenize('axz', root)), [['RAW', 'a', 0], ['EARLY', 'x', 1], ['TAIL', 'z', 2]])
})

test('parallel eligibility: tie goes to the first declared road', () => {
  const root = boundaryRoot([parallelLiteral('FIRST', '!'), parallelLiteral('SECOND', '!')])
  assert.deepEqual(types(tokenize('a!', root)), ['RAW', 'FIRST'])
})

test('parallel eligibility: a matched prefix alone is insufficient', () => {
  const incomplete: Context = { parallel: true, exit: true, sequence: [literal('PREFIX', 'a'), literal('X', 'x', true)] }
  const root = boundaryRoot([incomplete, parallelLiteral('GOOD', '!')])
  assert.deepEqual(shape(tokenize('a!', root)), [['RAW', 'a', 0], ['GOOD', '!', 1]])
  // No parallel candidate becomes eligible: the EOF source retains.
  assert.deepEqual(shape(tokenize('abc', root)), [['RAW', 'abc', 0]])
})

test('parallel optional source remains unsuccessful; a successful fork overrides source', () => {
  const root: Context = { select: [
    { ...parallelLiteral('PARALLEL', 'a'), optional: true },
    literal('SOURCE', 'a', true),
  ] }
  assert.deepEqual(types(tokenize('a', root)), ['PARALLEL'])
  const absent: Context = { select: [
    { ...parallelLiteral('PARALLEL', 'x'), optional: true },
    literal('SOURCE', 'a', true),
  ] }
  assert.deepEqual(types(tokenize('a', absent)), ['SOURCE'])
})

test('named contexts and references retain local flags', () => {
  const tokenizer = new Tokenizer({ ITEM: { contextType: 'ITEM', templates: [{ string: 'a' }] } })
  assert.deepEqual(types(tokenizer.tokenize('aa', { select: [{ contextType: 'ITEM' }, eof] })), ['ITEM', 'ITEM'])
  assert.deepEqual(types(tokenizer.tokenize('a', { sequence: [{ contextType: 'ITEM', exit: true }] })), ['ITEM'])
})

test('road graph retains one end; parent IDs point backward; discarded roads stay visible', () => {
  const tokenizer = new Tokenizer(contextCollection)
  tokenizer.tokenize('A=1  # c', envsCtx)
  assert.equal(tokenizer.roadEnds.length, 1)
  assert.ok(tokenizer.roads.length > 1)
  assert.ok(tokenizer.roads.some(r => r.state === 'discarded'))
  for (const road of tokenizer.roads) {
    if (road.parentId !== undefined) assert.ok(road.parentId < road.id)
    assert.notEqual(road.state, 'active')
  }
  assert.equal(tokenizer.roads.filter(r => r.state === 'retained').length, 1)
})

test('invalid config: missing root / reference / matcher, direct endless in select, consecutive endless, non-progress', () => {
  assert.throws(() => tokenize('', undefined as unknown as Context), InvalidConfigError)
  assert.throws(() => tokenize('', { contextType: 'MISSING' }), InvalidConfigError)
  assert.throws(() => tokenize('', { templates: [{ templateType: 'X' }] }), InvalidConfigError)
  assert.throws(() => tokenize('', { select: [raw, eof] }), InvalidConfigError)
  assert.throws(() => tokenize('x', { sequence: [raw, { ...raw, contextType: 'OTHER' }, eof] }), InvalidConfigError)
  assert.throws(() => tokenize('', { select: [{ ...literal('X', 'x'), optional: true }, eof] }), InvalidConfigError)
})

test('parallel eligibility: two roads at the same fork index compare their final context starts', () => {
  const late: Context = { parallel: true, exit: true, sequence: [literal('PREFIX', 'a'), literal('LATE', 'z', true)] }
  assert.deepEqual(shape(tokenize('az', boundaryRoot([late, parallelLiteral('EARLY', 'a')]))), [['EARLY', 'a', 0], ['TAIL', 'z', 1]])
})

test('parallel eligibility: optional final context without a token is not enough', () => {
  const incomplete: Context = { parallel: true, exit: true, sequence: [literal('P', 'a'), { ...literal('MISSING', 'x', true), optional: true }] }
  assert.deepEqual(shape(tokenize('a!', boundaryRoot([incomplete, parallelLiteral('GOOD', '!')]))), [['RAW', 'a', 0], ['GOOD', '!', 1]])
})

test('the original optional VALUE_PART pattern works for the valid examples after the EOF and exit fixes', () => {
  const originalValue: Context = {
    contextType: 'VALUE',
    sequence: [
      { contextType: 'VALUE_PART', optional: true, sequence: [
        { contextType: 'RAW_VALUE', endless: true, optional: true },
        { contextType: 'VALUE_SUBSTITUTION', parallel: true },
      ] },
      { exit: true, select: [
        { parallel: true, exit: true, sequence: [{ contextType: 'SPACE' }, { contextType: 'COMMENT', exit: true }] },
        { parallel: true, exit: true, sequence: [{ contextType: 'SPACE', optional: true }, { contextType: 'LINE_END', exit: true }] },
      ] },
    ],
  }
  const tokenizer = new Tokenizer({ ...contextCollection, VALUE: originalValue })
  for (const source of ['A=1', 'A=1   # c', 'A=${B}    ', 'A=one${B}two${C} # comment']) {
    assert.deepEqual(tokenizer.tokenize(source, envsCtx), tokenizeEnv(source))
  }
})
