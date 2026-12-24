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
 
 TOKEN
 Tokens with zero lenght are discarded.
 Context that produces zero-lenght token is treated unsuccessful.
 Token has input part, start index, type.
 
 TOKENIZER
 Tokenizer cannot start without root context (usually "ENVS") provided
 because syntax will be undefined because this is generic tokenizer.
 Tokenizer returns array of roads of tokens
 and array of context stacks at the end token of each road.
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
const valueCtx: Context = {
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
  "LINE_END": lineEndCtx,
  "BLANK_LINE_END": blankLineEndCtx,
  
  "COMMENT": commentCtx,
  "SINGLE_LINE_COMMENT": singleLineCommentCtx,
  
  "VALUE": valueCtx,
  "VALUE_SUBSTITUTION": valueSubstitutionCtx,
  
  "EXPRESSION": expressionCtx,
  
  "ENVS": envsCtx,
}



export interface ContextState {
  context: Context
  opI: number
  opISuccess: boolean
}
export interface Token {
  tokenType: string
  value: string
  i: number
}

export interface RoadSegment {
  prevRoadSegment: RoadSegment | undefined
  contextTransitionStack: ContextState[]
  roadStart: boolean
  token: Token | undefined
}
export type Roads = RoadSegment[]




export function tokenize(
  input: string,
  contextCollection: ContextCollection
) {
  
  // Roads contain road ends.
  // Road segment is one token and context-transition stack
  const roads: Roads = [
    {
      prevRoadSegment: undefined,
      contextTransitionStack: [
        {
          context: ensureContext({ contextType: "ENVS" }, contextCollection),
          opI: -1,
          opISuccess: false,
        },
      ],
      roadStart: false,
      token: undefined,
    },
  ]
  
  let ii = 0 // input index
  
  while (ii < input.length) {
    for (let ri = 0; ri < roads.length; ri++) {
      const road = roads[ri]
      
      const popCurr = () => {
        if (road.contextTransitionStack.length >= 2) {
          road.contextTransitionStack.pop()
          return
        }
        
        const { prevRoadSegment } = road
        if (!prevRoadSegment) {
          throw new Error(
            `Prev road segment is undefined`
          )
        }
        
        roads[ri] = prevRoadSegment
      }
      
      const curr = road.contextTransitionStack.at(-1)
      if (!curr) {
        throw new Error(
          `contextTransitionStack cannot be empty`
        )
      }
      
      const prev = (() => {
        if (road.contextTransitionStack.length <= 1) {
          return road.prevRoadSegment?.contextTransitionStack.at(-1) ?? { } as ContextState
        }
        return road.contextTransitionStack.at(-2)!
      })()
      
      const pushNext = (nextContext: Context) => {
        // Move to the next context item
        curr.opI++
        curr.opISuccess = false
        
        const nextContextState: ContextState = {
          context: nextContext,
          opI: -1,
          opISuccess: false,
        }
        road.contextTransitionStack.push(nextContextState)
      }
      
      const { sequence, select, templates } = curr.context
      
      if (sequence) {
        const opCtx = () => sequence[curr.opI]
        
        // Check result of previously processed operation context item
        if (curr.opI >= 0) {
          // If exit with success or optional then sequence succeeded
          if ((curr.opISuccess || opCtx().optional) && opCtx().exit) {
            prev.opISuccess = true
            popCurr()
            continue
          }
          // If not succeeded and not optional then sequence failed
          if (!curr.opISuccess && !opCtx().optional) {
            prev.opISuccess = false
            popCurr()
            continue
          }
          // If no exit and no fail and no more items, then rest sequence to repeat
          if (curr.opI + 1 >= sequence.length) {
            prev.opISuccess = false
            curr.opI = -1
            continue
          }
        }
        
        // Move to the next context item
        pushNext(opCtx())
        continue
      }
      
      if (select) {
        const opCtx = () => select[curr.opI]
        
        // Check result of previously processed operation context item
        if (curr.opI >= 0) {
          // If exit with success or optional then select succeeded
          if ((curr.opISuccess || opCtx().optional) && opCtx().exit) {
            prev.opISuccess = true
            popCurr()
            continue
          }
          // If success without exit then reset select to repeat
          if (curr.opISuccess || opCtx().optional) {
            prev.opISuccess = false
            curr.opI = -1
            continue
          }
        }
        
        // Move to the next context item
        pushNext(opCtx())
        continue
      }
      
      if (templates) {
        const token = matchToken(input, ii, templates)
        if (token) {
          road.token = token
          ii = token.i + token.value.length
          //TODO create new road segment and copy context stack
          continue
        }
        else {
          prev.opISuccess = false
          popCurr()
          continue
        }
        continue
      }
      
    }
  }
}



export function ensureContext(
  context: Context,
  contextCollection: ContextCollection
): Context {
  const { contextType, select, sequence, templates } = context
  
  const hasDefinition = !!contextType
  const hasOperation = !!(select || sequence)
  const hasTemplates = !!templates?.length
  
  if (!hasDefinition && !hasOperation && !hasTemplates) {
    throw new Error(
      `Context must have definition or operation or templates`
    )
  }
  
  const hasOnlyDefinition = hasDefinition && !hasOperation && !hasTemplates
  
  if (hasOnlyDefinition) {
    const fullContext = contextCollection[contextType]
    if (!fullContext) {
      throw new Error(
        `Context is not found in context collection`
      )
    }
    
    return fullContext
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


