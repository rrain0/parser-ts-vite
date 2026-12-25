import type { Context, ContextCollection, Pattern, Template } from "./tokenizer.ts"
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
  select: [{ templates: [lineEndTemplate], exit: true }, { eof: true, exit: true }],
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



// determines priority, so trailing spaces stay outside RAW_VALUE.
const raw: Context = {
  contextType: "RAW_VALUE", endless: true, optional: true,
  stopBefore: /^(?:[\r\n]|\$\{|[ \t]+(?:#|\/\/))/,
}
const valueCtx: Context = {
  contextType: "VALUE",
  select: [
    { parallel: true, sequence: [raw, { contextType: "VALUE_SUBSTITUTION", exit: true }] },
    { parallel: true, exit: true, sequence: [
      raw, { contextType: "SPACE" }, { contextType: "COMMENT", exit: true },
    ] },
    { parallel: true, exit: true, sequence: [
      raw, { contextType: "SPACE", optional: true }, { contextType: "LINE_END", exit: true },
    ] },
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
    { eof: true, exit: true },
    { contextType: "SPACE" },
    { contextType: "COMMENT" },
    { contextType: "EXPRESSION" },
    { contextType: "LINE_END" },
  ],
}





export const contextCollection: ContextCollection = {
  VAR_NAME: { templates: [varNameTemplate] },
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
