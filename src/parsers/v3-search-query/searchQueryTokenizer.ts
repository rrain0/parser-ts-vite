import {
  type FoundToken,
  type Token,
  tokenize as tokenizeString,
  type TokensContexts,
} from "src/parser/v3/1-static-string-tokenizer/tokenizer.ts"



// Configure search query tokenizer

export type TokenType =
  | "OR"
  | "AND"
  | "EQ"
  | "NEQ"
  | "GT"
  | "LT"
  | "GTE"
  | "LTE"
  | "DOT"
  | "LPAREN"
  | "RPAREN"
  | "LDQUOTE"
  | "RDQUOTE"
  | "NUMBER"
  | "STRING"
  | "IDENTIFIER"
  | "SPACE"

export type TokenContextType =
  | "EXPR"
  | "LPAREN"
  | "LDQUOTE"



export type Typ = TokenType
export type Ctx = TokenContextType
export type Tk = Token<Typ, Ctx>
export type TksCtxs = TokensContexts<Typ, Ctx>
export type FTk = FoundToken<Typ, Ctx>



// Tokens
export const orTk: Tk = { type: "OR", regex: /^(or|OR)/ }
export const andTk: Tk = { type: "AND", regex: /^(and|AND)/ }
export const eqTk: Tk = { type: "EQ", string: "=" }
export const neqTk: Tk = { type: "NEQ", string: "!=" }
export const gtTk: Tk = { type: "GT", string: ">" }
export const ltTk: Tk = { type: "LT", string: "<" }
export const gteTk: Tk = { type: "GTE", string: ">=" }
export const lteTk: Tk = { type: "LTE", string: "<=" }
export const dotTk: Tk = { type: "DOT", string: "." }
export const lparenTk: Tk = { type: "LPAREN", string: "(", startCtx: "LPAREN" }
export const rparenTk: Tk = { type: "RPAREN", string: ")", endCtx: "LPAREN" }
export const ldquoteTk: Tk = { type: "LDQUOTE", string: '"', startCtx: "LDQUOTE" }
export const rdquoteTk: Tk = { type: "RDQUOTE", string: '"', endCtx: "LDQUOTE" }
export const numberTk: Tk = { type: "NUMBER", regex: /^\d+([.]\d+)?/ }
export const stringTk: Tk = { type: "STRING", regex: /^[^"]*/ }
export const idfTk: Tk = { type: "IDENTIFIER", regex: /^[a-zA-Z_]+/ }
export const spaceTk: Tk = { type: "SPACE", regex: /^\s+/ }



// Common order of all tokens.
// Tokens are checked from first to last.
// Longer tokens usually must be placed first.
// Variable length regex tokens usually must be placed last.
const orderedTks: Tk[] = [
  // 3 symbols
  andTk,
  
  // 2 symbols
  orTk,
  neqTk,
  gteTk,
  lteTk,
  
  // 1 symbol
  eqTk,
  gtTk,
  ltTk,
  dotTk,
  lparenTk,
  rparenTk,
  ldquoteTk,
  rdquoteTk,
  
  // 1+ symbol
  numberTk,
  stringTk,
  idfTk,
  spaceTk,
]



// Tokens in contexts.
const tokensContexts: TksCtxs = {
  "EXPR": orderedTks.filter(it => {
    const exclued: Typ[] = ["RPAREN", "RDQUOTE", "STRING"]
    return !exclued.includes(it.type)
  }),
  "LPAREN": orderedTks.filter(it => {
    const exclued: Typ[] = ["RDQUOTE", "STRING"]
    return !exclued.includes(it.type)
  }),
  "LDQUOTE": orderedTks.filter(it => {
    const included: Typ[] = ["RDQUOTE", "STRING"]
    return included.includes(it.type)
  }),
}



export function tokenize(
  input: string,
  contextStack: Ctx[] = ["EXPR"]
): [FTk[], Ctx[]] {
  return tokenizeString(input, tokensContexts, contextStack)
}
