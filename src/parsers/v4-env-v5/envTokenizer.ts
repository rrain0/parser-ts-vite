import { notundef } from "src/shared/utils/ts/tsIs.ts"



/* ENV config for generic tokenizer */

/*
 Syntax:
 
 Space: whitespaces or tabs.
 Line end: line terminator (/r/n, /r, /n) or sting end (regex $ anchor).
 
 Single-line comment: #... , //... .
 
 Variable definition: ENV_VAR=VALUE
 Empitenss around var name is ignored.
 Empitenss around var value is ignored.
 Comment can begin after variable definition after space.
 
 Substitution: ENV_VAR=RAW_VALUE${ENV_VAR_2}RAW_VALUE${ENV_VAR_3}${ENV_VAR_4}
 Whitespaces inside substitution are allowed, lined terminators are not allowed.
 
 */


/*
  Valid syntax:
 "A=1"
 "A=1   # c"
 "A=${B}    "
 */



/*
  PATTERN.
  
  Patterns are to be inserted in complete regex to match specific input.
 
 
  TEMPLATE.
  
  Template have type that will be a token type.
  Template may have string or regex to match against.
  If regex exists, ignore string and try match regex.
  Otherwise, if string exists, try match string.
  Otherwise, if nothing exists, create Invalid config error.
  Exists means exists literally, match result doesn't matter.
  Regex must be made so it must check match from the beginning of string (use ^ anchor).
  
  
  CONTEXT.
  
  Context may have type or be anonymous.
  If token found by this context and there is not templateType to be used as tokenType,
  you should use contextType as tokenType.
  
  
  OPERATOR.
  
  Operator processes an array of contexts.
  Only contexts that are directly in the operator's array,
  have influence on this operator's execution via flags and match success.
  So, for example, { exit: true } and other flags do not propagate to other parent operators.
  Operator without context with { exit: true } cannot terminate successfully.
  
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
 
 "templates" operator
 Array or templates.
 Templates are executed in defined order until successful template found.
 If no successful template found, context is unsuccessful.
 Empty array of templates is always failed match.
 [{ string: "" }] is always successful match.
 Absence of templates and { endless: true } and { contentless: true } is Config error.
 Endless uses no template.
 Contentless with templates must have any match.
 Contentless without templates always match.
 
 
 CONTEXT RESULT FLAGS.
 
 "exit" flag
 Context that have { exit: true } terminates operator successfully when this context succeeds.
 
 "optional" flag
 Context that have { optional: true } always succeeds and may produce tokens or may not.
 
 
 TOKEN FLAGS.
 
 "endless" flag
 Context that have { endless: true } produces empty token immediately and
 next token is searched in endless mode.
 The end (value) of empty token is defined when the next token is found.
 The next token is searched sequentially at each next input index until match.
 When endless context is contentless, the next token is searched from current input index.
 When endless context is not contentless, the next token is searched from next input index.
 If there are two sequential endless contexts at runtime then it is Invalid config error.
 Therefore, select must not contain endless context.
 
 "contentless" flag
 Template can match empty string and produce token with zero-length value (empty token),
 but that means unsuccessful context by default.
 { contentless: true } allows empty tokens.
 
 "eof" flag
 Context matches end of input.
 This context produces no token, is not added to context stack.
 After processing this context, tokenizer stops immediately.
 
 
 VARIANTS FLAGS.
 
 "parallel" flag
 Normally, context may succeed or may not.
 If { parallel: true } then context is not succeeded on source road
 and creates parallel road where it may succeed or not.
 For source road it is always treated unsuccessful and not consumed.
 But when parallel flag is found, new parallel road are created from current source road.
 For parallel road the context is consumed.
 And parallel road can be considered successful or not later.
 Alternative road can be retained if
 operators & contexts that are defined in parallel context are consumed in order and
 then at least 1 token consumed (can be endless token)
 (it means the last context defined in parallel context begun successfully).
 Consumed context does not imply succeeded context, it just means it appears on the road.
 So parallel context defines template that must be matched before search freely.
 A parallel road becomes eligible for retention when its declared execution path reaches
 the successful beginning of its final context, having consumed at least one token.
 When there are parallel roads, they consume 1 token each,
 and only after that all roads consume next token.
 For roads that start from same input index,
 road is treated retained if its template's end token start index
 is earliest, at same index it is retained if is defined earlier.
 To decide whether some parallel road can be discarded
 you must succeed or fail previously defined parallel road.
 If none of parallel roads are successful, then source road retains.
 { parallel: true } only creates new road and condition for it to be retained,
 the rest is inherited from source road.
 
 
 TOKEN.
 
 Token has type, value (part of input that is match), start index (start of match).
 Token type is templateType otherwise contextType otherwise empty string.
 
 
 TOKEN IN CONTEXT.
 
 Token in context have token and
 full context stack (context names) at token's current moment of match.
 
 
 TOKENIZER.
 
 Tokenizer cannot start without root context provided (usually "ENVS")
 because syntax will be undefined because this is generic tokenizer.
 In generic case, root context cannot be closed, because it was not opened by tokenizer itself.
 At least, tokenizer returns array of lists of tokens in context,
 where each end road is rendered fully, so content of starting roads will duplicate in each array.
 Or tokenizer can serialize full graph into array with items
 that have token in context and array of next items.
 
 Tokenizer state shape: A graph (tree) of roads.
 Tokenizer have array of road ends.
 Road end is road segment which have pointer to prev road segment.
 Roads cannot merge, only be created, be continued or be dropped.
 */
