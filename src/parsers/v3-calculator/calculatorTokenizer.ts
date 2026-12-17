import {
  type FoundToken,
  type Token,
  tokenize as tokenizeString,
  type TokensContexts,
} from "src/parser/v3/1-static-string-tokenizer/tokenizer.ts"


// Configure calculator tokenizer

export type TokenType =
  | "MINUS"
  | "PLUS"
  | "MULT"
  | "DIV"
  | "POW"
  | "SQRT"
  | "LPAREN"
  | "RPAREN"
  | "NUMBER"
  | "IDENTIFIER"
  | "SPACE"
  | "UNOPENED_RPAREN"
  | "UNKNOWN"

export type TokenContextType =
  | "EXPR"
  | "LPAREN"



export type Typ = TokenType
export type Ctx = TokenContextType
export type Tk = Token<Typ, Ctx>
export type TksCtxs = TokensContexts<Typ, Ctx>
export type FTk = FoundToken<Typ, Ctx>



// Tokens
export const minusTk: Tk = { type: "MINUS", string: "-" }
export const plusTk: Tk = { type: "PLUS", string: "+" }
export const multTk: Tk = { type: "MULT", string: "*" }
export const divTk: Tk = { type: "DIV", string: "/" }
export const powTk: Tk = { type: "POW", string: "^" }
export const sqrtTk: Tk = { type: "SQRT", string: "sqrt" }
export const lParenTk: Tk = { type: "LPAREN", string: "(", startCtx: "LPAREN" }
export const rparenTk: Tk = { type: "RPAREN", string: ")", endCtx: "LPAREN" }
export const numberTk: Tk = { type: "NUMBER", regex: /^\d+([.]\d+)?/ }
export const idfTk: Tk = { type: "IDENTIFIER", regex: /^[a-zA-Z_][0-9a-zA-Z_]*/ }
export const spaceTk: Tk = { type: "SPACE", regex: /^\s+/ }
export const unopenedRparenTk: Tk = { type: "UNOPENED_RPAREN", string: ")" }
export const unknownTk: Tk = { type: "UNKNOWN", matcher: input => input[0] }



// Common order of all tokens.
// Tokens are checked from first to last.
// Longer tokens usually must be placed first.
// Variable length regex tokens usually must be placed last.
const orderedTks: Tk[] = [
  // 4 symbols
  sqrtTk,
  
  // 1 symbol
  lParenTk,
  rparenTk,
  unopenedRparenTk,
  minusTk,
  plusTk,
  multTk,
  divTk,
  powTk,
  
  // 1+ symbol
  numberTk,
  idfTk,
  spaceTk,
  
  // unknown input
  unknownTk,
]



// Tokens in contexts
export const tokensContexts: TksCtxs = {
  "EXPR": orderedTks.filter(it => it.type !== "RPAREN"),
  "LPAREN": orderedTks.filter(it => it.type !== "UNOPENED_RPAREN"),
}



export function tokenize(
  input: string,
  contextStack: Ctx[] = ["EXPR"]
): [FTk[], Ctx[]] {
  return tokenizeString(input, tokensContexts, contextStack)
}
