/** Generic, static, configuration-driven tokenizer. No ENV-specific logic. */
export type Pattern = string

export interface Template {
  /** When omitted, the enclosing contextType is used. */
  templateType?: string
  string?: string
  regex?: RegExp
}

export type Context = ContextType & ContextFlags & ContextOperations
export interface ContextType { contextType?: string }
export interface ContextFlags {
  exit?: boolean
  optional?: boolean
  endless?: boolean
  parallel?: boolean
  /** Explicit non-emitting end-of-input control context. */
  eof?: boolean
}
export interface ContextOperations {
  sequence?: Context[]
  select?: Context[]
  templates?: Template[]
}
export type ContextCollection = Record<string, Context>

export interface Token {
  type: string
  value: string
  startIndex: number
}

export interface TokenizerOptions {
  /** Limits all execution work, including scans and unsuccessful branches. */
  maxOperations?: number
}

export class InvalidConfigError extends Error {
  constructor(message: string) { super(message); this.name = 'InvalidConfigError' }
}
export class TokenizationError extends Error {
  readonly index: number
  readonly expected: string[]
  constructor(index: number, expected: string[]) {
    super(`Invalid input at index ${index}${expected.length ? `; expected ${expected.join(', ')}` : ''}`)
    this.name = 'TokenizationError'
    this.index = index
    this.expected = expected
  }
}

export interface RoadInfo {
  id: number
  parentId?: number
  forkIndex: number
  state: 'active' | 'discarded' | 'retained' | 'failed'
}

// Token history is a persistent linked list: forks share their prefix, never merge.
interface History { token: Token; previous?: History }
interface Pending { type: string; startIndex: number }
interface Checkpoint {
  pos: number
  history?: History
  pending?: Pending
  scan?: Scan
  gates: Map<number, number>
  revision: number
}
interface Frame {
  ctx: Context
  firstGates: number[]
  pathGates: number[]
  forkGate?: number
  entered: boolean
  waiting: boolean
  childIndex: number
  child?: Context
  checkpoint?: Checkpoint
  iterationPos: number
  iterationHistory?: History
  iterationPending?: Pending
}
interface Scan {
  ownerId: number
  index: number
  stack: Frame[]
  signal?: boolean
  terminal?: boolean
  history?: History
  pending: Pending
  gates: Map<number, number>
}
interface Road {
  id: number
  revision: number
  pos: number
  stack: Frame[]
  signal?: boolean
  terminal?: boolean
  history?: History
  pending?: Pending
  scan?: Scan
  gates: Map<number, number>
}
interface Candidate { gate: number; order: number; lane: Lane }
interface Decision { candidates: Candidate[]; sourceStopped: boolean }
interface Lane {
  road: Road
  decision?: Decision
  targetGate?: number
}

type Step = 'event' | 'scan' | 'done'

const ownOperation = (ctx: Context): boolean =>
  ctx.sequence !== undefined || ctx.select !== undefined || ctx.templates !== undefined ||
  ctx.endless === true || ctx.eof === true

function cloneStack(stack: Frame[]): Frame[] {
  return stack.map(frame => ({ ...frame }))
}

/** A new instance holds the graph of one tokenization run. */
export class Tokenizer {
  private rootLane?: Lane
  private input = ''
  private remaining = 0
  private nextRoad = 0
  private nextGate = 0
  private graph: RoadInfo[] = []
  private furthest = 0
  private expected = new Set<string>()
  private regexes = new WeakMap<Template, RegExp>()

  private readonly contexts: ContextCollection
  private readonly options: TokenizerOptions

  constructor(contexts: ContextCollection, options: TokenizerOptions = {}) {
    this.contexts = contexts
    this.options = options
  }

  /** Includes discarded roads for debugging. A fork has exactly one parent. */
  get roads(): readonly RoadInfo[] { return this.graph.map(road => ({ ...road })) }

