import { strInputComment } from "src/shared/utils/test/test.ts"
import { describe, expect, test } from "vitest"
import * as squery from "src/parsers/v3-search-query/searchQueryTokenizer.ts"


// Test calculator tokenizer

describe("v3", () => {
  describe("tokenizer", () => {
    describe("search query", () => {
      
      
      {
        const input = 'event.type="click"'
        test(input, () => {
          expect(squery.tokenize(input, ["EXPR"])).toEqual([
            [
              { token: squery.idfTk, i: 0, value: "event" },
              { token: squery.dotTk, i: 5, value: "." },
              { token: squery.idfTk, i: 6, value: "type" },
              { token: squery.eqTk, i: 10, value: "=" },
              { token: squery.ldquoteTk, i: 11, value: '"' },
              { token: squery.stringTk, i: 12, value: "click" },
              { token: squery.rdquoteTk, i: 17, value: '"' },
            ] satisfies squery.FTk[],
            ["EXPR"] satisfies squery.Ctx[],
          ])
        })
      }
      
      
      {
        const input = "timestamp>100"
        test(input, () => {
          expect(squery.tokenize(input, ["EXPR"])).toEqual([
            [
              { token: squery.idfTk, i: 0, value: "timestamp" },
              { token: squery.gtTk, i: 9, value: ">" },
              { token: squery.numberTk, i: 10, value: "100" },
            ] satisfies squery.FTk[],
            ["EXPR"] satisfies squery.Ctx[],
          ])
        })
      }
      
      
      {
        const comment = "tokenize fractional numbers"
        const input = "value=3.14"
        test(strInputComment(input, comment), () => {
          expect(squery.tokenize(input, ["EXPR"])).toEqual([
            [
              { token: squery.idfTk, i: 0, value: "value" },
              { token: squery.eqTk, i: 5, value: "=" },
              { token: squery.numberTk, i: 6, value: "3.14" },
            ] satisfies squery.FTk[],
            ["EXPR"] satisfies squery.Ctx[],
          ])
        })
      }
      
      
      {
        const comment = "does not consume dot when no numbers after it"
        const input = "a=1."
        test(strInputComment(input, comment), () => {
          expect(squery.tokenize(input, ["EXPR"])).toEqual([
            [
              { token: squery.idfTk, i: 0, value: "a" },
              { token: squery.eqTk, i: 1, value: "=" },
              { token: squery.numberTk, i: 2, value: "1" },
              { token: squery.dotTk, i: 3, value: "." },
            ] satisfies squery.FTk[],
            ["EXPR"] satisfies squery.Ctx[],
          ])
        })
      }
      
      
      {
        const input = "="
        test(input, () => {
          expect(squery.tokenize(input, ["EXPR"])).toEqual([
            [
              { token: squery.eqTk, i: 0, value: "=" },
            ] satisfies squery.FTk[],
            ["EXPR"] satisfies squery.Ctx[],
          ])
        })
      }
      
      
      {
        const input = "!="
        test(input, () => {
          expect(squery.tokenize(input, ["EXPR"])).toEqual([
            [
              { token: squery.neqTk, i: 0, value: "!=" },
            ] satisfies squery.FTk[],
            ["EXPR"] satisfies squery.Ctx[],
          ])
        })
      }
      
      
      {
        const input = ">"
        test(input, () => {
          expect(squery.tokenize(input, ["EXPR"])).toEqual([
            [
              { token: squery.gtTk, i: 0, value: ">" },
            ] satisfies squery.FTk[],
            ["EXPR"] satisfies squery.Ctx[],
          ])
        })
      }
      
      
      {
        const input = "<"
        test(input, () => {
          expect(squery.tokenize(input, ["EXPR"])).toEqual([
            [
              { token: squery.ltTk, i: 0, value: "<" },
            ] satisfies squery.FTk[],
            ["EXPR"] satisfies squery.Ctx[],
          ])
        })
      }
      
      
      {
        const input = ">="
        test(input, () => {
          expect(squery.tokenize(input, ["EXPR"])).toEqual([
            [
              { token: squery.gteTk, i: 0, value: ">=" },
            ] satisfies squery.FTk[],
            ["EXPR"] satisfies squery.Ctx[],
          ])
        })
      }
      
      
      {
        const input = "<="
        test(input, () => {
          expect(squery.tokenize(input, ["EXPR"])).toEqual([
            [
              { token: squery.lteTk, i: 0, value: "<=" },
            ] satisfies squery.FTk[],
            ["EXPR"] satisfies squery.Ctx[],
          ])
        })
      }
      
      
      {
        const comment = "uppercase ops"
        const input = "a=1 AND b=2 OR c=3"
        test(strInputComment(input, comment), () => {
          expect(squery.tokenize(input, ["EXPR"])).toEqual([
            [
              { token: squery.idfTk, i: 0, value: "a" },
              { token: squery.eqTk, i: 1, value: "=" },
              { token: squery.numberTk, i: 2, value: "1" },
              { token: squery.spaceTk, i: 3, value: " " },
              { token: squery.andTk, i: 4, value: "AND" },
              { token: squery.spaceTk, i: 7, value: " " },
              { token: squery.idfTk, i: 8, value: "b" },
              { token: squery.eqTk, i: 9, value: "=" },
              { token: squery.numberTk, i: 10, value: "2" },
              { token: squery.spaceTk, i: 11, value: " " },
              { token: squery.orTk, i: 12, value: "OR" },
              { token: squery.spaceTk, i: 14, value: " " },
              { token: squery.idfTk, i: 15, value: "c" },
              { token: squery.eqTk, i: 16, value: "=" },
              { token: squery.numberTk, i: 17, value: "3" },
            ] satisfies squery.FTk[],
            ["EXPR"] satisfies squery.Ctx[],
          ])
        })
      }
      
      
      {
        const comment = "lowercase ops"
        const input = "a=1 and b=2 or c=3"
        test(strInputComment(input, comment), () => {
          expect(squery.tokenize(input, ["EXPR"])).toEqual([
            [
              { token: squery.idfTk, i: 0, value: "a" },
              { token: squery.eqTk, i: 1, value: "=" },
              { token: squery.numberTk, i: 2, value: "1" },
              { token: squery.spaceTk, i: 3, value: " " },
              { token: squery.andTk, i: 4, value: "and" },
              { token: squery.spaceTk, i: 7, value: " " },
              { token: squery.idfTk, i: 8, value: "b" },
              { token: squery.eqTk, i: 9, value: "=" },
              { token: squery.numberTk, i: 10, value: "2" },
              { token: squery.spaceTk, i: 11, value: " " },
              { token: squery.orTk, i: 12, value: "or" },
              { token: squery.spaceTk, i: 14, value: " " },
              { token: squery.idfTk, i: 15, value: "c" },
              { token: squery.eqTk, i: 16, value: "=" },
              { token: squery.numberTk, i: 17, value: "3" },
            ] satisfies squery.FTk[],
            ["EXPR"] satisfies squery.Ctx[],
          ])
        })
      }
      
      
      {
        const comment = "tokenize parentheses"
        const input = "(a=1)"
        test(strInputComment(input, comment), () => {
          expect(squery.tokenize(input, ["EXPR"])).toEqual([
            [
              { token: squery.lparenTk, i: 0, value: "(" },
              { token: squery.idfTk, i: 1, value: "a" },
              { token: squery.eqTk, i: 2, value: "=" },
              { token: squery.numberTk, i: 3, value: "1" },
              { token: squery.rparenTk, i: 4, value: ")" },
            ] satisfies squery.FTk[],
            ["EXPR"] satisfies squery.Ctx[],
          ])
        })
      }
      
      
      {
        const comment = "unclosed string"
        const input = `a="hello`
        test(strInputComment(input, comment), () => {
          expect(squery.tokenize(input, ["EXPR"])).toEqual([
            [
              { token: squery.idfTk, i: 0, value: "a" },
              { token: squery.eqTk, i: 1, value: "=" },
              { token: squery.ldquoteTk, i: 2, value: `"` },
              { token: squery.stringTk, i: 3, value: "hello" },
            ] satisfies squery.FTk[],
            ["EXPR", "LDQUOTE"] satisfies squery.Ctx[],
          ])
        })
      }
      
      
      {
        const comment = "unexpected character error"
        const input = "a@b"
        test(strInputComment(input, comment), () => {
          expect(() => squery.tokenize(input, ["EXPR"])).toThrow(
            `No token found in context 'EXPR' at index 1 for 'a[@]b'`
          )
        })
      }
      
      
      {
        const comment = "skips spaces"
        const input = "  a  =  1  "
        test(strInputComment(input, comment), () => {
          expect(squery.tokenize(input, ["EXPR"])).toEqual([
            [
              { token: squery.spaceTk, i: 0, value: "  " },
              { token: squery.idfTk, i: 2, value: "a" },
              { token: squery.spaceTk, i: 3, value: "  " },
              { token: squery.eqTk, i: 5, value: "=" },
              { token: squery.spaceTk, i: 6, value: "  " },
              { token: squery.numberTk, i: 8, value: "1" },
              { token: squery.spaceTk, i: 9, value: "  " },
            ] satisfies squery.FTk[],
            ["EXPR"] satisfies squery.Ctx[],
          ])
        })
      }
    
    
    })
  })
})
