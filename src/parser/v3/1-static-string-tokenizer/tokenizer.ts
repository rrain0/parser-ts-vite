import { arrDropLast } from "src/shared/utils/array/arrDropLast.ts"
import { isundef, notundef } from "src/shared/utils/ts/tsIs.ts"



export interface FoundToken<TokenType extends string, TokenContextType extends string> {
  token: Token<TokenType, TokenContextType>
  i: number
  value: string
}



export interface TokenPattern<TokenType extends string> {
  type: TokenType
  string?: string | undefined
  regex?: RegExp | undefined // Regex must search only at string start (use ^)
  matcher?: TokenMatcher | undefined // Matcher must search only at string start
}

export type TokenMatcher = (input: string) => string | undefined



export type Token<
  TokenType extends string, TokenContextType extends string
> = TokenPattern<TokenType> & TokenContextModifier<TokenContextType>

export interface TokenContextModifier<TokenContextType extends string> {
  // Token starts new context
  startCtx?: TokenContextType | undefined
  // Token ends current context
  endCtx?: TokenContextType | undefined
}



export type TokensContexts<
  TokenType extends string, TokenContextType extends string
> = Record<TokenContextType, Token<TokenType, TokenContextType>[]>






export function tokenize<
  TokenType extends string, TokenContextType extends string
>(
  input: string,
  tokensContexts: TokensContexts<TokenType, TokenContextType>,
  contextStack: TokenContextType[]
): [FoundToken<TokenType, TokenContextType>[], TokenContextType[]] {
  type Tk = TokenType
  type Ctx = TokenContextType
  type FTk = FoundToken<Tk, Ctx>
  
  const foundTokens: FTk[] = []
  const ctxStack: Ctx[] = [...contextStack]
  
  for (let i = 0; i < input.length; ) {
    const ctx = ctxStack.at(-1)
    if (isundef(ctx)) {
      throw new Error(
        `No context ` +
        `at index ${i} ` +
        `for '${input.substring(i - 16, i)}[${input[i]}]${input.substring(i + 1, i + 16)}'`
      )
    }
    
    const availableTokens = tokensContexts[ctx]
    if (!availableTokens?.length) {
      throw new Error(
        `No available tokens ` +
        `in context '${ctx}' ` +
        `at index ${i} ` +
        `for '${input.substring(i - 16, i)}[${input[i]}]${input.substring(i + 1, i + 16)}'`
      )
    }
    
    const found = matchToken(input, i, availableTokens)
    if (!found) {
      throw new Error(
        `No token found ` +
        `in context '${ctx}' ` +
        `at index ${i} ` +
        `for '${input.substring(i - 16, i)}[${input[i]}]${input.substring(i + 1, i + 16)}'`
      )
    }
    
    const { type, startCtx, endCtx } = found.token
    if (endCtx) {
      if (ctx !== endCtx) {
        throw new Error(
          `Token '${type}' must close context '${endCtx}', ` +
          `but current context is '${ctx}' ` +
          `at index ${i} ` +
          `for '${input.substring(i - 16, i)}[${input[i]}]${input.substring(i + 1, i + 16)}'`
        )
      }
      arrDropLast(ctxStack)
    }
    if (startCtx) {
      ctxStack.push(startCtx)
    }
    
    foundTokens.push(found)
    i = found.i + found.value.length
  }
  
  return [foundTokens, ctxStack]
}



function matchToken<
  TokenType extends string, TokenContextType extends string
>(
  input: string,
  i: number,
  tokens: Token<TokenType, TokenContextType>[]
): FoundToken<TokenType, TokenContextType> | undefined {
  for (const token of tokens) {
    // Try match by exact string
    if (notundef(token.string)) {
      const value = input.substring(i, i + token.string.length)
      if (token.string === value) {
        return { token, i, value }
      }
    }
    // Try match by regex
    else if (token.regex) {
      const fromValue = input.substring(i)
      const match = fromValue.match(token.regex)
      if (match) {
        const [value] = match
        return { token, i, value }
      }
    }
    // Try match by function-matcher
    else if (token.matcher) {
      const value = token.matcher(input.substring(i))
      if (notundef(value)) {
        return { token, i, value }
      }
    }
  }
}
