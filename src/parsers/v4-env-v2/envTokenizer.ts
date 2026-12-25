import { notundef } from "src/shared/utils/ts/tsIs.ts"



/*
 Syntax:
 
 Emptiness - пробелы и табы.
 Line end - /r/n, /r, /n, конец строки.
 
 Single-line comment: #... .
 Multiline comment: //... .
 
 Empty lines are ignored.
 
 ENV_VAR=VALUE
 Empitenss around var name is ignored.
 Empitenss around var value is ignored.
 Comment can begin after variable definition.
 
 Substitution: ENV_VAR=VALUE${VALUE2}VALUE${VALUE3}
 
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



export type Context = ContextDefinition & ContextOperations & ContextFlags

export interface ContextDefinition {
  contextType?: string
}
export interface ContextOperations {
  select?: Context[]
  sequence?: Context[]
  templates?: Template[]
}
export interface ContextFlags {
  exit?: boolean
  optional?: boolean
  endless?: boolean
  // "until" branches will be for(i++) { try match at i }
  until?: boolean
}




/*
 Current context: literally the current typescript record-object.
 It can have name or be anonymous

 "sequence" operator: all children must succeed in order.
 
 "select" operator: one branch must succeed, with a clearly defined branch priority.
 
 "exit" flag: if current context is succeeded then exit operator.
 If "select" does not hit successful exit, then it selects from the start.
 If "sequence" does not hit successful exit, then it repeats from the start.
 If all "select" branches were not succeeded then it is error branch.
 If all "sequence" branches were not succeeded then it is error branch.
 "sequence" can successfully exit early.
 
 "optional" flag: current context is treated as successful anyway.
 Input is consumed on successful match.
 Input is not consumed when no match.
 
 "endless" flag: consume content until the next child can begin.
 This creates a token with undefined end until the next token is found.
 When in "endless" mode, then tokenizer tries to match the next token
 on every next input symbol sequentially.
 
 Tokens with zero-length are dropped.
 
 "until" flag: assume the next token type but not read input yet.
 This flag means the context end which should not be consumed by current operator's context.
 */



export const spaceCtx: Context = {
  contextType: "SPACE",
  templates: [spaceTemplate],
}
export const lineEndCtx: Context = {
  contextType: "LINE_END",
  templates: [lineEndTemplate],
}


export const blankLineEndCtx: Context = {
  contextType: "BLANK_LINE_END",
  sequence: [
    { contextType: "SPACE", optional: true },
    { contextType: "LINE_END", exit: true },
  ],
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
      // "endless" defines this context to be ended after next context is started
      endless: true,
      optional: true,
    },
    {
      contextType: "LINE_END",
      // "until" defines this context to be the next in advance but not reads input
      until: true,
      exit: true,
    },
  ],
}



const valueCtx: Context = {
  contextType: "VALUE",
  sequence: [
    {
      contextType: "RAW_VALUE",
      sequence: [
        {
          contextType: "RAW_VALUE_CONTENT",
          endless: true,
          optional: true,
        },
        {
          exit: true,
          select: [
            {
              contextType: "VALUE_SUBSTITUTION",
              until: true,
              exit: true,
            },
            {
              contextType: "BLANK_LINE_END",
              until: true,
              exit: true,
            },
          ],
        },
      ],
    },
    { contextType: "VALUE_SUBSTITUTION", optional: true },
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
    { contextType: "VALUE", exit: true },
  ],
}



export const lineCtx: Context = {
  contextType: "LINE",
  sequence: [
    {
      optional: true,
      select: [
        { contextType: "SPACE" },
        { contextType: "COMMENT" },
        { contextType: "EXPRESSION" },
      ],
    },
    { contextType: "LINE_END", exit: true },
  ],
}



export const envsCtx: Context = {
  contextType: "ENVS",
  select: [
    { contextType: "LINE" },
  ],
}



export type ContextNodes = Record<string, Context>



export const contexts: ContextNodes = {
  "SPACE": spaceCtx,
  "LINE_END": lineEndCtx,
  "BLANK_LINE_END": blankLineEndCtx,
  "COMMENT": commentCtx,
  "SINGLE_LINE_COMMENT": singleLineCommentCtx,
  "VALUE": valueCtx,
  "VALUE_SUBSTITUTION": valueSubstitutionCtx,
  "EXPRESSION": expressionCtx,
  "LINE": lineCtx,
  "ENVS": envsCtx,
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
