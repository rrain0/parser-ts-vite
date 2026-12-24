import { notundef } from "src/shared/utils/ts/tsIs.ts"


// Chat GPT says I am implementing
// an explicit graph-based parser with multiple active execution roads.
// Architecture - a graph-based parsing engine with explicit frontier management.

/*
 Syntax:
 
 Space: whitespaces or tabs.
 Line end: /r/n, /r, /n, sting end.
 
 Single-line comment: #... , //... .
 
 Variable definition: ENV_VAR=VALUE
 Empitenss around var name is ignored.
 Empitenss around var value is ignored.
 Comment can begin after variable definition after space.
 
 Substitution: ENV_VAR=RAW_VALUE${ENV_VAR_2}RAW_VALUE${ENV_VAR_3}${ENV_VAR_4}
 
 */


/*
  Valid syntax:
 "A=1"
 "A=1   # c"
 "A=${B}    "
 */

/*
 
 Templates & contexts have two different responsibilities:
 - Templates describe how to recognize individual pieces of input.
 - Contexts describe how those pieces relate to one another.


 */



/*
  PATTERN
  Patterns are to be inserted in complete regex to match specific input.


  TEMPLATE
  Template have type that will be a token type.
  Template may have string or regex to match against.
  If regex exists, ignore string and try match regex.
  Otherwise, if string exists, try match string.
  Otherwise, if nothing exists, create Invalid config error.
  Exists means exists literally, match result doesn't matter.
  Regex must be made so it must check match from the beginning of string (use ^ anchor).
  
  
  CONTEXT
  Context may have type or be anonymous.
  If token found by this context and there is not templateType to be used as tokenType,
  you should use contextType as tokenType.
  
  OPERATOR
  Operator processes an array of contexts.
  Only contexts that are directly in the operator's array
  have influence on operator's execution via flags and match success.
  
  exit context: context with { exit: true }.
  optional context: context with { optional: true }.
  successful context: context is matched or is optional.
  
  "sequence" operator
 Executes all contexts sequentially.
 - Contexts are processed in declaration order.
 - When context is entered to be processed,
 it must be processed fully before moving to the next context.
 - If sequence hits successful exit context, it terminates successfully.
 - If sequence doesn't hit successful exit context, it repeats.
 - If sequence hits unsuccessful context, it fails.
 
 "select" operator
 Executes contexts in declaration order until it executes first successful context.
 - The first successful exit context terminates operator successfully.
 - The first successful not exit context repeats operator execution.
 - Later contexts aren't evaluated after a successful context.
 - If every context fails, the select fails.
 
 If sequence exists, select is ignored.
 Then if select exists, templates are ignored.
 
 TEMPLATES
 Array or templates.
 Tempalates are executed in defined order until successful template found.
 
 
 FLAG
 "exit" flag
 Context that have { exit: true } terminates operator successfully when this context succeeds.
 
 "optional" flag
 Context that have { optional: true } always succeeds and may produce tokens or may not.
 
 "endless" flag
 Context that have { endless: true } produces token with undefined end immediately.
 The end of this token is defined when the next token is found.
 The next token is searched sequentially at each next input index until match.
 When endless context is optional, the next token is searched from current input index.
 When endless context is not optional, the next token is searched from next input index.
 If there are two sequential endless tokens at runtime then it is Invalid config error.
 Therefore, select must not contain endless context.
 
 "parallel" flag
 Normally, context may succeed or may not.
 If { parallel: true } then context is succeeded and is not succeeded simultaneously.
 For source road it is always treated unsuccessful and not consumed.
 But when parallel flag is found, new alternative road are created from current source road.
 For alternative road it is consumed.
 And alternative road can be considered successful or not later.
 Alternative road success is defined by content of context containing { parallel: true }.
 When operators & contexts that are DEFINED DIRECTLY in parallel context are consumed in order,
 then this alternative road is treated as successful.
 First defined successful alternative road retains.
 If none of alt roads are successful, then source road retains.
 
 TOKEN
 Tokens with zero lenght are discarded.
 Context that produces zero-lenght token directly is also discarded.
 */
