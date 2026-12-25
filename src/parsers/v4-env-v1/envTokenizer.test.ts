import { strInputComment } from "src/shared/utils/test/test.ts"
import { describe, expect, test } from "vitest"
import * as env from "src/parsers/v4-env-v1/envTokenizer.ts"


// Test env tokenizer

describe("v4", () => {
  describe("tokenizer", () => {
    describe("env", () => {
      
      console.log("ENTERING TESTS")
      
      {
        const input = "\n        \n        "
        test(strInputComment(input), () => {
          expect(env.tokenize(input)).toEqual([
            { tokenType: "LINE_END", i: 0, value: "\n" },
            { tokenType: "SPACE", i: 1, "value": "        " },
            { tokenType: "LINE_END", i: 9, value: "\n" },
            { tokenType: "SPACE", i: 10, value: "        " },
          ])
        })
      }
      
      
      
    })
  })
})
