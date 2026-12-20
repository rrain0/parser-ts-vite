import { notundef } from "src/shared/utils/ts/tsIs.ts"



/*
 Синтаксис:
 
 Пустота - пробелы и табы.
 Конец линии - /r/n, /r, /n, конец строки.
 
 Однострочный коммент: #... .
 Однострочный коммент: //... .
 
 Пустые строки игнорируются.
 
 ENV_VAR=VALUE
 Пустота вокруг имени переменной игнорируется.
 Пустота вокруг значения переменной игнорируется.
 Коммент может начаться на строке с переменной.
 
 Подстановка: ENV_VAR=VALUE${VALUE2}VALUE${VALUE3}
 
 */


/*
 Ограничения: токен может закрыть 1 текущий контекст или создать один текущий вложенный контекст.
 
 TODO:
 Вопрос: может ли токенайзер закрыть внешние переданные контексты? (да)
 Вопрос: может ли токен закрыть несколько контекстов + создать новый? (да,
 как отступы разного уровня в питоне, но должен ли это токенайзер или парсер - хз)
 */


/*
 "A=1"
 "A=1   # c"
 "A=${B}    "
 */





export type Pattern = string




// Any spaces (whitespace, tab)
export const spacePat: Pattern = `[ \t]`
// Line end (line feed or string end)
export const lineEndPat: Pattern = `\r\n|\r|\n|$`
// Typical variable name
export const varNamePat: Pattern = `[A-Za-z_][A-Za-z0-9_]*`



export interface Template {
  templateType: string
  string?: string
  regex?: RegExp
}



export const spaceTemplate: Template =
  { templateType: "SPACE", regex: RegExp(`^${spacePat}+`) }
export const lineEndTemplate: Template =
  { templateType: "LINE_END", regex: RegExp(`^(${lineEndPat})`) }

export const hashTemplate: Template =
  { templateType: "HASH", string: "#" }
export const dslashTemplate: Template =
  { templateType: "DSLASH", string: "//" }

export const varNameTemplate: Template =
  { templateType: "VAR_NAME", regex: RegExp(`^${varNamePat}`) }

export const eqTemplate: Template =
  { templateType: "EQ", string: "=" }

export const dollarLcurlyTemplate: Template =
  { templateType: "DOLLAR_LCURLY", string: "${" }
export const rcurlyTemplate: Template =
  { templateType: "RCURLY", string: "}" }



export type Context = ContextDefinition & ContextOperation & ContextModifier
export type Contexts = Context[]

export interface ContextDefinition {
  contextType?: string
}
export interface ContextOperation {
  select?: Contexts
  sequence?: Contexts
  // "until" branches will be for(i++) { try match at i }
  until?: ContextOperation & ContextModifier
  templates?: Template[]
}
export interface ContextModifier {
  exit?: boolean
  optional?: boolean
}



export const spaceCtx: Context = {
  contextType: "SPACE",
  templates: [spaceTemplate],
}
export const lineEndCtx: Context = {
  contextType: "LINE_END",
  templates: [lineEndTemplate],
}




export const commentCtx: Context = {
  contextType: "COMMENT",
  select: [
    { contextType: "SINGLE_LINE_COMMENT", exit: true },
  ],
}
export const singleLineCommentCtx: Context = {
  contextType: "SINGLE_LINE_COMMENT",
  sequence: [
    {
      contextType: "SINGLE_LINE_COMMENT_START",
      templates: [hashTemplate, dslashTemplate],
    },
    { contextType: "SPACE", optional: true },
    {
      contextType: "SINGLE_LINE_COMMENT_CONTENT",
      optional: true,
      exit: true,
      until: {
        sequence: [
          { contextType: "LINE_END" },
        ],
      },
    },
  ],
}



export const valueSubstitutionCtx: Context = {
  contextType: "VALUE_SUBSTITUTION",
  sequence: [
    {
      contextType: "VALUE_SUBSTITUTION_START",
      templates: [dollarLcurlyTemplate],
    },
    {
      contextType: "VALUE_SUBSTITUTION_CONTENT",
      sequence: [
        { contextType: "SPACE", optional: true },
        { contextType: "VAR_NAME" },
        { contextType: "SPACE", optional: true, exit: true },
      ],
    },
    {
      contextType: "VALUE_SUBSTITUTION_END",
      templates: [rcurlyTemplate],
      exit: true,
    },
  ],
}



export const expressionCtx: Context = {
  contextType: "EXPRESSION",
  sequence: [
    {
      contextType: "VAR_NAME",
      templates: [varNameTemplate],
    },
    { contextType: "SPACE", optional: true },
    {
      contextType: "EQ",
      templates: [eqTemplate],
    },
    { contextType: "SPACE", optional: true },
    {
      contextType: "VALUE",
      select: [
        {
          contextType: "RAW_VALUE",
          optional: true,
          until: {
            select: [
              { contextType: "VALUE_SUBSTITUTION" },
              {
                sequence: [
                  { contextType: "SPACE", optional: true },
                  { contextType: "LINE_END", exit: true },
                ],
              },
              {
                sequence: [
                  { contextType: "SPACE" },
                  { contextType: "COMMENT", exit: true },
                ],
              },
            ],
          },
        },
      ],
    },
  ],
}



