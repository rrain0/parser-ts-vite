import { strInputComment } from "src/shared/utils/test/test.ts"
import { describe, expect, test } from "vitest"
import * as env from "./envTokenizer.ts"


// Test env tokenizer

describe("v4-env-v5", () => {
  describe("tokenizer", () => {
    describe("env", () => {
      
      console.log("ENTERING TESTS")
      
      {
        const input = "\n        \n        "
        const result: env.TokenInContext[][] = [
          [
            {
              contextStack: ["ENVS", "LINE_END", "LINE_FEED"],
              token: { tokenType: "LINE_FEED", i: 0, value: "\n" },
            },
            {
              contextStack: ["ENVS", "SPACE"],
              token: { tokenType: "SPACE", i: 1, "value": "        " },
            },
            {
              contextStack: ["ENVS", "LINE_END", "LINE_FEED"],
              token: { tokenType: "LINE_FEED", i: 9, value: "\n" },
            },
            {
              contextStack: ["ENVS", "SPACE"],
              token: { tokenType: "SPACE", i: 10, value: "        " },
            },
          ],
        ]
        test(strInputComment(input), () => {
          expect(env.tokenize(input, env.contextCollection)).toEqual(result)
        })
      }
      
      
      
    })
  })
})