  /** Current road ends, or the retained end after successful completion. */
  get roadEnds(): readonly number[] {
    const visit = (lane: Lane): number[] => {
      const own = this.graph[lane.road.id]?.state
      return [
        ...(own === 'active' || own === 'retained' ? [lane.road.id] : []),
        ...(lane.decision?.candidates.flatMap(candidate => visit(candidate.lane)) ?? []),
      ]
    }
    return this.rootLane ? visit(this.rootLane) : []
  }

  tokenize(input: string, root: Context): Token[] {
    if (!root) throw new InvalidConfigError('A root context is required')
    this.input = input
    this.remaining = this.options.maxOperations ?? 5_000_000
    if (!Number.isSafeInteger(this.remaining) || this.remaining < 1)
      throw new InvalidConfigError('maxOperations must be a positive safe integer')
    this.nextRoad = this.nextGate = 0
    this.graph = []
    this.rootLane = undefined
    this.furthest = 0
    this.expected.clear()
    this.regexes = new WeakMap()
    this.validate(root)

    const road: Road = { id: this.registerRoad(0), revision: 0, pos: 0, stack: [], gates: new Map() }
    this.push(road, root, [])
    const lane: Lane = { road }
    this.rootLane = lane

    while (!this.done(lane)) {
      this.spend()
      this.tick(lane)
    }
    const end = lane.road
    if (!end.terminal || end.pos !== input.length || end.pending) {
      this.graph[end.id].state = 'failed'
      this.note(end.pos, end.pending ? 'end of endless token' : 'complete root context')
      throw new TokenizationError(this.furthest, [...this.expected])
    }
    this.graph[end.id].state = 'retained'
    const tokens: Token[] = []
    for (let h = end.history; h; h = h.previous) tokens.push(h.token)
    return tokens.reverse()
  }

  private spend(): void {
    if (--this.remaining < 0) throw new InvalidConfigError('Execution limit exceeded (possible non-progressing or excessive grammar)')
  }
  private note(pos: number, label: string): void {
    if (pos > this.furthest) { this.furthest = pos; this.expected.clear() }
    if (pos === this.furthest) this.expected.add(label)
  }
  private registerRoad(forkIndex: number, parentId?: number): number {
    const id = this.nextRoad++
    this.graph.push({ id, parentId, forkIndex, state: 'active' })
    return id
  }

  private resolve(spec: Context): Context {
    if (ownOperation(spec)) return spec
    const label = spec.contextType
    const ref = label !== undefined && Object.hasOwn(this.contexts, label) ? this.contexts[label] : undefined
    if (!ref) throw new InvalidConfigError(`Unresolved context reference: ${label ?? '<anonymous>'}`)
    if (!ownOperation(ref)) throw new InvalidConfigError(`Named context ${label} has no operation`)
    return { ...ref, ...spec }
  }

  private validate(root: Context): void {
    const visited = new Set<Context>()
    const active = new Set<Context>()
    const visit = (spec: Context): void => {
      if (visited.has(spec) || active.has(spec)) return
      active.add(spec)
      const ctx = this.resolve(spec)
      if (ctx.endless && ctx.eof) throw new InvalidConfigError('A context cannot be both endless and EOF')
      if (ctx.endless) {
        if (!ctx.contextType) throw new InvalidConfigError('An endless context requires contextType')
      } else if (!ctx.eof) {
        const children = ctx.sequence ?? ctx.select
        if (children !== undefined) {
          if (children.length === 0) throw new InvalidConfigError('Empty operator')
          for (const child of children) {
            if (ctx.sequence === undefined && this.resolve(child).endless)
              throw new InvalidConfigError('A select cannot directly contain an endless context')
            visit(child)
          }
        } else if (ctx.templates !== undefined) {
          if (ctx.templates.length === 0) throw new InvalidConfigError('Empty templates array')
          for (const template of ctx.templates) {
            if (template.regex === undefined && template.string === undefined)
              throw new InvalidConfigError('A template needs regex or string')
            if (template.regex !== undefined && !(template.regex instanceof RegExp))
              throw new InvalidConfigError('template.regex must be RegExp')
            if (!template.templateType && !ctx.contextType)
              throw new InvalidConfigError('A template needs templateType or contextType')
          }
        } else throw new InvalidConfigError('Context has no operation')
      }
      active.delete(spec)
      visited.add(spec)
    }
    visit(root)
  }

