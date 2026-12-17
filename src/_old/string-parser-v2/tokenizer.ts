import { arrDropLast } from "src/shared/utils/array/arrDropLast.ts"
import { eqJson } from "src/shared/utils/js/eq.ts"
import { notundef } from "src/shared/utils/ts/tsIs.ts"



// TODO NEXT:
//   If input changes, then calculate which single part of string was changed
//   (compare chars from start to first different & from end to first different),
//   then invalidate tokens at diff
//   then search from first invalidated place until end of string
//   OR store contextStack & tokens and search until retained contextStack & token are equal
//   OR maybe it is enough to store current (context & token)[].
//
//   Тут есть проблема: если строка хоть как-то изменилась, всегда есть вероятность,
//   что был задан такой токен, который начнёт совпадать с самого начала строки.
//   Но это можно законтрить тем, что отметить некоторые токены в данном контексте уникальными,
//   то есть что их содержимое не может являтся подстрокой другого токена в данном контексте.
//   Тогда надо найти в строках первый несовпадающий символ, к нему взять токен,
//   взять токен перед этим, и от него пойти назад пока не дойдём до уникального токена,
//   со следующего после уникального токена запускаем процесс поиска токенов как обычно.
//   Если индексы нового найденного токена находятся в хвосте неизменённой части строки с конца и
//   существует такой же токен (включая стэк контекстов) найденный в предыдущей строке,
//   значит поиск можно остановить на этом.


/*
Сделать TokenType & Token вместо Token & Lexeme
Сделать NodeType & Node вместо Node & AstNode
 */

/*
 I. Context Stack
 У каждого токена нужно хранить текущий context stack.
 Если два токена полностью одинаковые по
 содержимому, индексам, стэку контекста, тогда они одинаковые.
 
 Зачем хранить стэк контекста?:
 1) В изменённой части строки может быть задан новый контекст в котором
 оставшаяся неизменной хвостовая часть строки может собираться в другие токены,
 хотя сами токены без контекста могут и не измениться.
 Например: `(a='str'` => `'<div a='str'`
 2) Влияет на итоговое форматирование (отступы, подсветка).
 Если не хранить стэк, тогда форматтер должен будет всегда переформатировать до конца
 или идти с начала или всё равно у себя хранить токены со стэками или стэк отдельно.
 */

/*
 II. Эксклюзивные токены.
 Это такие токены, которые не могут быть частью других токенов в текущем контексте.
 !!!! Не сработает, потому что какой-то токен может начать совпадать и в контексте выше и совпадёт,
 захватив текущий токен. Так что видимо пока отложим эту тему,
 туда явно надо потратить значительное кол-во времени.
 Зачем нужны эксклюзивные токены?:
 1) Если мы изменили часть строки, всегда есть шанс, что совпадёт какой-то другой токен,
 который может начинаться прямо с начала строки.
 Когда мы помечаем какой-то токен эксклюзивным, мы говорим, что такого произойти не может,
 следовательно дальше искать назад к началу строки нет смысла.
 2) Можно бы было автоматически вычислять эксклюзивность, если перед этим компилировать токены
 в дерево символов, но токен может задаваться регуляркой или функцией, так что делаем это вручную.
 */


export interface TokenPattern<TokenType extends string> {
  type: TokenType
  string?: string | undefined
  pattern?: RegExp | undefined
  matcher?: TokenMatcher | undefined
}

export type TokenMatcher = (input: string, i: number) => TokenMatch | undefined

export type TokenMatch = { i: number; value: string }

export interface TokenContextModifier<TokenContextType extends string> {
  // Token starts new context
  startCtx?: TokenContextType | undefined
  // Token ends current context
  endCtx?: TokenContextType | undefined
}

export type Token<TokenType extends string, TokenContextType extends string> =
  TokenPattern<TokenType> & TokenContextModifier<TokenContextType>

export type ContextsOfTokens<
  TokenType extends string,
  TokenContextType extends string
> = Record<TokenContextType, Token<TokenType, TokenContextType>[]>




export interface Lexeme<TokenType extends string, TokenContextType extends string> {
  token: Token<TokenType, TokenContextType>
  i: number
  value: string
}




export function tokenize<
  TokenType extends string,
  TokenContextType extends string
>(
  input: string,
  contexts: ContextsOfTokens<TokenType, TokenContextType>,
  rootContext: TokenContextType
): Lexeme<TokenType, TokenContextType>[] {
  type T = TokenType
  type Ctx = TokenContextType
  type Lx = Lexeme<T, Ctx>
  
  const lexemes: Lx[] = []
  const ctxStack: Ctx[] = [rootContext]
  
  for (let i = 0; i < input.length; ) {
    const ctx = ctxStack.at(-1)!
    
    const availableTokens = contexts[ctx]
    if (!availableTokens?.length) {
      throw new Error(`No available tokens for context '${ctx}'`)
    }
    
    const lexeme = matchToken(input, i, availableTokens)
    if (!lexeme) {
      throw new Error(
        `No lexeme found at ${i} for '${input.substring(i, i + 16)}'... in context '${ctx}'`
      )
    }
    
    const { type, startCtx, endCtx } = lexeme.token
    if (endCtx) {
      if (ctx !== endCtx) {
        throw new Error(`Token of type '${type}' must be in context '${ctx}'`)
      }
      arrDropLast(ctxStack)
    }
    if (startCtx) {
      ctxStack.push(startCtx)
    }
    
    lexemes.push(lexeme)
    i = lexeme.i + lexeme.value.length
  }
  
  if (!eqJson(ctxStack, [rootContext])) {
    throw new Error(`Unclosed contexts: ${JSON.stringify(ctxStack.slice(1))}`)
  }
  
  return lexemes
}




function matchToken<TokenType extends string, TokenContextType extends string>(
  input: string,
  i: number,
  tokens: Token<TokenType, TokenContextType>[]
): Lexeme<TokenType, TokenContextType> | undefined {
  for (const token of tokens) {
    if (notundef(token.string)) {
      const value = input.substring(i, i + token.string.length)
      if (token.string === value) {
        return { token, i, value }
      }
    }
    else if (token.pattern) {
      const fromValue = input.substring(i)
      const match = fromValue.match(token.pattern)
      if (match) {
        const [value] = match
        return { token, i, value }
      }
    }
    else if (token.matcher) {
      const match = token.matcher(input, i)
      if (match) {
        const { i, value } = match
        return { token, i, value }
      }
    }
  }
}
