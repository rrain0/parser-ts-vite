import { strInputComment } from "src/shared/utils/test/test.ts"
import { describe, expect, test } from "vitest"
import * as calc from "src/parsers/v3-calculator/calculatorTokenizer.ts"


// Test calculator tokenizer

describe("v3", () => {
  describe("tokenizer", () => {
    describe("calculator", () => {
      
      
      {
        const input = "(4 * (x^3 - 5) / (2 * y)) + sqrt(16 * x) - 3 * y^2"
        test(strInputComment(input), () => {
          expect(calc.tokenize(input, ["EXPR"])).toEqual([
            [
              { token: calc.lParenTk, i: 0, value: "(" },
              { token: calc.numberTk, i: 1, value: "4" },
              { token: calc.spaceTk, i: 2, value: " " },
              { token: calc.multTk, i: 3, value: "*" },
              { token: calc.spaceTk, i: 4, value: " " },
              
              { token: calc.lParenTk, i: 5, value: "(" },
              { token: calc.idfTk, i: 6, value: "x" },
              { token: calc.powTk, i: 7, value: "^" },
              { token: calc.numberTk, i: 8, value: "3" },
              { token: calc.spaceTk, i: 9, value: " " },
              { token: calc.minusTk, i: 10, value: "-" },
              { token: calc.spaceTk, i: 11, value: " " },
              { token: calc.numberTk, i: 12, value: "5" },
              { token: calc.rparenTk, i: 13, value: ")" },
              
              { token: calc.spaceTk, i: 14, value: " " },
              { token: calc.divTk, i: 15, value: "/" },
              { token: calc.spaceTk, i: 16, value: " " },
              
              { token: calc.lParenTk, i: 17, value: "(" },
              { token: calc.numberTk, i: 18, value: "2" },
              { token: calc.spaceTk, i: 19, value: " " },
              { token: calc.multTk, i: 20, value: "*" },
              { token: calc.spaceTk, i: 21, value: " " },
              { token: calc.idfTk, i: 22, value: "y" },
              { token: calc.rparenTk, i: 23, value: ")" },
              
              { token: calc.rparenTk, i: 24, value: ")" },
              
              { token: calc.spaceTk, i: 25, value: " " },
              { token: calc.plusTk, i: 26, value: "+" },
              { token: calc.spaceTk, i: 27, value: " " },
              { token: calc.sqrtTk, i: 28, value: "sqrt" },
              
              { token: calc.lParenTk, i: 32, value: "(" },
              { token: calc.numberTk, i: 33, value: "16" },
              { token: calc.spaceTk, i: 35, value: " " },
              { token: calc.multTk, i: 36, value: "*" },
              { token: calc.spaceTk, i: 37, value: " " },
              { token: calc.idfTk, i: 38, value: "x" },
              { token: calc.rparenTk, i: 39, value: ")" },
              
              { token: calc.spaceTk, i: 40, value: " " },
              { token: calc.minusTk, i: 41, value: "-" },
              { token: calc.spaceTk, i: 42, value: " " },
              { token: calc.numberTk, i: 43, value: "3" },
              { token: calc.spaceTk, i: 44, value: " " },
              { token: calc.multTk, i: 45, value: "*" },
              { token: calc.spaceTk, i: 46, value: " " },
              { token: calc.idfTk, i: 47, value: "y" },
              { token: calc.powTk, i: 48, value: "^" },
              { token: calc.numberTk, i: 49, value: "2" },
            ] satisfies calc.FTk[],
            ["EXPR"] satisfies calc.Ctx[],
          ])
        })
      }
      
      
      {
        const input = "4   *(x2^3.14)@@#5))(10)"
        test(strInputComment(input), () => {
          expect(calc.tokenize(input, ["EXPR"])).toEqual([
            [
            
              { token: calc.numberTk, i: 0, value: "4" },
              { token: calc.spaceTk, i: 1, value: "   " },
              { token: calc.multTk, i: 4, value: "*" },
              
              { token: calc.lParenTk, i: 5, value: "(" },
              { token: calc.idfTk, i: 6, value: "x2" },
              { token: calc.powTk, i: 8, value: "^" },
              { token: calc.numberTk, i: 9, value: "3.14" },
              { token: calc.rparenTk, i: 13, value: ")" },
              
              { token: calc.unknownTk, i: 14, value: "@" },
              { token: calc.unknownTk, i: 15, value: "@" },
              { token: calc.unknownTk, i: 16, value: "#" },
              { token: calc.numberTk, i: 17, value: "5" },
              
              { token: calc.unopenedRparenTk, i: 18, value: ")" },
              { token: calc.unopenedRparenTk, i: 19, value: ")" },
              
              { token: calc.lParenTk, i: 20, value: "(" },
              { token: calc.numberTk, i: 21, value: "10" },
              { token: calc.rparenTk, i: 23, value: ")" },
            
            ] satisfies calc.FTk[],
            ["EXPR"] satisfies calc.Ctx[],
          ])
        })
      }
      
      
    })
  })
})