/*
  FOR AI.
  
  Don't overcomplicate typescript types trying to introduce unions of records,
  they are hard to cast and maintain.
  
  Preserve my code style.
 */




// Immutable type
export type Pattern = string


// Immutable type
export interface Template {
  templateType: string
  string?: string
  regex?: RegExp // Must be matched from string start (use ^ anchor)
}


// Immutable type
export type Context =
  & ContextType
  & ContextResultFlags
  & ContextTokenFlags
  & ContextVariantFlags
  & ContextOperations

export interface ContextType {
  contextType?: string
}
export interface ContextResultFlags {
  exit?: boolean
  optional?: boolean
}
export interface ContextTokenFlags {
  endless?: boolean
  contentless?: boolean
  eof?: boolean
}
export interface ContextVariantFlags {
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
// Any line feed.
export const lineFeedPat: Pattern = `\r\n|\r|\n`

// Typical variable name.
export const varNamePat: Pattern = `[A-Za-z_][A-Za-z0-9_]*`



/*** TEMPLATES ***/

export const spaceTemplate: Template =
  { templateType: "SPACE", regex: RegExp(`^(${spacePat}+)`) }
export const lineFeedTemplate: Template =
  { templateType: "LINE_FEED", regex: RegExp(`^(${lineFeedPat})`) }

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
export const lineFeedCtx: Context = {
  contextType: "LINE_FEED",
  templates: [lineFeedTemplate],
}


export const lineEndCtx: Context = {
  contextType: "LINE_END",
  select: [
    { contextType: "LINE_FEED", exit: true },
    { eof: true },
  ],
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
      parallel: true,
      exit: true,
      sequence: [
        { contextType: "LINE_END" },
      ],
    },
  ],
}


