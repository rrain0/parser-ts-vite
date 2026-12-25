import { tokenize, InvalidConfig } from "./tokenizer.ts"
import { contextCollection as c } from "./env.ts"
import assert from "node:assert/strict"



for (const s of ["", "A=1", "A=1   # c", "A=${B}    ", "A=1   # c\nB=${ X }abc${Y}   ", "X=\r\n#\r// hi\n", "A=one two // c", "A=x#x", "A=${A}${B}"]) {
  const tokens = tokenize(s, c, "ENVS")
  assert.equal(tokens.map(t => t.value).join(""), s)
  console.log(tokens.map(t => t.type + "=" + t.value))
}
const types = (s: string) => tokenize(s, c, "ENVS").map(t => t.type).join(" ")
assert.equal(types("A=1   # c"), "VAR_NAME EQ RAW_VALUE SPACE HASH SPACE SINGLE_LINE_COMMENT_CONTENT")
assert.equal(types("A=${B}    "), "VAR_NAME EQ DOLLAR_LCURLY VAR_NAME RCURLY SPACE")
assert.equal(types("A=one two // c"), "VAR_NAME EQ RAW_VALUE SPACE DSLASH SPACE SINGLE_LINE_COMMENT_CONTENT")
for (const s of ["1=x", "A", "A=${bad", "A=${X\n}", "A=${}"]) assert.throws(() => types(s), SyntaxError)
const literal = (string: string, contextType: string) => ({
  contextType,
  templates: [{ string }],
  exit: true,
})
const a = literal("a", "FIRST")
assert.equal(tokenize("a", {}, {
  select: [{ ...a, parallel: true }, {
    ...literal("a", "SECOND"),
    parallel: true,
  }],
})[0].type, "FIRST")
assert.equal(tokenize("a", {}, {
  select: [{
    ...literal("b", "B"),
    parallel: true,
  }, a],
})[0].type, "FIRST")
assert.throws(() => tokenize("a", {}, { select: [{ ...a, endless: true }] }), InvalidConfig)
assert.throws(() => tokenize("a", {}, { templates: [{ string: "a", regex: /^/ }] }), SyntaxError)
assert.throws(() => tokenize("a", {}, { sequence: [{ endless: true }, { endless: true }, a] }), InvalidConfig)
console.log("Passed")
