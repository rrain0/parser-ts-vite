import { notundef } from "src/shared/utils/ts/tsIs.ts"


// Chat GPT says I am implementing
// an explicit graph-based parser with multiple active execution roads.
// Architecture - a graph-based parsing engine with explicit frontier management.

/*
 Syntax:
 
 Emptiness - spaces or tabs.
 Line end - /r/n, /r, /n, sting end.
 
 Single-line comment: #... , //... .
 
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
// String end here is ok because I am making static tokenizer, not streaming.
export const lineEndPat: Pattern = `\r\n|\r|\n|$`
// Typical variable name
export const varNamePat: Pattern = `[A-Za-z_][A-Za-z0-9_]*`



export interface Template {
  templateType: string
  string?: string
  regex?: RegExp // Must be matched from string start (use ^ anchor)
}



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




/*
 Current context: literally the current typescript record-object.
 It can have name (contextType: string) or be anonymous (contextType?: undefined).
 
 Current operator: operator that directly contains current context in its array.
 
 "sequence" operator: succeeds when all roads succeed sequentially.
 
 "select" operator: succeeds when found first succeeded road.
 
 "templates operator: try match input against templates in array since current input index.
 They are tried in declaration order until first template is succeeded.
 
 
 Flags are for direct operators, containing current context.
 
 "exit" flag: if current context is succeeded then exit current operator.
 If "select" does not hit successful exit, then it selects from the start.
 If "sequence" does not hit successful exit, then it repeats from the start.
 If all "select" contexts were not succeeded then this road ends with an error.
 If all "sequence" contexts were not succeeded then this road ends with an error.
 success & exit: true is successful exit.
 optional: true & exit: true is successful exit.
 Therefore, "sequence" can successfully exit early.
 
 "optional" flag: current context is treated as successful anyway.
 Input is consumed on successful match.
 Input is not consumed when no match.
 
 "endless" flag: consume current context until the next context begins.
 This creates a token with undefined end until the next token is found.
 When in "endless" mode, then tokenizer tries to match the next token
 on every next input symbol sequentially (to not make separate regex for each case).
 optional: false in this case skips 1 char.
 If "endless" follows another "endless" then it is an error.
 "endless" must not appear in contexts of "select".
 "endless" means next token will be matched by for(ii++) { try match at ii }
 
 Tokens (and their direct contexts) with zero-length are dropped.
 
 
 "exitUntil" flag: assumes current context ends right before provided token
 and this end is not consumed by current context and will be consumed later
 as part of parent context or next new context.
 Creates 1 parallel road and processes 1 next token immediately.
 "exitUntil" cannot succeed current path, because operator just creates another path from current
 and moves as if processed context was not succeeded.
 Operator then moves normally on current main road.
 All branches are processed in defined order in operator.
 Tokenizer takes array of current roads (road ends)
 and moves each road 1 token forward until there is only one successful road.
 I am using "exitUntil" to discover a possible boundary,
 then allowing the parent grammar to decide what that boundary means.
 Road is treated as successful when defined in "exitUntil" operators & contexts are succeeded.
 If multiple roads succeeded from single context via "exitUntil" then it is error,
 and you need better define grammar config.
 
 
 "sequence" introduces ready road part.
 "select" introduces dfa (depth-first search).
 "exitUntil" introduces bfa (breadth-first search).
 */




export type Context = ContextType & ContextOperations & ContextFlags

export interface ContextType {
  contextType?: string
}
export interface ContextOperations {
  sequence?: Context[]
  select?: Context[]
  templates?: Template[]
}
export interface ContextFlags {
  exit?: boolean
  optional?: boolean
  endless?: boolean
  exitUntil?: boolean
}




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
      exitUntil: true,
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
          exitUntil: true,
          sequence: [
            { contextType: "SPACE" },
            { contextType: "COMMENT" },
          ],
        },
        {
          exitUntil: true,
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
  
  "ENVS": envsCtx,
}