export const varNameCtx: Context = {
  contextType: "VAR_NAME",
  templates: [varNameTemplate],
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
 After endless "RAW_VALUE" we create and check in parallel mode
 "VALUE_SUBSTITUTION", "SPACE" -> "COMMENT", "SPACE" -> "LINE_END" roads.
 It goes "VALUE_PART" -> "RAW_VALUE" -> "VALUE_SUBSTITUTION"
 and sequence fails and optional to create parallel exits via comment and line end,
 otherwise sequence succeeds in created parallel "VALUE_SUBSTITUTION".
 So if "VALUE_SUBSTITUTION" is here, it was found earlier
 and another parallels are dropped because they were created at the same input index.
 And if it succeeds, then source road fails completely,
 but new alt road to comment or line end retains.
 */
export const valueCtx: Context = {
  contextType: "VALUE",
  sequence: [
    {
      contextType: "VALUE_PART",
      optional: true,
      sequence: [
        {
          contextType: "RAW_VALUE",
          endless: true,
          optional: true,
        },
        {
          contextType: "VALUE_SUBSTITUTION",
          parallel: true,
        },
      ],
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
  "LINE_FEED": lineFeedCtx,
  
  "LINE_END": lineEndCtx,
  "BLANK_LINE_END": blankLineEndCtx,
  
  "COMMENT": commentCtx,
  "SINGLE_LINE_COMMENT": singleLineCommentCtx,
  
  "VAR_NAME": varNameCtx,
  "VALUE_SUBSTITUTION": valueSubstitutionCtx,
  "VALUE": valueCtx,
  
  "EXPRESSION": expressionCtx,
  
  "ENVS": envsCtx,
}



export interface ContextState {
  context: Context
  opI: number
  success: boolean
}
export interface Token {
  tokenType: string
  value: string
  i: number
}

export interface RoadSegment {
  prevRoadSegment: RoadSegment | undefined
  contextStateStack: ContextState[]
  started: boolean
  endless: boolean
  finished: boolean
  token: Token | undefined
}
export type RoadEnds = RoadSegment[]


export interface TokenInContext {
  contextStack: string[] // Context types stack
  token: Token
}




export function tokenize(
  input: string,
  contextCollection: ContextCollection
): TokenInContext[][] {
  
  // Roads contain road ends.
  // Road segment is one token and context-transition stack
  const roadEnds: RoadEnds = [
    {
      prevRoadSegment: undefined,
      contextStateStack: [
        {
          context: assembleContext({ contextType: "ENVS" }, contextCollection),
          opI: -1,
          success: false,
        },
      ],
      started: false,
      endless: false,
      finished: false,
      token: undefined,
    },
  ]
  
  let ii = 0 // input index
  
  while (roadEnds.some(it => !it.finished)) {
    for (let ri = 0; ri < roadEnds.length; ri++) {
      const currSegment = roadEnds[ri]
      const prevSegment = currSegment.prevRoadSegment
      
      // Current context state
      const currState = currSegment.contextStateStack.at(-1)
      if (!currState) {
        throw new Error(
          `Current context state cannot be empty`
        )
      }
      
      currState.context = assembleContext(currState.context, contextCollection)
      
      // Prev context state or mock object
      const prevState = (() => {
        if (currSegment.contextStateStack.length >= 2) {
          return currSegment.contextStateStack.at(-2)!
        }
        return { } as ContextState
      })()
      
      const pushState = (nextContext: Context) => {
        const nextContextState: ContextState = {
          context: nextContext,
          opI: -1,
          success: false,
        }
        currSegment.contextStateStack.push(nextContextState)
      }
      
      const popState = () => {
        currSegment.contextStateStack.pop()
      }
      
      const pushSegment = (segment: RoadSegment) => {
        roadEnds[ri] = segment
        segment.prevRoadSegment = currSegment
      }
      
      const popSegment = () => {
        if (!prevSegment) {
          throw new Error(
            `Prev segment must exist when deleting current segment`
          )
        }
        roadEnds[ri] = prevSegment
      }
      
      
      
      const {
        sequence,
        select,
        eof,
        contentless,
        endless,
        templates,
      } = currState.context
      
      if (sequence) {
        // prevCtx is context containing current operator context
        // opCtx is context within current operator context
        const opCtx = () => sequence[currState.opI]
        
        // Check result of previously processed context item
        if (currState.opI >= 0) {
          // If exit with success or optional then sequence succeeded
          if ((currState.success || opCtx().optional) && opCtx().exit) {
            prevState.success = true
            popState()
            continue
          }
          // If not succeeded and not optional then sequence failed
          if (!currState.success && !opCtx().optional) {
            prevState.success = false
            popState()
            continue
          }
          // If no successful exit and no fail and no more items,
          // then reset sequence for repeat
          if (currState.opI + 1 >= sequence.length) {
            prevState.success = false
            currState.opI = -1
            continue
          }
        }
        
        // Move to the next context item
        currState.opI++
        currState.success = false
        pushState(opCtx())
        continue
      }
      
      if (select) {
        // prevCtx is context containing current operator context
        // opCtx is context within current operator context
        const opCtx = () => select[currState.opI]
        
        
        // Check result of previously processed context item
        if (currState.opI >= 0) {
          // If success exit or optional then select succeeded
          if ((currState.success || opCtx().optional) && opCtx().exit) {
            prevState.success = true
            popState()
            continue
          }
          // If success without exit then reset select to repeat
          if (currState.success || opCtx().optional) {
            prevState.success = false
            currState.opI = -1
            continue
          }
          // If all fails then select is failed
          if (currState.opI + 1 >= select.length) {
            prevState.success = false
            popState()
            continue
          }
        }
        
        // Move to the next context item
        currState.opI++
        currState.success = false
        pushState(opCtx())
        continue
      }
      
      if (endless) {
        const token: Token = {
          tokenType: currState.context.contextType ?? "",
          value: "",
          i: ii,
        }
        currSegment.token = token
        prevState.success = true
        
        // Next road segment without current template context
        // because it was processed here
        const nextSegment: RoadSegment = {
          prevRoadSegment: undefined,
          contextStateStack: currSegment.contextStateStack
            .slice(0, -1)
            .map(it => ({ ...it })),
          started: false,
          endless: true,
          finished: false,
          token: undefined,
        }
        pushSegment(nextSegment)
        continue
      }
      
      if (eof || contentless || templates) {
        const token: Token | undefined = (() => {
          if (eof) {
            if (ii === input.length) {
              const token: Token = {
                tokenType: currState.context.contextType ?? "",
                value: "",
                i: ii,
              }
              return token
            }
            return undefined
          }
          
          if (templates) {
            const token = matchToken(input, ii, templates)
            if (token && (token.value || contentless)) {
              return token
            }
            return undefined
          }
          
          if (contentless) {
            const token: Token = {
              tokenType: currState.context.contextType ?? "",
              value: "",
              i: ii,
            }
            return token
          }
          
          return undefined
        })()
        
        if (token) {
          currSegment.token = token
          ii = token.i + token.value.length
          prevState.success = true
          
          if (currSegment.endless) {
            if (prevSegment?.token) {
              prevSegment.token.value = input.substring(prevSegment.token.i, token.i)
            }
          }
          
          if (eof) {
            if (prevSegment) prevSegment.finished = true
            popSegment()
            continue
          }
          
          // Next road segment without current template context
          // because it was processed here
          const nextSegment: RoadSegment = {
            prevRoadSegment: undefined,
            contextStateStack: currSegment.contextStateStack
              .slice(0, -1)
              .map(it => ({ ...it })),
            started: false,
            endless: false,
            finished: false,
            token: undefined,
          }
          pushSegment(nextSegment)
          continue
        }
        
        prevState.success = false
        popState()
        continue
      }
      
    }
  }
  
  
  const tokensInContext: TokenInContext[][] = roadEnds.map(segment => {
    const tks: TokenInContext[] = []
    let s: RoadSegment | undefined = segment
    while (s) {
      if (s.token) {
        tks.unshift({
          contextStack: s.contextStateStack
            .map(it => it.context.contextType)
            .filter(it => notundef(it)),
          token: s.token,
        })
      }
      s = s.prevRoadSegment
    }
    return tks
  })
  
  return tokensInContext
}




export function assembleContext(
  context: Context,
  contextCollection: ContextCollection
): Context {
  const { contextType, select, sequence, eof, endless, contentless, templates } = context
  
  const hasDefinition = !!contextType
  const hasOperation = !!(select || sequence)
  const hasEof = !!eof
  const hasEndless = !!endless
  const hasContentless = !!contentless
  const hasTemplates = !!templates?.length
  
  const hasAction = hasOperation || hasEof || hasEndless || hasTemplates || hasContentless
  
  if (!hasDefinition && !hasAction) {
    throw new Error(
      `Context ${contextType} usage must have definition or action`
    )
  }
  
  if (hasDefinition) {
    const factoryContext = contextCollection[contextType]
    
    if (!factoryContext && !hasAction) {
      throw new Error(
        `Context ${contextType} usage has no actions and is not found in context collection`
      )
    }
    
    if (factoryContext) {
      // Merge factory definition with usage definition (flags, ...)
      return { ...factoryContext, ...context }
    }
  }
  
  return context
}




function matchToken(
  input: string,
  i: number,
  templates: Template[]
): Token | undefined {
  for (const template of templates) {
    
    // Try match by regex
    if (template.regex) {
      const fromValue = input.substring(i)
      const match = fromValue.match(template.regex)
      if (match) {
        const [value] = match
        return { tokenType: template.templateType, i, value }
      }
      return undefined
    }
    
    // Try match by exact string
    if (notundef(template.string)) {
      const value = input.substring(i, i + template.string.length)
      if (template.string === value) {
        return { tokenType: template.templateType, i, value }
      }
      return undefined
    }
    
  }
}


