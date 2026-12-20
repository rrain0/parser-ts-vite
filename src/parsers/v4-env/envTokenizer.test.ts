import { strInputComment } from "src/shared/utils/test/test.ts"
import { describe, expect, test } from "vitest"
import * as env from "src/parsers/v4-env/envTokenizer.ts"


// Test env tokenizer

describe("v4", () => {
  describe("tokenizer", () => {
    describe("env", () => {
      
      console.log("ENTERING TESTS")
      
      {
        const input = `
        
        `
        test(strInputComment(input), () => {
          expect(env.tokenize(input)).toEqual([
          
          ])
        })
      }
      
      
      
    })
  })
})
