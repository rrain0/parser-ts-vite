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



export type Context = ContextDefinition & ContextOperation
export type NextContext = Context & ContextModifier
export type NextContexts = NextContext[]

export interface ContextDefinition {
  contextType?: string
}
export interface ContextOperation {
  select?: NextContexts
  sequence?: NextContexts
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
        { contextType: "SPACE", optional: true },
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



export const contextNodes: ContextNodes = {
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
export interface ContextBranch {
  stack: StackEntry[]
  i0: number
}
export interface StackEntry {
  node: NextContext
  operatorI: number
  reset: boolean
  success: boolean
}



export function tokenize(
  input: string
) {
  console.log("ENTERING TOKENIZE")
  const tokens: Token[] = []
  const branches: ContextBranch[] = [
    {
      stack: [{
        node: contextNodes["ENVS"],
        operatorI: 0,
        reset: true,
        success: false,
      }],
      i0: 0,
    },
  ]
  let ci = 0
  let ii = 0
  while (ii < input.length) {
    console.log("TOKENS", JSON.stringify(tokens))
    const branch = branches[0]
    const { stack } = branch
    const context = stack[branch.i0 + ci]
    const { node } = context
    
    const { contextType, select, sequence, until, templates } = node
    const hasDefinition = !!contextType
    const hasOperation = !!(select || sequence || until || templates)
    
    if (!hasDefinition && !hasOperation) {
      throw new Error(
        `Context must have definition or operation`
      )
    }
    
    if (hasDefinition && !hasOperation) {
      context.node = contextNodes[contextType]
      continue
    }
    
    const prevContext = branch.stack[branch.i0 + ci - 1]
    
    if (select) {
      if (context.reset) context.operatorI = 0
      
      if (context.success && select[context.operatorI].exit) {
        prevContext.success = true
        branch.stack.pop()
        ci--
        continue
      }
      if (context.success) {
        context.operatorI = 0
        context.reset = true
      }
      context.success = false
      
      if (!context.reset) context.operatorI++
      context.reset = false
      
      if (context.operatorI >= select.length) {
        branch.stack.pop()
        ci--
        continue
      }
      
      const nextNode = select[context.operatorI]
      const nextStackEntry: StackEntry = {
        node: nextNode,
        operatorI: 0,
        reset: true,
        success: false,
      }
      branch.stack.push(nextStackEntry)
      ci++
      continue
    }
    else if (sequence) {
      if (context.reset) context.operatorI = 0
      
      if (context.success && sequence[context.operatorI].exit) {
        prevContext.success = true
        branch.stack.pop()
        ci--
        continue
      }
      context.success = false
      
      if (!context.reset) context.operatorI++
      context.reset = false
      
      if (context.operatorI >= sequence.length) {
        prevContext.success = true
        branch.stack.pop()
        ci--
        continue
      }
      
      const nextNode = sequence[context.operatorI]
      const nextStackEntry: StackEntry = {
        node: nextNode,
        operatorI: 0,
        reset: true,
        success: false,
      }
      branch.stack.push(nextStackEntry)
      ci++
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
        prevContext.success = true
        branch.stack.pop()
        ci--
        continue
      }
      else {
        prevContext.success = false
        branch.stack.pop()
        ci--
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