  private push(road: Road, spec: Context, gates: number[]): void {
    if (road.stack.length >= 2048) throw new InvalidConfigError('Context nesting limit exceeded (possible recursive grammar)')
    const ctx = this.resolve(spec)
    // A reference is atomic in a parallel declaration. An explicitly declared
    // operator delegates its eligibility marker to its final execution child.
    const explicitOperator = !ctx.endless && !ctx.eof && (spec.sequence !== undefined || spec.select !== undefined)
    road.stack.push({
      ctx,
      firstGates: explicitOperator ? [] : gates,
      pathGates: explicitOperator ? gates : [],
      entered: false, waiting: false, childIndex: 0,
      iterationPos: road.pos, iterationHistory: road.history, iterationPending: road.pending,
    })
  }

  private complete(road: Road, matched: boolean): void {
    const frame = road.stack.pop()!
    if (frame.forkGate !== undefined && !road.gates.has(frame.forkGate)) {
      // A fork cannot become eligible by escaping its declared context into
      // unrelated siblings. Its declaration ended without reaching the gate.
      road.terminal = false
      return
    }
    const success = matched || frame.ctx.optional === true
    if (road.stack.length === 0) road.terminal = success
    else road.signal = success
  }

  private fireGates(road: Road, index: number): void {
    for (const frame of road.stack) {
      for (const gate of frame.firstGates) {
        if (!road.gates.has(gate)) road.gates.set(gate, index)
      }
    }
  }

  private emit(road: Road, type: string, startIndex: number, endIndex: number): void {
    if (endIndex > startIndex) {
      road.history = {
        token: { type, value: this.input.slice(startIndex, endIndex), startIndex },
        previous: road.history,
      }
    }
  }

  private closeEndless(road: Road): void {
    if (road.pending) {
      this.emit(road, road.pending.type, road.pending.startIndex, road.pos)
      road.pending = undefined
      road.scan = undefined
    }
  }

  private match(template: Template, pos: number): number | undefined {
    if (template.regex !== undefined) {
      let regex = this.regexes.get(template)
      if (!regex) {
        // Never mutate the caller's lastIndex, and never permit a later match.
        regex = new RegExp(template.regex.source, template.regex.flags)
        this.regexes.set(template, regex)
      }
      regex.lastIndex = 0
      const result = regex.exec(this.input.slice(pos))
      if (result?.index === 0 && result[0].length > 0) return result[0].length
      return undefined
    }
    const literal = template.string!
    return literal.length > 0 && this.input.startsWith(literal, pos) ? literal.length : undefined
  }

  private openEndless(road: Road, ctx: Context): Step {
    if (road.pending) throw new InvalidConfigError('Two consecutive endless tokens on a road')
    const index = road.pos
    road.pending = { type: ctx.contextType!, startIndex: index }
    this.fireGates(road, index)
    this.complete(road, true)
    // A required endless token must have at least one UTF-16 code unit.
    road.pos = index + (ctx.optional ? 0 : 1)
    road.scan = {
      ownerId: road.id, index: road.pos, stack: cloneStack(road.stack), signal: road.signal,
      terminal: road.terminal, history: road.history, pending: road.pending,
      gates: new Map(road.gates),
    }
    return 'event'
  }

  private retryScan(road: Road): boolean {
    const scan = road.scan
    if (!scan || scan.index >= this.input.length) return false
    road.pos = ++scan.index
    road.stack = cloneStack(scan.stack)
    road.signal = scan.signal
    road.terminal = scan.terminal
    road.history = scan.history
    road.pending = scan.pending
    road.gates = new Map(scan.gates)
    return true
  }

  private fork(lane: Lane, child: Context, pathGates: number[]): void {
    const source = lane.road
    const gate = this.nextGate++
    const branch: Road = {
      ...source,
      id: this.registerRoad(source.pos, source.id),
      stack: cloneStack(source.stack),
      // A parallel declaration must match from its own fork index. It cannot
      // inherit the source's free scanning checkpoint, only its open token.
      scan: undefined,
      gates: new Map(source.gates),
    }
    this.push(branch, child, [...pathGates, gate])
    branch.stack.at(-1)!.forkGate = gate
    lane.decision ??= { candidates: [], sourceStopped: false }
    lane.decision.candidates.push({ gate, order: gate, lane: { road: branch, targetGate: gate } })
  }