/*
  FOR AI
  
  Don't overcomplicate typescript types trying to introduce unions of records,
  it is hard to use and maintain.
  
  Tokenizer storage: A graph of roads.
  Tokenizer have array of road ends.
  Roads cannot merge, only be created, be continued or be dropped.
  
 */




export type Pattern = string


export interface Template {
  templateType: string
  string?: string
  regex?: RegExp // Must be matched from string start (use ^ anchor)
}


export type Context = ContextType & ContextFlags & ContextOperations

export interface ContextType {
  contextType?: string
}
export interface ContextFlags {
  exit?: boolean
  optional?: boolean
  endless?: boolean
  parallel?: boolean
}
export interface ContextOperations {
  sequence?: Context[]
  select?: Context[]
  templates?: Template[]
}


export type ContextCollection = Record<string, Context>



/*** PATTERNS ***/

// Any spaces (whitespace, tab).
export const spacePat: Pattern = `[ \t]`

// Line end (line feed or string end).
// String end here is ok because I make static tokenizer, not streaming.
export const lineEndPat: Pattern = `\r\n|\r|\n|$`

// Typical variable name.
export const varNamePat: Pattern = `[A-Za-z_][A-Za-z0-9_]*`



/*** TEMPLATES ***/

export const spaceTemplate: Template =
  { templateType: "SPACE", regex: RegExp(`^(${spacePat}+)`) }
export const lineEndTemplate: Template =
  { templateType: "LINE_END", regex: RegExp(`^(${lineEndPat})`) }

export const hashTemplate: Template =
  { templateType: "HASH", string: "#" }
export const dslashTemplate: Template =
  { templateType: "DSLASH", string: "//" }

export const varNameTemplate: Template =
  { templateType: "VAR_NAME", regex: RegExp(`^(${varNamePat})`) }

export const eqTemplate: Template =
  { templateType: "EQ", string: "=" }

export const dollarLcurlyTemplate: Template =
  { templateType: "DOLLAR_LCURLY", string: "${" }
export const rcurlyTemplate: Template =
  { templateType: "RCURLY", string: "}" }



/*** CONTEXTS ***/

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
      endless: true,
      optional: true,
    },
    {
      contextType: "LINE_END",
      parallel: true,
      exit: true,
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



/*
 After endless "RAW_VALUE" we create "SPACE" & "LINE_END" roads
 to be checked and if one of them is eventually success
 then there was select exit to parent context, and it is ok.
 Main road always skips this select exit beacuse for it this select never succeeded.
 And after it there is only one mandatory path "VALUE_SUBSTITUTION".
 And after it the sequence cycle reapeats to try find anoter parts of "VALUE".
 */
const valueCtx: Context = {
  contextType: "VALUE",
  sequence: [
    {
      contextType: "RAW_VALUE",
      endless: true,
      optional: true,
    },
    {
      exit: true,
      select: [
        {
          exit: true,
          parallel: true,
          sequence: [
            { contextType: "SPACE" },
            { contextType: "COMMENT" },
          ],
        },
        {
          exit: true,
          parallel: true,
          sequence: [
            { contextType: "SPACE", optional: true },
            { contextType: "LINE_END" },
          ],
        },
      ],
    },
    { contextType: "VALUE_SUBSTITUTION" },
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



export const envsCtx: Context = {
  contextType: "ENVS",
  select: [
    { contextType: "SPACE" },
    { contextType: "COMMENT" },
    { contextType: "EXPRESSION" },
    { contextType: "LINE_END" },
  ],
}





export const contextCollection: ContextCollection = {
  "SPACE": spaceCtx,
  "LINE_END": lineEndCtx,
  "BLANK_LINE_END": blankLineEndCtx,
  
  "COMMENT": commentCtx,
  "SINGLE_LINE_COMMENT": singleLineCommentCtx,
  
  "VALUE": valueCtx,
  "VALUE_SUBSTITUTION": valueSubstitutionCtx,
  
  "EXPRESSION": expressionCtx,
  
  "ENVS": envsCtx,
}


