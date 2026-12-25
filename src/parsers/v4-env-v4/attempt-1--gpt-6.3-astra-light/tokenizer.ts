export type Pattern = string


export interface Template {
  templateType?: string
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
  stopBefore?: RegExp
  parallel?: boolean
}

export interface ContextOperations {
  eof?: boolean
  sequence?: Context[]
  select?: Context[]
  templates?: Template[]
}


export type ContextCollection = Record<string, Context>



export interface Token {
  type: string;
  start: number;
  end: number;
  value: string
}

interface Road {
  pos: number;
  token?: Token;
  parent?: Road;
  rank?: number
}

type Walk = Generator<Road, Road | undefined, void>

export class InvalidConfig extends Error {}

export function tokenize(input: string, collection: ContextCollection, root: string | Context): Token[] {
  let farthest = 0
  
  function invalid(message: string): never { throw new InvalidConfig(message) }
  
  function resolve(c: Context): Context {
    if (c.sequence || c.select || c.templates || c.endless || c.eof) return c
    const name = c.contextType
    if (!name || !Object.hasOwn(collection, name)) return invalid("Unknown context: " + name)
    const def = collection[name]
    if (!(def.sequence || def.select || def.templates || def.eof || def.endless))
      return invalid("Missing operation: " + name)
    return { ...def, ...c }
  }
  
  function append(parent: Road, pos: number, type?: string): Road {
    if (!type) return invalid("Missing token type")
    const start = parent.pos
    return { parent, pos, token: { start, end: pos, type, value: input.slice(start, pos) } }
  }
  
  // Generators share immutable prefix nodes. Resume each live end once per round.
  function* race(options: Context[], start: Road, depth: number): Generator<Road, {
    road: Road;
    child: Context
  } | undefined, void> {
    const ends = options.map(child => ({
      child, walk: visit(child, start, depth), done: false, result: undefined as Road | undefined,
    }))
    while (ends.some(e => !e.done)) {
      for (const end of ends) {
        if (end.done) continue
        const step = end.walk.next()
        if (step.done) {
          end.done = true
          end.result = step.value
        }
        else yield step.value
      }
    }
    let best: typeof ends[number] | undefined
    for (const e of ends) {
      if (e.result && (!best || (e.result.rank ?? start.pos) < (best.result!.rank ?? start.pos))) best = e
    }
    if (best) return { child: best.child, road: best.result! }
  }
  
  function* visit(c: Context, start: Road, depth: number): Walk {
    if (depth > 512) return invalid("Excessive nesting or recursive context")
    farthest = Math.max(farthest, start.pos)
    const children = c.sequence ?? c.select
    if (!children) {
      if (c.eof) return start.pos === input.length ? { ...start, rank: start.pos } : undefined
      if (c.endless) return invalid("Endless needs a following context in a sequence")
      for (const t of c.templates ?? []) {
        let value: string | undefined
        if (t.regex !== undefined) {
          const re = t.regex
          const saved = re.lastIndex
          re.lastIndex = 0
          const match = re.exec(input.slice(start.pos))
          re.lastIndex = saved
          if (match?.index === 0) value = match[0]
        }
        else if (t.string !== undefined) {
          if (input.startsWith(t.string, start.pos)) value = t.string
        }
        else return invalid("Template needs regex or string")
        if (!value) continue
        const next = append(start, start.pos + value.length, t.templateType ?? c.contextType)
        next.rank = start.pos
        yield next
        return next
      }
      return
    }
    
    const seq = !!c.sequence
    const list = children.map(resolve)
    if (!list.some(x => x.exit)) return invalid("Operator needs an exit")
    if (!seq && list.some(x => x.endless)) return invalid("Endless in select")
    let current = start
    while (true) {
      const before = current.pos
      let hit = false
      for (let i = 0; i < list.length; i++) {
        let child = list[i]
        if (child.endless) {
          if (child.exit || !list[i + 1] || list[i + 1].endless) return invalid("Invalid endless successor")
          // Retry the suffix at each possible boundary, rolling back partial matches.
          const suffix = { sequence: list.slice(i + 1) }
          for (let p = current.pos + (child.optional ? 0 : 1); p <= input.length; p++) {
            const prefix = p === current.pos ? current : append(current, p, child.contextType)
            const result = yield* visit(suffix, prefix, depth + 1)
            if (result) return result
            if (child.stopBefore) {
              const stop = child.stopBefore
              const saved = stop.lastIndex
              stop.lastIndex = 0
              const blocked = stop.exec(input.slice(p))?.index === 0
              stop.lastIndex = saved
              if (blocked) break
            }
          }
          return
        }
        let next: Road | undefined
        if (child.parallel) {
          const first = i
          if (!seq) while (list[i + 1]?.parallel) i++
          const winner = yield* race(list.slice(first, i + 1), current, depth + 1)
          if (winner) {
            next = winner.road
            child = winner.child
          }
        }
        else next = yield* visit(child, current, depth + 1)
        if (!next && (!child.optional || child.parallel)) {
          if (seq) return
          continue
        }
        const boundary = current.pos
        if (next) current = next
        hit = true
        if (child.exit) return { ...current, rank: boundary }
        if (!seq) break
      }
      if (!hit) return
      if (current.pos === before) return invalid("Operator repeated without progress")
    }
  }
  
  if (!root) return invalid("Root required")
  const walk = visit(resolve(typeof root === "string" ? { contextType: root } : root), { pos: 0 }, 0)
  let step = walk.next()
  while (!step.done) step = walk.next()
  const end = step.value
  if (!end || end.pos !== input.length) throw new SyntaxError("Unexpected input at " + (end?.pos ?? farthest))
  const tokens: Token[] = []
  for (let r: Road | undefined = end; r; r = r.parent) if (r.token) tokens.push(r.token)
  return tokens.reverse()
}