  /** Advance one road up to one token event (or one scan-index transition). */
  private advance(lane: Lane): Step {
    const road = lane.road
    for (;;) {
      this.spend()
      if (road.terminal !== undefined) {
        if (road.pending && this.retryScan(road)) return 'scan'
        return 'done'
      }
      const frame = road.stack.at(-1)!
      const ctx = frame.ctx
      if (!frame.entered) {
        frame.entered = true
        if (ctx.endless) {
          if (road.pending) throw new InvalidConfigError('Two consecutive endless tokens on a road')
          if (!ctx.optional && road.pos === this.input.length) {
            this.note(road.pos, ctx.contextType!)
            this.complete(road, false)
            continue
          }
          return this.openEndless(road, ctx)
        }
        if (ctx.eof) {
          if (road.pos === this.input.length) {
            this.closeEndless(road)
            this.fireGates(road, road.pos)
            this.complete(road, true)
            return 'event'
          }
          this.note(road.pos, 'EOF')
          this.complete(road, false)
          continue
        }
        if (ctx.sequence === undefined && ctx.select === undefined) {
          let matched = false
          for (const template of ctx.templates!) {
            const length = this.match(template, road.pos)
            if (length === undefined) continue
            const index = road.pos
            this.closeEndless(road)
            this.fireGates(road, index)
            this.emit(road, template.templateType || ctx.contextType!, index, index + length)
            road.pos += length
            this.complete(road, true)
            matched = true
            break
          }
          if (matched) return 'event'
          this.note(road.pos, ctx.contextType ?? ctx.templates!.map(t => t.templateType ?? '<template>').join('|'))
          this.complete(road, false)
          continue
        }
      }
      const sequence = ctx.sequence !== undefined
      const children = ctx.sequence ?? ctx.select!
      if (frame.waiting) {
        const success = road.signal!
        road.signal = undefined
        frame.waiting = false
        if (success && this.resolve(frame.child!).exit) {
          this.complete(road, true)
          continue
        }
        if (sequence && !success) {
          this.complete(road, false)
          continue
        }
        if (!sequence && !success) {
          const checkpoint = frame.checkpoint!
          if (road.pending && road.pending !== checkpoint.pending) {
            // Do not jump outside the continuation of an already-open endless
            // token. Try the next input index instead. Parallel candidates from
            // this scan are kept by the scheduler even if the source fails.
            if (this.retryScan(road)) return 'scan'
            road.terminal = false
            return 'done'
          }
          if (road.revision !== checkpoint.revision) {
            // A retained parallel path is a commitment. Ordinary select
            // rollback must never revive the discarded source road.
            this.complete(road, false)
            continue
          }
          // Failed ordinary select alternatives are transactional. In contrast,
          // an optional context is successful and keeps its matched prefix.
          road.pos = checkpoint.pos
          road.history = checkpoint.history
          road.pending = checkpoint.pending
          road.scan = checkpoint.scan?.ownerId === road.id ? checkpoint.scan : undefined
          road.gates = new Map(checkpoint.gates)
        }
        if (!sequence && success) frame.childIndex = children.length // repeat
        else ++frame.childIndex

        if (frame.childIndex >= children.length) {
          if (!sequence && !success) { this.complete(road, false); continue }
          // Neither select nor sequence succeeds just because it ran a cycle.
          if (road.pos === frame.iterationPos && road.history === frame.iterationHistory && road.pending === frame.iterationPending)
            throw new InvalidConfigError(`Non-progressing operator: ${ctx.contextType ?? '<anonymous>'}`)
          frame.childIndex = 0
          frame.iterationPos = road.pos
          frame.iterationHistory = road.history
          frame.iterationPending = road.pending
        }
      }
      const child = children[frame.childIndex]
      const resolved = this.resolve(child)
      frame.waiting = true
      frame.child = child
      if (!sequence) frame.checkpoint = {
        pos: road.pos, history: road.history, pending: road.pending,
        scan: road.scan, gates: new Map(road.gates), revision: road.revision,
      }
      const gatePath = (!sequence || frame.childIndex === children.length - 1 || resolved.exit) ? frame.pathGates : []
      if (resolved.parallel) {
        this.fork(lane, child, gatePath)
        // Optional must not turn a parallel context into a source-road success.
        road.signal = false
      } else this.push(road, child, gatePath)
    }
  }