export const envsCtx: Context = {
  contextType: "ENVS",
  select: [
    { contextType: "SPACE" },
    { contextType: "LINE_END" },
    { contextType: "COMMENT" },
    { contextType: "EXPRESSION" },
  ],
}



export type ContextNodes = Record<string, Context>



export const contexts: ContextNodes = {
  "ENVS": envsCtx,
  "SPACE": spaceCtx,
  "LINE_END": lineEndCtx,
  "COMMENT": commentCtx,
  "SINGLE_LINE_COMMENT": singleLineCommentCtx,
  "VALUE_SUBSTITUTION": valueSubstitutionCtx,
  "EXPRESSION": expressionCtx,
}



export interface Token {
  tokenType: string
  i: number
  value: string
}
export interface ContextPath {
  stack: StackEntry[]
  i0: number
}
export interface StackEntry {
  context: Context
  operatorI: number
  success: boolean
}



export function tokenize(
  input: string
) {
  console.log("ENTERING TOKENIZE")
  const tokens: Token[] = []
  const paths: ContextPath[] = [
    {
      stack: [{
        context: contexts["ENVS"],
        operatorI: -1,
        success: false,
      }],
      i0: 0,
    },
  ]
  
  let si = 0 // stack index
  let ii = 0 // input index
  
  while (ii < input.length) {
    
    console.log("TOKENS", JSON.stringify(tokens))
    
    const path = paths[0]
    const { stack } = path
    const curr = stack[path.i0 + si]
    if (!curr) {
      throw new Error(
        `Curr context must be present`
      )
    }
    
    {
      const { context } = curr
      const { contextType, select, sequence, until, templates } = context
      const hasDefinition = !!contextType
      const hasOperation = !!(select || sequence || until || templates)
      
      if (!hasDefinition && !hasOperation) {
        throw new Error(
          `Context must have definition or operation`
        )
      }
      
      if (hasDefinition && !hasOperation) {
        const context = contexts[contextType]
        if (!context) {
          throw new Error(
            `Context node not found`
          )
        }
        // Need copy modifiers
        curr.context = { ...context, ...curr.context }
        continue
      }
    }
    
    const { optional, exit, select, sequence, until, templates } = curr.context
    
    const prev = path.stack[path.i0 + si - 1] ?? { }
    
    if (select) {
      if (curr.operatorI >= 0) {
        if (curr.success && select[curr.operatorI].exit) {
          prev.success = true
          path.stack.pop()
          si--
          continue
        }
        if (curr.success) {
          curr.operatorI = -1
          curr.success = false
          continue
        }
      }
      
      curr.operatorI++
      curr.success = false
      
      if (curr.operatorI >= select.length) {
        if (optional) {
          prev.success = true
          path.stack.pop()
          si--
          continue
        }
        
        curr.operatorI = -1
        curr.success = false
        continue
      }
      
      const nextNode = select[curr.operatorI]
      const next: StackEntry = {
        context: nextNode,
        operatorI: -1,
        success: false,
      }
      path.stack.push(next)
      si++
      continue
    }
    else if (sequence) {
      if (curr.operatorI >= 0) {
        if ((curr.success || sequence[curr.operatorI].optional) && sequence[curr.operatorI].exit) {
          prev.success = true
          path.stack.pop()
          si--
          continue
        }
        if (!(curr.success || sequence[curr.operatorI].optional)) {
          prev.success = false
          path.stack.pop()
          si--
          continue
        }
      }
      
      curr.operatorI++
      curr.success = false
      
      if (curr.operatorI >= sequence.length) {
        prev.success = false
        path.stack.pop()
        si--
        continue
      }
      
      const nextNode = sequence[curr.operatorI]
      const next: StackEntry = {
        context: nextNode,
        operatorI: 0,
        success: false,
      }
      path.stack.push(next)
      si++
      continue
    }
    else if (until) {
      
      continue
    }
    else if (templates) {
      const match = matchToken(input, ii, templates)
      if (match) {
        const { tokenType, i, value } = match
        tokens.push({ tokenType, i, value })
        ii = i + value.length
        prev.success = true
        path.stack.pop()
        si--
        continue
      }
      else {
        prev.success = false
        path.stack.pop()
        si--
        continue
      }
      continue
    }
  }
  
  console.log("TOKENS FINAL", JSON.stringify(tokens))
  
  return tokens
}



function matchToken(
  input: string,
  i: number,
  templates: Template[]
): Token | undefined {
  for (const template of templates) {
    // Try match by exact string
    if (notundef(template.string)) {
      const value = input.substring(i, i + template.string.length)
      if (template.string === value) {
        return { tokenType: template.templateType, i, value }
      }
    }
    // Try match by regex
    else if (template.regex) {
      const fromValue = input.substring(i)
      const match = fromValue.match(template.regex)
      if (match) {
        const [value] = match
        return { tokenType: template.templateType, i, value }
      }
    }
  }
}
