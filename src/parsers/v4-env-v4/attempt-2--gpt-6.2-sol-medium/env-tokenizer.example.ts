import { Tokenizer } from './generic-tokenizer.ts'
import type { Context, ContextCollection, Pattern, Template } from './generic-tokenizer.ts'

export const spacePat: Pattern = `[ \\t]`
// EOF is a separate control context: this regex must consume input.
export const lineEndPat: Pattern = `\\r\\n|\\r|\\n`
export const varNamePat: Pattern = `[A-Za-z_][A-Za-z0-9_]*`

export const spaceTemplate: Template = { templateType: 'SPACE', regex: new RegExp(`^(${spacePat}+)`) }
export const lineEndTemplate: Template = { templateType: 'LINE_END', regex: new RegExp(`^(${lineEndPat})`) }
export const hashTemplate: Template = { templateType: 'HASH', string: '#' }
export const dslashTemplate: Template = { templateType: 'DSLASH', string: '//' }
export const varNameTemplate: Template = { templateType: 'VAR_NAME', regex: new RegExp(`^(${varNamePat})`) }
export const eqTemplate: Template = { templateType: 'EQ', string: '=' }
export const dollarLcurlyTemplate: Template = { templateType: 'DOLLAR_LCURLY', string: '${' }
export const rcurlyTemplate: Template = { templateType: 'RCURLY', string: '}' }

export const spaceCtx: Context = { contextType: 'SPACE', templates: [spaceTemplate] }
export const varNameCtx: Context = { contextType: 'VAR_NAME', templates: [varNameTemplate] }
export const lineEndCtx: Context = {
  contextType: 'LINE_END',
  select: [
    { templates: [lineEndTemplate], exit: true },
    { eof: true, exit: true },
  ],
}
export const blankLineEndCtx: Context = {
  contextType: 'BLANK_LINE_END',
  sequence: [{ contextType: 'SPACE', optional: true }, { contextType: 'LINE_END', exit: true }],
}
export const singleLineCommentCtx: Context = {
  contextType: 'SINGLE_LINE_COMMENT',
  sequence: [
    { contextType: 'SINGLE_LINE_COMMENT_START', templates: [hashTemplate, dslashTemplate] },
    { contextType: 'SPACE', optional: true },
    { contextType: 'SINGLE_LINE_COMMENT_CONTENT', endless: true, optional: true },
    { contextType: 'LINE_END', parallel: true, exit: true },
  ],
}
export const commentCtx: Context = {
  contextType: 'COMMENT', select: [{ contextType: 'SINGLE_LINE_COMMENT', exit: true }],
}
export const valueSubstitutionCtx: Context = {
  contextType: 'VALUE_SUBSTITUTION',
  sequence: [
    { contextType: 'VALUE_SUBSTITUTION_START', templates: [dollarLcurlyTemplate] },
    {
      contextType: 'VALUE_SUBSTITUTION_CONTENT',
      sequence: [
        { contextType: 'SPACE', optional: true },
        { contextType: 'VAR_NAME' },
        { contextType: 'SPACE', optional: true, exit: true },
      ],
    },
    { contextType: 'VALUE_SUBSTITUTION_END', templates: [rcurlyTemplate], exit: true },
  ],
}
// A named reference is an atomic parallel declaration. Its first token
// (the substitution opener) establishes eligibility; its remaining syntax is
// required, so a malformed ${...} cannot be swallowed by an optional parent.
export const substitutionAndRestCtx: Context = {
  contextType: 'SUBSTITUTION_AND_REST',
  sequence: [
    { contextType: 'VALUE_SUBSTITUTION' },
    { contextType: 'VALUE', exit: true },
  ],
}
export const valueCtx: Context = {
  contextType: 'VALUE',
  sequence: [
    { contextType: 'RAW_VALUE', endless: true, optional: true },
    {
      exit: true,
      select: [
        { contextType: 'SUBSTITUTION_AND_REST', exit: true, parallel: true },
        {
          exit: true, parallel: true,
          sequence: [
            { contextType: 'SPACE' },
            { contextType: 'COMMENT', exit: true },
          ],
        },
        {
          exit: true, parallel: true,
          sequence: [
            { contextType: 'SPACE', optional: true },
            { contextType: 'LINE_END', exit: true },
          ],
        },
      ],
    },
  ],
}
export const expressionCtx: Context = {
  contextType: 'EXPRESSION',
  sequence: [
    { contextType: 'VAR_NAME', templates: [varNameTemplate] },
    { contextType: 'SPACE', optional: true },
    { contextType: 'EQ', templates: [eqTemplate] },
    {
      exit: true,
      select: [
        { parallel: true, exit: true, sequence: [
          { contextType: 'SPACE' }, { contextType: 'COMMENT', exit: true },
        ] },
        { exit: true, sequence: [
          { contextType: 'SPACE', optional: true }, { contextType: 'VALUE', exit: true },
        ] },
      ],
    },
  ],
}
export const envsCtx: Context = {
  contextType: 'ENVS',
  select: [
    { eof: true, exit: true },
    { contextType: 'SPACE' },
    { contextType: 'COMMENT' },
    { contextType: 'EXPRESSION' },
    // Only physical line ends may repeat at root. EOF exits the root.
    { contextType: 'LINE_END', templates: [lineEndTemplate] },
  ],
}
export const contextCollection: ContextCollection = {
  SPACE: spaceCtx,
  VAR_NAME: varNameCtx,
  LINE_END: lineEndCtx,
  BLANK_LINE_END: blankLineEndCtx,
  COMMENT: commentCtx,
  SINGLE_LINE_COMMENT: singleLineCommentCtx,
  VALUE: valueCtx,
  SUBSTITUTION_AND_REST: substitutionAndRestCtx,
  VALUE_SUBSTITUTION: valueSubstitutionCtx,
  EXPRESSION: expressionCtx,
  ENVS: envsCtx,
}
export const tokenizeEnv = (input: string) => new Tokenizer(contextCollection).tokenize(input, envsCtx)