  private done(lane: Lane): boolean {
    if (lane.decision) return false
    if (lane.targetGate !== undefined && lane.road.gates.has(lane.targetGate)) return true
    return lane.road.terminal !== undefined &&
      (!lane.road.pending || !lane.road.scan || lane.road.scan.index >= this.input.length)
  }

  private gateIndex(candidate: Candidate): number | undefined {
    return candidate.lane.decision ? undefined : candidate.lane.road.gates.get(candidate.gate)
  }

  /** Lower bound on the next eligibility marker, including nested branches. */
  private frontier(lane: Lane, gate?: number): number {
    const r = lane.road
    let index = Math.min(r.pos, r.scan?.index ?? Infinity, gate === undefined ? Infinity : r.gates.get(gate) ?? Infinity)
    for (const frame of r.stack) {
      const cp = frame.checkpoint
      if (frame.waiting && cp && cp.revision === r.revision && (!r.pending || r.pending === cp.pending)) {
        index = Math.min(index, cp.pos)
      }
    }
    for (const c of lane.decision?.candidates ?? []) index = Math.min(index, this.frontier(c.lane, gate))
    return index
  }

  private discard(lane: Lane): void {
    this.graph[lane.road.id].state = 'discarded'
    for (const c of lane.decision?.candidates ?? []) this.discard(c.lane)
  }

  /** One scheduler round: each previously active road advances at most once. */
  private tick(lane: Lane): void {
    const priorDecision = lane.decision
    const existing = priorDecision?.candidates.slice() ?? []
    if (!priorDecision?.sourceStopped) {
      const step = this.advance(lane)
      if (lane.decision && step !== 'scan') lane.decision.sourceStopped = true
    }
    for (const candidate of existing) {
      if (!this.done(candidate.lane)) this.tick(candidate.lane)
    }
    if (lane.decision) this.arbitrate(lane)
  }

  private arbitrate(lane: Lane): void {
    const decision = lane.decision!
    // Only candidates which actually reached the declared eligibility marker count.
    for (const c of decision.candidates) {
      if (this.done(c.lane) && this.gateIndex(c) === undefined) this.discard(c.lane)
    }
    decision.candidates = decision.candidates.filter(c => this.graph[c.lane.road.id].state !== 'discarded')
    const eligible = decision.candidates.filter(c => this.gateIndex(c) !== undefined)
    eligible.sort((a, b) => this.gateIndex(a)! - this.gateIndex(b)! || a.order - b.order)
    const best = eligible[0]
    if (!best) {
      if (decision.sourceStopped && decision.candidates.length === 0) lane.decision = undefined
      return
    }
    const index = this.gateIndex(best)!
    // The source may still discover a competing boundary within this endless scan.
    if (!decision.sourceStopped && this.frontier({ road: lane.road }) <= index) return
    for (const c of decision.candidates) {
      if (c === best || this.gateIndex(c) !== undefined) continue
      const lower = this.frontier(c.lane, c.gate)
      if (lower < index || (lower === index && c.order < best.order)) return
    }
    // Switch the lane's end to the winning road, not a combination of roads.
    this.graph[lane.road.id].state = 'discarded'
    for (const c of decision.candidates) if (c !== best) this.discard(c.lane)
    lane.road = best.lane.road
    ++lane.road.revision
    lane.decision = best.lane.decision
  }
}

export function tokenize(input: string, root: Context, contexts: ContextCollection = {}, options?: TokenizerOptions): Token[] {
  return new Tokenizer(contexts, options).tokenize(input, root)
}
