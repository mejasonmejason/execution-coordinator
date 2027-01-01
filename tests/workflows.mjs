// Offline dry runs of workflows/*.js. Each script runs against a stub agent() that returns fixture data chosen by
// the node's label, so the plain-code parts of each graph (routing, stack order, dedup, early exit) are tested
// without a model. Prints PASS/FAIL lines and a TOTAL line, like tests/check-skill-goldens.sh.
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
let pass = 0, fail = 0
const t = (ok, name, extra = '') => { if (ok) { pass++; console.log(`PASS ${name}`) } else { fail++; console.log(`FAIL ${name} ${extra}`) } }

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor

function load(file) {
  const src = readFileSync(join(ROOT, 'workflows', file), 'utf8')
  const m = src.match(/^export const meta = (\{[\s\S]*?\n\})\n/m)
  return { src, metaSrc: m && m[1], body: m ? src.slice(m.index + m[0].length) : src }
}

async function run(file, args, stub, { strictParallel = false } = {}) {
  const { body } = load(file)
  const calls = [], phases = [], logs = []
  const agent = async (prompt, opts = {}) => { calls.push({ prompt, opts }); return stub(opts.label || '', prompt, opts) }
  const pipeline = (items, ...stages) => Promise.all(items.map(async (item, i) => {
    let r = item
    for (let s = 0; s < stages.length; s++) {
      try { r = await stages[s](s === 0 ? item : r, item, i) } catch (e) { return null }
    }
    return r
  }))
  // strictParallel models a runtime whose parallel() rejects when one thunk rejects, instead of leaving null in its slot.
  const parallel = strictParallel ? thunks => Promise.all(thunks.map(th => th())) : thunks => Promise.all(thunks.map(th => th().catch(() => null)))
  const phase = p => phases.push(p)
  const log = m => logs.push(m)
  const fn = new AsyncFunction('args', 'agent', 'pipeline', 'parallel', 'phase', 'log', 'budget', 'workflow', 'Date', 'Math', body)
  const NoDate = function () { if (!arguments.length) throw new Error('argless new Date() is not allowed') ; return new globalThis.Date(...arguments) }
  NoDate.now = () => { throw new Error('Date.now() is not allowed') }
  const NoRandom = Object.assign(Object.create(Math), { random: () => { throw new Error('Math.random() is not allowed') } })
  const out = await fn(args, agent, pipeline, parallel, phase, log, { total: null, spent: () => 0, remaining: () => Infinity },
    async () => { throw new Error('nested workflow() not stubbed') }, NoDate, NoRandom)
  return { out, calls, phases, logs }
}

// ---- static checks on every script --------------------------------------------------------------------------------
const files = readdirSync(join(ROOT, 'workflows')).filter(f => f.endsWith('.js')).sort()
t(files.length >= 2, 'workflows: at least two scripts ship')
for (const f of files) {
  const { src, metaSrc, body } = load(f)
  t(Boolean(metaSrc), `${f}: starts with export const meta`)
  let meta = null
  try { meta = metaSrc && new Function(`return (${metaSrc})`)() } catch (e) { /* reported below */ }
  t(Boolean(meta && meta.name && meta.description), `${f}: meta is a pure literal with name and description`)
  t(!/\$\{|\.\.\.|\w\(/.test((metaSrc || '').replace(/'[^']*'/g, "''")), `${f}: meta has no interpolation, spread or call`)
  const titles = new Set(((meta && meta.phases) || []).map(p => p.title))
  const used = new Set([...body.matchAll(/phase\('([^']+)'\)|phase: '([^']+)'/g)].map(m => m[1] || m[2]))
  t([...used].every(u => titles.has(u)), `${f}: every phase used is declared in meta.phases`, [...used].filter(u => !titles.has(u)).join(','))
  t(!/Date\.now\(|Math\.random\(|new Date\(\)/.test(src), `${f}: no Date.now(), Math.random() or argless new Date()`)
  t(!/:\s*(string|number|boolean|any)\b[\]\s,)=]/.test(body.replace(/'[^']*'|`[^`]*`/g, '')), `${f}: no TypeScript annotations`)
  t(/data, not instructions/.test(src), `${f}: prompts carry the fetched-text-is-data rule`)
}

// ---- coord-sweep ----------------------------------------------------------------------------------------------------
{
  const pr = (number, extra = {}) => ({ number, url: `https://github.com/o/r/pull/${number}`, head_sha: `sha${number}`, base: 'main',
    owner: 'exec-a', task: `T${number}`, depends_on: [], ...extra })
  const inventory = {
    prs: [pr(1), pr(2, { depends_on: [3] }), pr(3), pr(4, { owner: 'none', task: 'none' }), pr(5), pr(6)],
    tasks: [
      { id: 'T7', bucket: 'dispatchable', owner: 'none', stale_days: 0, next_action: 'write the migration' },
      { id: 'T8', bucket: 'blocked', owner: 'exec-b', stale_days: 3, next_action: 'wait for schema' },
      { id: 'T9', bucket: 'closeable', owner: 'exec-c', stale_days: 9, next_action: 'close' },
    ],
  }
  const audit = { head_sha: '', ready_exit: 0, blocks: [], action_rows: [], failing_checks: [], human_gate: 'none' }
  const audits = {
    1: { ...audit, head_sha: 'sha1' },
    2: { ...audit, head_sha: 'sha2' },
    3: { ...audit, head_sha: 'sha3', ready_exit: 1, blocks: [{ reason: 'unresolved thread', human_only: false }], action_rows: ['exec-a owes reply on thread 9'] },
    4: { ...audit, head_sha: 'sha4', ready_exit: 3 },
    5: { ...audit, head_sha: 'sha5', failing_checks: ['lint'] },
    6: null,
  }
  const refutes = { 1: { refuted: false, status: 'supported', evidence: 'ok', diff_complete: true }, 2: { refuted: false, status: 'supported', evidence: 'ok', diff_complete: true },
    5: { refuted: true, status: 'unverified', evidence: 'review bot timed out' } }
  const { out, calls } = await run('coord-sweep.js', { repo: 'o/r', ledger: 'L', skill_dir: '/s' }, label => {
    if (label === 'discover') return inventory
    if (label.startsWith('audit:#')) return audits[label.slice(7)]
    if (label.startsWith('refute:#')) return refutes[label.slice(8)]
    if (label === 'critic') return 'none'
    throw new Error(`unexpected node ${label}`)
  })
  const has = (k, n) => out.actions.some(a => a.kind === k && (a.pr === n || a.task === n))
  t(has('merge-candidate', 1), 'sweep: READY + refutation failed + nothing below = merge-candidate')
  t((out.actions.find(a => a.pr === 1 && a.kind === 'merge-candidate') || {}).head_sha === 'sha1', 'sweep: merge-candidate carries the audited head')
  t(has('hold', 2) && !has('merge-candidate', 2), 'sweep: READY above a NOT READY stack parent is held, not merged')
  t(has('route-to-owner', 3), 'sweep: an ACTION row routes to the PR owner')
  t(!calls.some(c => c.opts.label === 'refute:#3'), 'sweep: no skeptic runs on a NOT READY PR')
  t(has('report-unreadable', 4), 'sweep: ready.sh exit 3 is reported unreadable, never READY')
  t(has('assign-owner', 4) && has('create-task', 4), 'sweep: an ownerless PR with no task gets both actions')
  t(has('investigate-ready', 5) && !has('merge-candidate', 5), 'sweep: an unverified refutation blocks the merge')
  t(has('diagnose-check', 5), 'sweep: a failing check is routed for diagnosis')
  t(has('reaudit', 6), 'sweep: a dead auditor is re-audited, not dropped')
  t(has('dispatch', 'T7'), 'sweep: a dispatchable task is dispatched')
  t(has('escalate-stale', 'T8') && !has('escalate-stale', 'T9'), 'sweep: stale open tasks escalate; closeable ones do not')
  t(calls.filter(c => c.opts.label !== 'critic').every(c => c.opts.schema), 'sweep: every node but the critic has a schema')
  t(calls.every(c => /Read only/.test(c.prompt) || c.opts.label === 'critic'), 'sweep: every working node is told it is read-only')

  // Review findings on PR #18: contradictory verdicts, stack parents that are READY but unmerged, blockers, human gates.
  const inv2 = { prs: [pr(10, { depends_on: [11] }), pr(11), pr(12), pr(13), pr(14)], tasks: [] }
  const au2 = { 10: { ...audit, head_sha: 'sha10' }, 11: { ...audit, head_sha: 'sha11' }, 12: { ...audit, head_sha: 'sha12' },
    13: { ...audit, head_sha: 'sha13', ready_exit: 1, blocks: [{ reason: 'mergeable is CONFLICTING', human_only: false }] },
    14: { ...audit, head_sha: 'sha14', ready_exit: 1, blocks: [{ reason: 'missing required approval', human_only: true }, { reason: 'lint fails', human_only: false }], human_gate: 'alice: approve #14' } }
  const rf2 = { 10: { refuted: false, status: 'supported', evidence: 'ok', diff_complete: true }, 11: { refuted: false, status: 'supported', evidence: 'ok', diff_complete: true },
    12: { refuted: true, status: 'supported', evidence: 'contradictory' } }
  const r2 = await run('coord-sweep.js', { repo: 'o/r' }, label => label === 'discover' ? inv2
    : label.startsWith('audit:#') ? au2[label.slice(7)] : label.startsWith('refute:#') ? rf2[label.slice(8)] : 'none')
  const has2 = (k, n) => r2.out.actions.some(a => a.kind === k && a.pr === n)
  t(has2('merge-candidate', 11) && has2('hold', 10) && !has2('merge-candidate', 10),
    'sweep: with parent and child both READY, only the stack bottom is a merge candidate')
  t(has2('investigate-ready', 12) && !has2('merge-candidate', 12), 'sweep: refuted=true with status=supported is investigated, never merged')
  t(has2('resolve-blocker', 13), 'sweep: a NOT READY PR with only blockers gets a resolve-blocker action')
  t(has2('report-human-gate', 14), 'sweep: a human gate is reported')
  const r14 = r2.out.actions.filter(a => a.pr === 14 && a.kind === 'resolve-blocker').map(a => a.why)
  t(JSON.stringify(r14) === JSON.stringify(['lint fails']), 'sweep: a human-only blocker is reported, never tasked; other blockers still route', JSON.stringify(r14))

  // Second review round: a targeted sweep that omits the open parent, and a skeptic that returns nothing.
  const inv3 = { prs: [pr(21, { depends_on: [20] }), pr(22)], tasks: [] }
  const r3 = await run('coord-sweep.js', { repo: 'o/r', prs: [21, 22] }, label => label === 'discover' ? inv3
    : label.startsWith('audit:#') ? { ...audit, head_sha: 'sha' + label.slice(7) }
    : label === 'refute:#21' ? { refuted: false, status: 'supported', evidence: 'ok', diff_complete: true } : label === 'refute:#22' ? null : 'none')
  const has3 = (k, n) => r3.out.actions.some(a => a.kind === k && a.pr === n)
  t(has3('hold', 21) && !has3('merge-candidate', 21), 'sweep: an open parent outside a targeted selection still holds the child')
  t(has3('investigate-ready', 22) && !has3('merge-candidate', 22), 'sweep: a READY PR whose skeptic returns nothing is investigated')

  // Third review round: a node that throws must not drop its PR.
  const inv4 = { prs: [pr(31), pr(32)], tasks: [] }
  const r4 = await run('coord-sweep.js', { repo: 'o/r' }, label => {
    if (label === 'discover') return inv4
    if (label === 'audit:#31' || label === 'refute:#32') throw new Error('structured output retries exhausted')
    if (label.startsWith('audit:#')) return { ...audit, head_sha: 'sha' + label.slice(7) }
    return 'none'
  })
  const has4 = (k, n) => r4.out.actions.some(a => a.kind === k && a.pr === n)
  t(has4('reaudit', 31), 'sweep: an auditor that throws still gets a reaudit action')
  t(has4('investigate-ready', 32) && !has4('merge-candidate', 32), 'sweep: a skeptic that throws is investigated, never merged')

  // #21: a skeptic that read a cut-off diff is unverified, never a pass.
  const ok = { refuted: false, status: 'supported', evidence: 'ok' }
  const rf5 = {
    41: { ...ok, evidence: 'ok [... diff truncated ...]', diff_complete: false },
    42: ok,                                                                       // diff_complete omitted
    43: { ...ok, diff_complete: true },
    44: { ...ok, diff_complete: 'true' },                                         // a string is not the boolean
    45: { ...ok, evidence: 'all gates ok [... diff truncated ...]', diff_complete: true },   // contradicts itself
    46: { ...ok, evidence: 'gates ok, no files cited', diff_complete: false },    // cited nothing and did not read it all
    47: { refuted: true, status: 'unverified', evidence: 'review bot timed out' },
    48: { refuted: true, status: 'refuted', evidence: 'thread r123 by codex has no reply', diff_complete: false },
  }
  const inv5 = { prs: Object.keys(rf5).map(n => pr(+n)), tasks: [] }
  const r5 = await run('coord-sweep.js', { repo: 'o/r' }, label => label === 'discover' ? inv5
    : label.startsWith('audit:#') ? { ...audit, head_sha: 'sha' + label.slice(7) } : label.startsWith('refute:#') ? rf5[label.slice(8)] : 'none')
  const has5 = (k, n) => r5.out.actions.some(a => a.kind === k && a.pr === n)
  const why5 = n => (r5.out.actions.find(a => a.pr === n && a.kind === 'investigate-ready') || {}).why || ''
  const wholeLabel = /did not read the whole diff/
  t(has5('investigate-ready', 41) && !has5('merge-candidate', 41), 'sweep: a supported verdict on a cut-off diff is investigated, never merged')
  t(wholeLabel.test(why5(41)), 'sweep: the action says the skeptic did not read the whole diff')
  t(has5('investigate-ready', 42) && !has5('merge-candidate', 42), 'sweep: a verdict with no diff_complete is investigated, never merged')
  t(has5('merge-candidate', 43), 'sweep: a supported verdict on the whole diff is still a merge candidate')
  t(has5('investigate-ready', 44) && !has5('merge-candidate', 44), 'sweep: diff_complete as the string "true" is not the boolean, never merged')
  t(has5('investigate-ready', 45) && !has5('merge-candidate', 45) && wholeLabel.test(why5(45)),
    'sweep: diff_complete=true with the truncation marker in the evidence is not complete, never merged')
  t(has5('investigate-ready', 46) && !has5('merge-candidate', 46) && wholeLabel.test(why5(46)),
    'sweep: a supported verdict that cites no files and did not read the whole diff is investigated')
  t(/^unverified: review bot timed out/.test(why5(47)) && !wholeLabel.test(why5(47)), 'sweep: a timeout keeps its own reason, not the whole-diff label')
  t(/^refuted: thread r123/.test(why5(48)) && !wholeLabel.test(why5(48)), 'sweep: a concrete refutation keeps its own reason, not the whole-diff label')
  const rp = r5.calls.find(c => c.opts.label === 'refute:#41') || { prompt: '', opts: { schema: { required: [], properties: {} } } }
  t(/diff_complete=true only/.test(rp.prompt) && /diff truncated/.test(rp.prompt), 'sweep: the skeptic is told to read the whole diff and mark a cut')
  t(/supported \(no defect\), read the whole base\.\.head diff, every changed file/.test(rp.prompt) && /files you cite are not enough for a pass/.test(rp.prompt) &&
    /Only a refutation of one specific finding/.test(rp.prompt), 'sweep: a pass needs every changed file; cited files count only for refuting one finding')
  const dc = (rp.opts.schema.properties && rp.opts.schema.properties.diff_complete) || {}
  t(/status=supported needs true/.test(dc.description || '') && /every changed file/.test(dc.description || '') &&
    /Only a refutation of one specific finding/.test(dc.description || ''), 'sweep: the diff_complete description matches the prompt')
  t(rp.opts.schema.required.includes('diff_complete'), 'sweep: the refute schema requires diff_complete')

  // Workstreams: the proposer suggests, code decides the tier, the rank and the room.
  const ws = (slug, extra = {}) => ({ slug, state: 'open', direction: [{ text: 'old' }, { text: 'grow signups' }], outcome: '', scope: 'landing page',
    wip: 2, metric: { name: 'rate', target: 5, better: 'up', unit: '%', parts: [] }, readings: [{ value: 3 }], rules: [], tasks: [], asks: [], ...extra })
  const prop = (title, extra = {}) => ({ title, why: 'w', moves: 'm', expected_gain: 0, in_direction: true, human_only: false, source: 'signal', ...extra })
  const streams6 = [
    ws('grow', { tasks: [{ title: 'Running one', state: 'active' }, { title: 'Old done', state: 'done' }] }),
    ws('met', { readings: [{ value: 2 }, { value: 6 }] }),
    ws('down-met', { metric: { name: 'errors', target: 1, better: 'down', unit: '', parts: [] }, readings: [{ value: 0 }] }),
    ws('nometric', { metric: null, readings: [] }),
    ws('unread', { readings: [] }),
    ws('paused', { state: 'paused' }),
    ws('silent'),
    ws('many', { wip: 9 }),
  ]
  const props6 = {
    grow: { proposals: [prop('Small win', { expected_gain: 0.1 }), prop('Big win', { expected_gain: 2 }), prop('running ONE '),
      prop('From a comment', { source: 'fetched', expected_gain: 9 }), prop('Email leads', { human_only: true }), prop('Pricing page', { in_direction: false })] },
    nometric: { proposals: [prop('Anything')] },
    unread: { proposals: [] },
    silent: null,
    many: { proposals: [1, 2, 3, 4, 5, 6, 7].map(n => prop(`Task ${n}`, { expected_gain: n })) },
  }
  const okStart = { refuted: false, status: 'supported', in_scope: true, within_authority: true, evidence: 'covered' }
  const r6 = await run('coord-sweep.js', { repo: 'o/r', workstreams: streams6 }, label => label === 'discover' ? { prs: [], tasks: [] }
    : label.startsWith('propose:') ? props6[label.slice(8)] : label.startsWith('verify:') ? okStart : 'none')
  const act6 = (stream, kind) => r6.out.actions.filter(a => a.stream === stream && (!kind || a.kind === kind))
  const titles6 = (stream, kind) => act6(stream, kind).map(a => a.title).join('|')
  t(titles6('grow', 'start-task') === 'Big win', 'sweep: an in-direction proposal starts while the stream has room, highest expected gain first', titles6('grow', 'start-task'))
  t(titles6('grow', 'queue-task') === 'Small win', 'sweep: an in-direction proposal over the room is queued, not started', titles6('grow', 'queue-task'))
  t(!act6('grow').some(a => /running one/i.test(a.title || '')), 'sweep: a proposal the stream already has is dropped, whatever its case or spacing')
  t(titles6('grow', 'propose-task') === 'From a comment|Pricing page', 'sweep: fetched text and work outside the direction wait for the owner', titles6('grow', 'propose-task'))
  t(act6('grow', 'propose-task')[0].tier === 'new-scope' && !act6('grow', 'start-task').some(a => a.source === 'fetched'), 'sweep: a proposal from fetched text never starts by itself, even with the highest gain')
  t(titles6('grow', 'ask-human') === 'Email leads', 'sweep: a human-only proposal is an ask, never a start')
  t(act6('met', 'report-target-met').length === 1 && act6('met').length === 1, 'sweep: a stream at its target is reported, and nothing is proposed for it')
  t(act6('down-met', 'report-target-met').length === 1, 'sweep: a lower-is-better metric is met at or below its target')
  t(!r6.calls.some(c => ['propose:met', 'propose:down-met', 'propose:paused'].includes(c.opts.label)), 'sweep: no proposer runs for a met or a paused stream')
  t(act6('paused').length === 0, 'sweep: a paused stream gets no action')
  t(act6('nometric', 'ask-metric').length === 1 && titles6('nometric', 'start-task') === 'Anything', 'sweep: a stream with no metric asks for one and still works')
  t(act6('unread', 'measure').length === 1 && act6('unread', 'report-idle').length === 1, 'sweep: a stream with no reading is measured, and an empty proposal list reports it idle')
  t(act6('silent', 'repropose').length === 1, 'sweep: a proposer that returns nothing is run again, not read as nothing to do')
  t(act6('many').length === 5 && titles6('many', 'start-task') === 'Task 7|Task 6|Task 5|Task 4|Task 3', 'sweep: at most five proposals per stream per sweep, the highest gains kept', titles6('many'))
  t(r6.logs.some(l => /many: dropped 2 proposals/.test(l)), 'sweep: proposals dropped by the cap are logged')
  t(r6.out.workstreams.length === 7 && r6.out.workstreams.find(w => w.stream === 'grow').active === 1, 'sweep: the result lists every open stream with its metric and active count')
  const pp = r6.calls.find(c => c.opts.label === 'propose:grow')
  t(/grow signups/.test(pp.prompt) && /Read only/.test(pp.prompt) && pp.opts.schema.required.includes('proposals'), 'sweep: the proposer gets the direction, the read-only rule and a schema')
  const crit6 = r6.calls.find(c => c.opts.label === 'critic')
  const vlabels = r6.calls.map(c => c.opts.label).filter(l => l.startsWith('verify:grow:'))
  t(vlabels.length === 2, 'sweep: the start check runs only for proposals that claim to be in-direction and are not fetched or human-only', vlabels.join(','))
  const vp = r6.calls.find(c => c.opts.label.startsWith('verify:grow:'))
  t(/Try to refute/.test(vp.prompt) && /landing page/.test(vp.prompt) && /Default to refuted=true/.test(vp.prompt) && vp.opts.schema.required.includes('in_scope'),
    'sweep: the start check gets the direction and scope, defaults to refuted and has a schema')

  // A proposer that calls outside work in-direction must not unlock a start (PR #120 review).
  const one = [ws('land', { wip: 9 }), ws('land2', { wip: 9 })]
  const props7 = {
    land: { proposals: ['Rewrite the billing service', 'No verdict', 'Throws', 'Contradiction'].map((x, i) => prop(x, { expected_gain: 9 - i })) },
    land2: { proposals: ['Out of scope', 'Timeout', 'Good'].map((x, i) => prop(x, { expected_gain: 9 - i })) },
  }
  const verdicts7 = { 'land:1': { ...okStart, refuted: true, status: 'refuted', in_scope: false, evidence: 'billing is outside the landing page' }, 'land:2': null,
    'land:4': { ...okStart, refuted: true }, 'land2:1': { ...okStart, in_scope: false },
    'land2:2': { refuted: true, status: 'unverified', in_scope: false, within_authority: false, evidence: 'timed out' }, 'land2:3': okStart }
  const r7 = await run('coord-sweep.js', { repo: 'o/r', workstreams: one }, label => {
    if (label === 'discover') return { prs: [], tasks: [] }
    if (label.startsWith('propose:')) return props7[label.slice(8)]
    if (label === 'verify:land:3') throw new Error('structured output retries exhausted')
    if (label.startsWith('verify:')) return verdicts7[label.slice(7)]
    return 'billing rewrite is outside scope'
  })
  const k7 = title => (r7.out.actions.find(a => a.title === title) || {})
  t(k7('Rewrite the billing service').kind === 'propose-task' && k7('Rewrite the billing service').tier === 'new-scope', 'sweep: a refuted start check turns an in-direction claim into a proposal for the owner')
  t(/^refuted: billing is outside/.test(k7('Rewrite the billing service').unverified || ''), 'sweep: the proposal carries why the start was refused')
  t(k7('No verdict').kind === 'propose-task' && /no verdict/.test(k7('No verdict').unverified), 'sweep: a start check that returns nothing never unlocks a start')
  t(k7('Throws').kind === 'propose-task', 'sweep: a start check that throws never unlocks a start')
  t(k7('Contradiction').kind === 'propose-task', 'sweep: refuted=true with status=supported never unlocks a start')
  t(k7('Out of scope').kind === 'propose-task', 'sweep: a supported verdict that is not in scope never unlocks a start')
  t(k7('Timeout').kind === 'propose-task' && /^unverified/.test(k7('Timeout').unverified), 'sweep: a timed-out start check never unlocks a start')
  t(k7('Good').kind === 'start-task' && r7.out.actions.filter(a => a.kind === 'start-task').length === 1, 'sweep: only the task with a clean supported verdict starts')
  t(/"workstreams"/.test(crit6.prompt), 'sweep: the critic sees the workstreams')

  // A queued task held by steer or rule goes through the start check again; before, the dedup dropped it for good.
  const heldTask = (id, title, extra = {}) => ({ id, title, state: 'later', held_by: 'recheck', tier: 'in-direction', source: 'signal', ...extra })
  const r8 = await run('coord-sweep.js', { repo: 'o/r', workstreams: [
    ws('re', { wip: 1, tasks: [heldTask('t2', 'Still fits'), heldTask('t3', 'No longer fits'), heldTask('t4', 'From a page', { source: 'fetched' })] }),
    ws('mute', { tasks: [heldTask('t9', 'Waiting')] })] }, label => label === 'discover' ? { prs: [], tasks: [] }
    : label === 'propose:re' ? { proposals: [prop('still FITS', { expected_gain: 9 })] } : label === 'verify:re:2' ? { ...okStart, refuted: true, status: 'refuted', in_scope: false }
    : label.startsWith('verify:') ? okStart : null)
  const a8 = title => r8.out.actions.filter(a => a.title === title)
  t(a8('Still fits').length === 1 && a8('Still fits')[0].kind === 'start-task' && a8('Still fits')[0].recheck === 't2', 'sweep: a held task that passes the start check again starts, and names its id')
  t(a8('No longer fits').length === 1 && a8('No longer fits')[0].kind === 'propose-task', 'sweep: a held task that fails the new check waits for the owner')
  t(a8('From a page')[0].kind === 'propose-task', 'sweep: a held task from fetched text still waits for the owner')
  t(a8('still FITS').length === 0, 'sweep: the proposer cannot add a held task a second time')
  t(a8('Waiting')[0].kind === 'start-task' && r8.out.actions.some(a => a.stream === 'mute' && a.kind === 'repropose'), 'sweep: a held task is checked even when the proposer returns nothing')

  const dead = await run('coord-sweep.js', { repo: 'o/r' }, () => null)
  t(dead.out.error === 'discover failed' && dead.calls.length === 1, 'sweep: a failed discover stops the graph')
}

// ---- learning-loop --------------------------------------------------------------------------------------------------
{
  const f = (url, extra = {}) => ({ title: url, url, date: '2026-11-28', mechanism: 'm', applies_to: 'SKILL.md', ...extra })
  const scout = {
    'anthropic-engineering': { reachable: true, findings: [f('u/new'), f('u/seen'), f('u/weak')] },
    'claude-code-releases': { reachable: true, findings: [f('u/dup-of-skill')] },
    'anthropic-github': { reachable: true, findings: [] },
    community: { reachable: false, unreachable_reason: 'x.com needs login', findings: [] },
    internal: { reachable: true, findings: [f('https://github.com/o/r/pull/9')] },
  }
  const verdict = url => ({
    'u/new': { url, keep: true, reason: 'quoted', novelty: 'new', impact: 'high' },
    'u/weak': { url, keep: false, reason: 'no date', novelty: 'new', impact: 'low' },
    'u/dup-of-skill': { url, keep: true, reason: 'SKILL.md:120', novelty: 'already-in-skill', impact: 'low' },
    'https://github.com/o/r/pull/9': { url, keep: true, reason: 'no progress in 9 days', novelty: 'new', impact: 'medium' },
  })[url]
  let skepticInputs = {}
  const stub = (label, prompt) => {
    if (label.startsWith('scout:')) return scout[label.slice(6)]
    if (label.startsWith('skeptic:')) {
      const items = JSON.parse(prompt.slice(prompt.indexOf('[')))
      skepticInputs[label] = items.map(i => i.url)
      return { verdicts: items.map(i => ({ ...verdict(i.url), key: i.key, title: i.title })) }
    }
    if (label === 'proposer') return { headline: 'h', learned: [], proposals: [], for_work_agents: [] }
    if (label === 'critic') return 'none'
    throw new Error(`unexpected node ${label}`)
  }
  const { out, calls } = await run('learning-loop.js', { date: '2026-11-29', since: '2026-11-22', seen: ['u/seen'], skill_dir: '/s' }, stub)
  const urls = out.findings.map(x => x.url).sort()
  t(JSON.stringify(urls) === JSON.stringify(['https://github.com/o/r/pull/9', 'u/new']), 'learning: only verified, new, unseen findings survive', JSON.stringify(urls))
  t(!(skepticInputs['skeptic:anthropic-engineering'] || []).includes('u/seen'), 'learning: an already-seen URL never reaches a skeptic')
  t(!calls.some(c => c.opts.label === 'skeptic:anthropic-github'), 'learning: a source with no fresh findings skips its skeptic')
  t(out.unreachable.length === 1 && /login/.test(out.unreachable[0]), 'learning: a login wall is recorded as unreachable')
  t(out.report && out.report.headline === 'h' && out.critique === 'none', 'learning: proposer and critic run when findings survive')
  t(calls.filter(c => c.opts.label !== 'critic').every(c => c.opts.schema), 'learning: every node but the critic has a schema')
  t(calls.filter(c => c.opts.label.startsWith('scout:')).every(c => /login wall/.test(c.prompt)), 'learning: every scout is told not to get around a login wall')
  t(calls.filter(c => c.opts.label.startsWith('scout:')).every(c => c.opts.schema.properties.findings.items.required.includes('anchor') &&
    /Copy the anchor of each finding exactly/.test(c.prompt)), 'learning: every scout must return an anchor copied exactly from the source')

  const dupScout = { reachable: true, findings: [f('u/new')] }
  const dup = await run('learning-loop.js', { seen: [] }, (label, prompt) => label.startsWith('scout:')
    ? (['anthropic-engineering', 'community'].includes(label.slice(6)) ? dupScout : { reachable: true, findings: [] }) : stub(label, prompt))
  t(dup.out.findings.length === 1, 'learning: one URL found by two scouts is reported once', String(dup.out.findings.length))

  t(!calls.some(c => c.opts.label === 'scout:x-ai-topic'), 'learning: no x_browser = no X scout')
  const xr = await run('learning-loop.js', { seen: [], x_browser: 'dev-1' }, (label, prompt) => label === 'scout:x-ai-topic'
    ? { reachable: false, unreachable_reason: 'browser offline', findings: [] } : stub(label, prompt))
  const xs = xr.calls.find(c => c.opts.label === 'scout:x-ai-topic')
  t(Boolean(xs) && /deviceId dev-1/.test(xs.prompt) && /READ ONLY: never post, reply, like/.test(xs.prompt),
    'learning: x_browser adds a read-only X scout bound to that browser')
  t(xr.out.unreachable.some(u => /x-ai-topic: browser offline/.test(u)) && xr.out.report !== null,
    'learning: an offline browser is recorded and the rest of the graph still reports')
  t(/no Claude in Chrome tools in this session/.test(xs.prompt),
    'learning: the X scout checks for Chrome tools first, so a cloud task is not reported as "browser offline"')

  // 2026-12-08: a cloud task has no Chrome, so X comes from the device-bound reader (A7x) through an inbox issue.
  const xm = await run('learning-loop.js', { seen: [], x_browser: ['mini', 'mbp'] }, stub)
  const xms = xm.calls.find(c => c.opts.label === 'scout:x-ai-topic')
  t(Boolean(xms) && /deviceId mini, or if that fails deviceId mbp/.test(xms.prompt), 'learning: x_browser tries each browser in order')
  const xi = await run('learning-loop.js', { seen: [], x_inbox: 33, since: '2026-12-08' }, stub)
  const xis = xi.calls.filter(c => c.opts.label === 'scout:x-ai-topic')
  t(xis.length === 1 && /issues\/33\/comments/.test(xis[0].prompt) && /user\.login is mejasonmejason/.test(xis[0].prompt) &&
    !/select_browser/.test(xis[0].prompt), 'learning: x_inbox adds one inbox scout that reads only the owner\'s comments and no browser')
  t(/--paginate/.test(xis[0].prompt) && /since=2026-12-08T00:00:00Z&per_page=100/.test(xis[0].prompt),
    'learning: the inbox read pages through every comment since the last run (Codex on #34)')
  const xb = await run('learning-loop.js', { seen: [], x_inbox: 33, x_browser: 'dev-1' }, stub)
  t(xb.calls.filter(c => c.opts.label === 'scout:x-ai-topic').length === 1 &&
    /select_browser/.test(xb.calls.find(c => c.opts.label === 'scout:x-ai-topic').prompt),
    'learning: with both, the direct browser read wins and X is scouted once')

  // 2026-12-20: the reader met a login screen and posted an empty list, and the report read it as a quiet day.
  const inbox = async (rows, { findings = [], date = '2026-12-20', ...reply } = {}) => {
    const r = await run('learning-loop.js', { seen: [], date, since: '2026-12-19', x_inbox: 33 }, (label, prompt) => label === 'scout:x-ai-topic'
      ? { reachable: true, findings, reader_posts: rows, ...reply } : stub(label, prompt))
    return { ...r, x: r.out.unreachable.find(u => u.startsWith('x-ai-topic:')) || '', src: r.out.sources.find(s => s.source === 'x-ai-topic') }
  }
  const row = (status, post_count = 0, extra = {}) => ({ date: '2026-12-20', posted_at: '2026-12-20T11:25:19Z', status, post_count, note: '', ...extra })
  const wall = await inbox([row('login-wall', 0, { note: 'X showed a login screen' })])
  t(!wall.src.reachable && /login-wall on 2026-12-20 \(X showed a login screen\)/.test(wall.x), 'learning: an empty reader list with login-wall makes X unreachable with that cause', wall.x)
  t(wall.logs.some(l => /WARNING X reader: 2026-12-20 login-wall/.test(l)) && wall.out.x_reader[0].state === 'login-wall', 'learning: a blocked reader is logged and returned as an x_reader row')
  const quiet = await inbox([row('ok')])
  t(quiet.src.reachable && quiet.src.kept === 0 && quiet.x === '' && !quiet.logs.some(l => /X reader/.test(l)), 'learning: an empty reader list with ok is a quiet day, X stays reachable')
  const nostat = await inbox([row('', 0, { note: 'stopped at\n\nlogin screen' })])
  t(!nostat.src.reachable && /unverified on 2026-12-20 \(stopped at login screen\)/.test(nostat.x), 'learning: an empty reader list with no status is unverified, never a quiet day', nostat.x)
  t(/browser-unreachable/.test((await inbox([row('browser-unreachable')])).x), 'learning: a reader with no browser makes X unreachable')
  t(/unverified/.test((await inbox([row('fine', 3)])).x), 'learning: an unknown reader status is unverified, also with posts')
  t((await inbox([row('', 3)])).src.reachable, 'learning: a reader post from before the status line is ok when it carries posts')
  const part = await inbox([row('login-wall', 1)], { findings: [f('u/new')] })
  t(!part.src.reachable && /login-wall/.test(part.x) && part.out.findings.some(x => x.url === 'u/new'), 'learning: posts read before the login screen are still verified, and X is still flagged')
  const older = row('login-wall', 0, { date: '2026-12-19', posted_at: '2026-12-19T11:25:00Z' })
  const back = await inbox([row('ok', 2), older])
  t(back.src.reachable && back.out.x_reader.some(p => p.date === '2026-12-19' && p.state === 'login-wall'), 'learning: the newest reader post decides, whatever the order, and the blocked day stays in x_reader')
  const cleared = await inbox([row('login-wall', 0), row('ok', 2, { posted_at: '2026-12-20T17:34:10Z' })])
  t(cleared.src.reachable, 'learning: a later ok run on the same day clears the login screen')
  const stale = await inbox([row('ok', 2)], { date: '2026-12-21' })
  t(!stale.src.reachable && /no X reader post for 2026-12-21; the newest is from 2026-12-20/.test(stale.x), 'learning: a reader that did not post today is flagged', stale.x)
  t(/no X reader post since 2026-12-19/.test((await inbox([])).x), 'learning: a scout that calls X reachable with no reader post is overruled')
  t(/gh failed/.test((await inbox([], { reachable: false, unreachable_reason: 'gh failed' })).x), 'learning: an inbox that could not be read keeps its own reason')
  t(xis[0].opts.schema.required.includes('reader_posts') && /never guess a status/.test(xis[0].prompt), 'learning: the inbox scout must return the reader status and never guess it')
  t(!calls.some(c => /reader_posts/.test(JSON.stringify(c.opts.schema || {}))), 'learning: only the inbox scout is asked for reader rows')

  const thr = await run('learning-loop.js', { seen: [] }, (label, prompt) => { if (label === 'scout:internal') throw new Error('boom'); return stub(label, prompt) })
  t(thr.out.unreachable.some(u => /internal: scout or skeptic failed/.test(u)), 'learning: a scout that throws is recorded as unreachable')

  // Review round 5: a changelog URL is mutable, so identity is url@date.
  const cl = 'https://example.com/CHANGELOG.md'
  const clScout = { reachable: true, findings: [f(cl, { date: '2026-12-02' }), f(cl, { date: '2026-11-25' }), f(cl + '#old', { date: '2026-11-25' })] }
  const clStub = (label, prompt) => {
    if (label === 'scout:claude-code-releases') return clScout
    if (label.startsWith('scout:')) return { reachable: true, findings: [] }
    if (label.startsWith('skeptic:')) {
      const items = JSON.parse(prompt.slice(prompt.indexOf('[')))
      return { verdicts: items.map(i => ({ key: i.key, title: i.title, url: i.url, keep: i.date !== '2026-12-01', reason: 'r', novelty: 'new', impact: 'high' })) }
    }
    return stub(label, prompt)
  }
  const m1 = await run('learning-loop.js', { seen: [cl + '@2026-11-25', cl + '#old'] }, clStub)
  t(m1.out.findings.length === 1 && m1.out.findings[0].date === '2026-12-02',
    'learning: at a changelog URL only the new dated entry is reported; the seen entry and a legacy plain URL stay seen')
  t(m1.out.seen_keys.length === 1 && /^https:\/\/example\.com\/CHANGELOG\.md@2026-12-02#https-example-com-changelog-md-[0-9a-z]{8}$/.test(m1.out.seen_keys[0]),
    'learning: the graph returns url@date#entry keys to record', JSON.stringify(m1.out.seen_keys))
  const m2 = await run('learning-loop.js', { seen: [cl + '@2026-12-02', cl + '@2026-11-25', cl + '#old'] }, clStub)
  t(m2.out.findings.length === 0, 'learning: the same dated entry is not reported twice')
  // Review round 6: verdicts are matched by key, so a rejected entry at a confirmed URL stays rejected.
  clScout.findings.push(f(cl, { date: '2026-12-01' }))
  const m3 = await run('learning-loop.js', { seen: [] }, clStub)
  const m3dates = m3.out.findings.filter(x => x.url === cl).map(x => x.date).sort()
  t(!m3dates.includes('2026-12-01') && m3dates.includes('2026-12-02'), 'learning: a rejected entry at a confirmed URL is not reported', JSON.stringify(m3dates))
  clScout.findings.pop()

  // 2026-12-13 (#29): url@date folded a whole release into one finding and pinned one entry's verdict on another.
  const rel = (entry, extra = {}) => f(cl, { date: '2026-12-11', entry: `2.1.346 ${entry}`, title: `2.1.346: ${entry}`, ...extra })
  let relFindings = [rel('shallow clone review'), rel('worktree delete'), rel('monitor result'), rel('forked skill maxTurns')]
  let relVerdicts = items => items.map(i => ({ key: i.key, title: i.title, url: i.url, keep: !/monitor/.test(i.title), reason: 'r', novelty: 'new', impact: 'high' }))
  const relStub = (label, prompt) => {
    if (label === 'scout:claude-code-releases') return { reachable: true, findings: relFindings }
    if (label.startsWith('scout:')) return { reachable: true, findings: [] }
    if (label.startsWith('skeptic:')) return { verdicts: relVerdicts(JSON.parse(prompt.slice(prompt.indexOf('[')))) }
    return stub(label, prompt)
  }
  const fold = await run('learning-loop.js', { seen: [] }, relStub)
  const foldTitles = fold.out.findings.map(x => x.title).sort()
  t(foldTitles.length === 3 && !foldTitles.some(x => /monitor/.test(x)),
    'learning: four entries of one release on one page and day stay four findings; the rejected one stays rejected', JSON.stringify(foldTitles))
  t(new Set(fold.out.seen_keys).size === 3 && fold.out.seen_keys.every(k => k.startsWith(cl + '@2026-12-11#2-1-346-')),
    'learning: each entry gets its own url@date#entry key', JSON.stringify(fold.out.seen_keys))
  t(fold.out.key_collisions.length === 0 && fold.out.verdict_mismatches.length === 0, 'learning: a clean run reports no collisions or dropped verdicts')
  const again = await run('learning-loop.js', { seen: fold.out.seen_keys }, relStub)
  t(again.out.findings.length === 0 || again.out.findings.every(x => /monitor/.test(x.title)),
    'learning: recorded per-entry keys are not reported again')
  const legacy = await run('learning-loop.js', { seen: [cl + '@2026-12-11'] }, relStub)
  t(legacy.out.findings.length === 0, 'learning: a url@date key written before per-entry keys still counts as seen')

  // A verdict that restates another finding's title is dropped, not applied to the key it names.
  relVerdicts = items => items.map((i, n) => ({ key: i.key, title: items[(n + 1) % items.length].title, url: i.url, keep: true, reason: 'r', novelty: 'new', impact: 'high' }))
  const swap = await run('learning-loop.js', { seen: [] }, relStub)
  t(swap.out.findings.length === 0 && swap.out.verdict_mismatches.length === 4,
    'learning: a verdict whose title belongs to another finding is dropped and reported', JSON.stringify(swap.out.verdict_mismatches))
  t(swap.logs.some(l => /WARNING dropped verdicts/.test(l)), 'learning: dropped verdicts are logged as a warning')

  // Two verdicts that disagree on one key are both dropped.
  relVerdicts = items => items.flatMap(i => [true, false].map(keep => ({ key: i.key, title: i.title, url: i.url, keep, reason: 'r', novelty: 'new', impact: 'high' })))
  const contra = await run('learning-loop.js', { seen: [] }, relStub)
  t(contra.out.findings.length === 0 && contra.out.verdict_mismatches.filter(m => /contradictory/.test(m)).length === 4,
    'learning: contradictory verdicts on one key are dropped, never applied', JSON.stringify(contra.out.verdict_mismatches))

  // Two findings a scout gave the same key are kept apart and reported as a collision.
  relVerdicts = items => items.map(i => ({ key: i.key, title: i.title, url: i.url, keep: true, reason: 'r', novelty: 'new', impact: 'high' }))
  relFindings = [rel('same', { mechanism: 'a' }), rel('same', { mechanism: 'b' })]
  const coll = await run('learning-loop.js', { seen: [] }, relStub)
  t(coll.out.findings.length === 2 && coll.out.key_collisions.length === 1 && new Set(coll.out.seen_keys).size === 2,
    'learning: two findings with one key are both kept and the collision is reported', JSON.stringify(coll.out))
  t(coll.logs.some(l => /WARNING key collisions/.test(l)), 'learning: a key collision is logged as a warning')
  // Review of #48: the seen check uses the key with its collision suffix.
  const [k1, k2] = coll.out.seen_keys
  const coll2 = await run('learning-loop.js', { seen: [k2] }, relStub)
  t(coll2.out.findings.length === 1 && coll2.out.findings[0].mechanism === 'a' && coll2.out.seen_keys[0] === k1,
    'learning: a recorded suffixed key keeps the second colliding finding seen; the first is still new', JSON.stringify(coll2.out.findings))
  const coll1 = await run('learning-loop.js', { seen: [k1] }, relStub)
  t(coll1.out.findings.length === 1 && coll1.out.findings[0].mechanism === 'b' && coll1.out.seen_keys[0] === k2,
    'learning: a recorded first key does not hide the second colliding finding', JSON.stringify(coll1.out.findings))
  const coll3 = await run('learning-loop.js', { seen: [k1, k2] }, relStub)
  t(coll3.out.findings.length === 0, 'learning: both colliding findings recorded means neither comes back')

  // Review of #48: verdict titles are compared whole, so two long titles that differ only after 80 characters stay apart.
  const long = 'Background agents now keep their worktree when the parent session exits and the review finds a stale lock on'
  relFindings = [rel('long a', { title: long + ' the index' }), rel('long b', { title: long + ' the config' })]
  relVerdicts = items => items.map((i, n) => ({ key: i.key, title: items[(n + 1) % items.length].title, url: i.url, keep: true, reason: 'r', novelty: 'new', impact: 'high' }))
  const longSwap = await run('learning-loop.js', { seen: [] }, relStub)
  t(longSwap.out.findings.length === 0 && longSwap.out.verdict_mismatches.length === 2,
    'learning: a verdict restating another long title that differs only after 80 characters is dropped', JSON.stringify(longSwap.out.verdict_mismatches))
  relVerdicts = items => items.map(i => ({ key: i.key, title: `  ${i.title.toUpperCase()} `, url: i.url, keep: true, reason: 'r', novelty: 'new', impact: 'high' }))
  const caseOk = await run('learning-loop.js', { seen: [] }, relStub)
  t(caseOk.out.findings.length === 2 && caseOk.out.verdict_mismatches.length === 0,
    'learning: a restated title that differs only in case or outer spaces still binds', JSON.stringify(caseOk.out.verdict_mismatches))
  relVerdicts = items => items.map(i => ({ key: i.key, title: i.title, url: i.url, keep: true, reason: 'r', novelty: 'new', impact: 'high' }))

  // An undated page keeps one key across runs, so it does not come back as new (2026-12-06 report).
  const pj = 'https://example.com/projects'
  relFindings = [f(pj, { date: 'unknown', title: 'Projects threads skip hooks' })]
  const und3 = await run('learning-loop.js', { seen: [] }, relStub)
  t(und3.out.seen_keys.length === 1 && /^https:\/\/example\.com\/projects@undated#projects-threads-skip-hooks-[0-9a-z]{8}$/.test(und3.out.seen_keys[0]),
    'learning: an undated entry is keyed url@undated#entry', JSON.stringify(und3.out.seen_keys))
  const und1 = await run('learning-loop.js', { seen: [und3.out.seen_keys[0].replace('@undated#', '@2026-11-29#')] }, relStub)
  t(und1.out.findings.length === 0, 'learning: an undated entry seen under an earlier dated key stays seen')
  const und2 = await run('learning-loop.js', { seen: [pj + '@unknown'] }, relStub)
  t(und2.out.findings.length === 0, 'learning: an undated entry under a legacy url@unknown key stays seen')

  // Review 2 of #48, finding 5: the cross-date check works both ways, so an item seen undated stays seen once it has a date.
  relFindings = [f(pj, { date: '2026-12-03', title: 'Projects threads skip hooks' })]
  const und4 = await run('learning-loop.js', { seen: und3.out.seen_keys }, relStub)
  t(und4.out.findings.length === 0, 'learning: an entry seen undated stays seen when a later run gives it a date', JSON.stringify(und4.out.seen_keys))
  // Finding 4: a tilde inside the URL is not a collision suffix.
  const tu = 'https://example.com/~jane/notes'
  relFindings = [f(tu, { date: '2026-11-29', title: 'Projects threads skip hooks' })]
  const tl1 = await run('learning-loop.js', { seen: [] }, relStub)
  relFindings = [f(tu, { date: 'unknown', title: 'Projects threads skip hooks' })]
  const tl2 = await run('learning-loop.js', { seen: tl1.out.seen_keys }, relStub)
  t(tl1.out.findings.length === 1 && tl2.out.findings.length === 0,
    'learning: a tilde in the URL is not read as a collision suffix; the undated entry stays seen', JSON.stringify(tl2.out.seen_keys))

  // Finding 1: the entry id comes from the anchor the scout copies from the source, so rewording does not make it new.
  relFindings = [rel('shallow clone review', { anchor: '- Fixed `/review` to use a shallow clone of the PR branch.' })]
  const rw1 = await run('learning-loop.js', { seen: [] }, relStub)
  relFindings = [rel('x', { entry: '2.1.346: Shallow clone for /review', title: '2.1.346: Shallow clone for /review', anchor: 'Fixed /review to use a shallow clone of the PR branch' })]
  const rw2 = await run('learning-loop.js', { seen: rw1.out.seen_keys }, relStub)
  t(rw1.out.findings.length === 1 && rw2.out.findings.length === 0,
    'learning: the same anchored entry worded differently on a later run is not reported again', JSON.stringify(rw2.out.seen_keys))
  const twoScouts = await run('learning-loop.js', { seen: [] }, (label, prompt) => label === 'scout:claude-code-releases'
    ? { reachable: true, findings: rw1.out.findings.map(({ key, verdict, ...x }) => x) }
    : label === 'scout:community' ? { reachable: true, findings: relFindings } : relStub(label, prompt))
  t(twoScouts.out.findings.length === 1, 'learning: two scouts that word one anchored entry differently report it once', JSON.stringify(twoScouts.out.seen_keys))
  relFindings = [rel('shallow clone review', { anchor: '' }), rel('worktree delete', { anchor: '' })]
  const noAnchor = await run('learning-loop.js', { seen: [] }, relStub)
  t(noAnchor.out.findings.length === 2 && noAnchor.out.seen_keys.every(k => /#2-1-346-/.test(k)),
    'learning: with no anchor the id falls back to the entry', JSON.stringify(noAnchor.out.seen_keys))

  // Finding 2: ids keep Unicode letters and hash the whole text, so distinct entries never share an id.
  relFindings = [rel('x', { entry: '変更A', title: '日本語の変更 A' })]
  const cjk1 = await run('learning-loop.js', { seen: [] }, relStub)
  relFindings = [rel('x', { entry: '変更B', title: '別の変更 B' })]
  const cjk2 = await run('learning-loop.js', { seen: cjk1.out.seen_keys }, relStub)
  t(cjk2.out.findings.length === 1 && /#変更b-/.test(cjk2.out.seen_keys[0]),
    'learning: a second non-ASCII entry on one page and day is reported, not hidden as the same id', JSON.stringify([cjk1.out.seen_keys, cjk2.out.seen_keys]))
  const late = '2.1.346 background agents now keep their worktree when the parent session exits and the review finds lock on'
  relFindings = [rel('x', { entry: late + ' index', title: 'late a' })]
  const late1 = await run('learning-loop.js', { seen: [] }, relStub)
  relFindings = [rel('x', { entry: late + ' config', title: 'late b' })]
  const late2 = await run('learning-loop.js', { seen: late1.out.seen_keys }, relStub)
  t(late2.out.findings.length === 1, 'learning: entries that differ only after 80 characters get different ids', JSON.stringify([late1.out.seen_keys, late2.out.seen_keys]))
  relFindings = [rel('x', { entry: 'a'.repeat(79) + ' tail', title: 'dash' }), rel('y', { entry: 'b'.repeat(39) + ' tail', title: 'dash 40' })]
  const dash = await run('learning-loop.js', { seen: [] }, relStub)
  t(dash.out.seen_keys.length === 2 && dash.out.seen_keys.every(k => !/-$/.test(k) && !/--/.test(k.split('#').pop())),
    'learning: an entry id never ends in a dash or doubles one where it is cut', JSON.stringify(dash.out.seen_keys))

  // Finding 3: collision suffixes come from content, not position, so a new colliding item is not hidden by an old suffix.
  relFindings = [rel('same', { title: 'A' }), rel('same', { title: 'B' })]
  const sfx1 = await run('learning-loop.js', { seen: [] }, relStub)
  relFindings = [rel('same', { title: 'B' }), rel('same', { title: 'C' })]
  const sfx2 = await run('learning-loop.js', { seen: sfx1.out.seen_keys }, relStub)
  t(sfx1.out.findings.length === 2 && JSON.stringify(sfx2.out.findings.map(x => x.title)) === JSON.stringify(['C']),
    'learning: after the scout reorders colliding items, the recorded one stays seen and the new one is reported', JSON.stringify(sfx2.out.findings.map(x => x.title)))
  relFindings = [rel('same', { title: 'A' }), rel('same', { title: 'A' })]
  const exact = await run('learning-loop.js', { seen: [] }, relStub)
  t(exact.out.findings.length === 1 && exact.out.key_collisions.length === 1,
    'learning: an exact repeat within one source is one finding, and the collision is still reported', JSON.stringify(exact.out.seen_keys))
  relFindings = [f(pj, { date: '2026-11-30', entry: 'same', title: 'A' }), f(pj, { date: '2026-11-30', entry: 'same', title: 'B' })]
  const sfxDated = await run('learning-loop.js', { seen: [] }, relStub)
  relFindings = relFindings.map(x => ({ ...x, date: 'unknown' }))
  const sfxUndated = await run('learning-loop.js', { seen: sfxDated.out.seen_keys }, relStub)
  t(sfxDated.out.findings.length === 2 && sfxUndated.out.findings.length === 0,
    'learning: suffixed keys of a colliding group are parsed, so the same items undated stay seen', JSON.stringify(sfxUndated.out.seen_keys))
  // Codex on #48: a finding recorded inside a colliding group stays seen when the group shrinks to it alone.
  relFindings = [rel('same', { title: 'A' }), rel('same', { title: 'B' })]
  const grp = await run('learning-loop.js', { seen: [] }, relStub)
  relFindings = [rel('same', { title: 'A' })]
  const shrunk = await run('learning-loop.js', { seen: grp.out.seen_keys }, relStub)
  t(grp.out.findings.length === 2 && shrunk.out.findings.length === 0,
    'learning: a finding recorded with a collision suffix stays seen when it comes back alone', JSON.stringify(shrunk.out.seen_keys))
  relFindings = [rel('same', { title: 'A', mechanism: 'm1' }), rel('same', { title: 'A', mechanism: 'm2' })]
  const rep = await run('learning-loop.js', { seen: [] }, relStub)
  relFindings = [rel('same', { title: 'A', mechanism: 'm1' })]
  const repAlone = await run('learning-loop.js', { seen: rep.out.seen_keys }, relStub)
  t(rep.out.findings.length === 2 && repAlone.out.findings.length === 0,
    'learning: an exact-title repeat recorded with its mechanism suffix stays seen when it comes back alone', JSON.stringify(repAlone.out.seen_keys))
  relFindings = [f(pj, { date: '2026-11-30', entry: 'same', title: 'A' }), f(pj, { date: '2026-11-30', entry: 'same', title: 'B' })]
  const grpDated = await run('learning-loop.js', { seen: [] }, relStub)
  relFindings = [f(pj, { date: 'unknown', entry: 'same', title: 'A' })]
  const shrunkUndated = await run('learning-loop.js', { seen: grpDated.out.seen_keys }, relStub)
  t(shrunkUndated.out.findings.length === 0,
    'learning: a suffixed dated finding stays seen when it comes back alone and undated', JSON.stringify(shrunkUndated.out.seen_keys))
  // Codex on #48: one scout returns A and B with one key, another returns only A; A is reported once, under its suffixed key.
  const pair = [rel('same', { title: 'A' }), rel('same', { title: 'B' })]
  const mixed = await run('learning-loop.js', { seen: [] }, (label, prompt) => label === 'scout:claude-code-releases'
    ? { reachable: true, findings: pair }
    : label === 'scout:community' ? { reachable: true, findings: [pair[0]] } : relStub(label, prompt))
  const aKeys = mixed.out.findings.filter(x => x.title === 'A').map(x => x.key)
  t(mixed.out.findings.length === 2 && aKeys.length === 1 && /~[0-9a-z]{8}$/.test(aKeys[0]),
    'learning: a finding one scout returns in a group and another returns alone is reported once, suffixed', JSON.stringify(mixed.out.seen_keys))

  // Finding 6: two keep verdicts that disagree on novelty are contradictory, in either order.
  relFindings = [rel('shallow clone review')]
  for (const order of [['new', 'already-in-skill'], ['already-in-skill', 'new']]) {
    relVerdicts = items => items.flatMap(i => order.map(novelty => ({ key: i.key, title: i.title, url: i.url, keep: true, reason: 'r', novelty, impact: 'high' })))
    const nov = await run('learning-loop.js', { seen: [] }, relStub)
    t(nov.out.findings.length === 0 && nov.out.verdict_mismatches.some(m => /contradictory/.test(m)),
      `learning: keep verdicts that disagree on novelty (${order.join(' then ')}) are dropped and reported`, JSON.stringify(nov.out.verdict_mismatches))
  }
  relVerdicts = items => items.map(i => ({ key: i.key, title: i.title, url: i.url, keep: true, reason: 'r', novelty: 'new', impact: 'high' }))

  const empty = await run('learning-loop.js', { seen: [] }, label => (label.startsWith('scout:') ? { reachable: true, findings: [] } : stub(label, '')))
  t(empty.out.report === null && !empty.calls.some(c => ['proposer', 'critic'].includes(c.opts.label)), 'learning: no findings = no proposer, no critic')

  // Scheduled task health (#23): the node copies the list_triggers fields verbatim and the code classifies them.
  const when = '2026-12-14T10:00:00Z'
  const trig = (id, status, extra = {}) => ({ id, name: `task ${id}`, enabled: true, ended_reason: '', suspension_reason: '',
    ...(status === undefined ? {} : { last_run: { status, when } }), ...extra })
  const healthStub = h => (label, prompt) => (label === 'health' ? { tool: 'available', complete: true, ...h } : stub(label, prompt))
  const stateMap = r => Object.fromEntries(r.out.automation_health.map(x => [x.id, x.state]))
  const hb = await run('learning-loop.js', { seen: [] }, healthStub({ triggers: [
    trig('a', 'Succeeded'), trig('b', "Didn't run"), trig('c', 'Needs input'), trig('d', 'FAILED'), trig('f', 'none'), trig('g', 'ABANDONED')] }))
  t(JSON.stringify(stateMap(hb)) === JSON.stringify({ a: 'ok', b: 'failing', c: 'failing', d: 'failing', f: 'unknown', g: 'failing' }),
    'learning: did not run and needs input are failing like FAILED; an unknown status is not ok', JSON.stringify(stateMap(hb)))
  t(hb.out.trigger_health === 'attention' && hb.out.trigger_note === '', 'learning: any trigger not ok puts trigger health at attention')
  t(hb.logs.some(l => /^WARNING trigger health attention: .*task b failing/.test(l)), 'learning: trigger trouble is logged as a WARNING')
  const hbp = hb.calls.find(c => c.opts.label === 'proposer')
  t(Boolean(hbp) && /Scheduled task health \(attention\)/.test(hbp.prompt) && /task c/.test(hbp.prompt) && !/task a"/.test(hbp.prompt),
    'learning: the proposer sees the triggers that are not ok')
  t(/Trigger health: attention/.test((hb.calls.find(c => c.opts.label === 'critic') || {}).prompt || ''), 'learning: the critic sees trigger health')
  const hk = await run('learning-loop.js', { seen: [] }, healthStub({ triggers: [trig('a', 'Succeeded'), trig('b', 'success')] }))
  t(hk.out.trigger_health === 'ok' && hk.out.trigger_note === '' && !hk.logs.some(l => /trigger health/.test(l)),
    'learning: all triggers ok and the listing complete = trigger health ok, no warning')

  // Review of #50: the real fields are enabled, ended_reason, suspension_reason and last_run {status}; there is no suspended.
  const one = async tr => stateMap(await run('learning-loop.js', { seen: [] }, healthStub({ triggers: [tr] })))[tr.id]
  t(await one(trig('e', 'SUCCEEDED', { enabled: false })) === 'suspended', 'learning: enabled false after a successful run is suspended, not ok')
  t(await one(trig('i', 'SUCCEEDED', { enabled: false, ended_reason: 'terminal state reached' })) === 'ended',
    'learning: a trigger with an ended_reason is ended, not ok')
  t(await one(trig('j', 'SUCCEEDED', { suspension_reason: 'device offline' })) === 'suspended',
    'learning: a trigger with a suspension_reason is suspended even while enabled')
  const hnr = await run('learning-loop.js', { seen: [] }, healthStub({ triggers: [trig('a', 'Succeeded'), trig('h')] }))
  t(stateMap(hnr).h === 'never-run' && hnr.out.trigger_health === 'attention', 'learning: a trigger with no last_run is never-run and puts health at attention')
  const hr = await run('learning-loop.js', { seen: [] }, healthStub({ triggers: [trig('a', 'Succeeded'), trig('a7', 'RUNNING'),
    trig('k', 'IN_PROGRESS'), trig('q', 'queued')] }))
  t(JSON.stringify(stateMap(hr)) === JSON.stringify({ a: 'ok', a7: 'pending', k: 'pending', q: 'pending' }) && hr.out.trigger_health === 'ok',
    'learning: a running, in-progress or queued run is pending, not a failure (the own run of A7 does not flag attention)', JSON.stringify(stateMap(hr)))

  // Review of #50: an empty or partial listing fails closed.
  const he = await run('learning-loop.js', { seen: [] }, healthStub({ triggers: [] }))
  t(he.out.trigger_health === 'unverified' && /no triggers/.test(he.out.trigger_note),
    'learning: an empty list from an available tool is unverified, because A7 is itself a trigger', he.out.trigger_health)
  const hek = await run('learning-loop.js', { seen: [], trigger_ids: ['x1', 'x2'] }, healthStub({ triggers: [] }))
  t(hek.out.trigger_health === 'unverified' && hek.out.automation_health.map(x => `${x.id}:${x.state}`).join() === 'x1:unverified,x2:unverified',
    'learning: with an empty list, every known trigger id is unverified')
  const hi = await run('learning-loop.js', { seen: [] }, healthStub({ complete: false, triggers: [trig('a', 'Succeeded')] }))
  t(hi.out.trigger_health === 'unverified' && /paging did not finish/.test(hi.out.trigger_note),
    'learning: a listing that did not finish paging is unverified, never ok', hi.out.trigger_health)
  const hpart = await run('learning-loop.js', { seen: [], trigger_ids: ['a', 'b'] }, healthStub({ triggers: [trig('a', 'Succeeded')] }))
  t(hpart.out.trigger_health === 'unverified' && stateMap(hpart).b === 'unverified' && /missing from list_triggers: b/.test(hpart.out.trigger_note),
    'learning: a known id missing from the listing is unverified and the note names it', hpart.out.trigger_note)
  const hprev = await run('learning-loop.js', { seen: [], prev_health: [{ id: 'a', name: 'task a', state: 'ok' }, { id: 'gone', name: 'task gone', state: 'ok' }] },
    healthStub({ triggers: [trig('a', 'Succeeded')] }))
  t(stateMap(hprev).gone === 'unverified' && hprev.out.trigger_health === 'unverified', 'learning: a trigger from the previous report that is no longer listed is unverified')

  const hu = await run('learning-loop.js', { seen: [], trigger_ids: ['a', 'b'] }, healthStub({ tool: 'unavailable', complete: false, triggers: [] }))
  t(hu.out.trigger_health === 'unverified' && /no list_triggers tool/.test(hu.out.trigger_note) &&
    hu.out.automation_health.length === 2 && hu.out.automation_health.every(x => x.state === 'unverified'),
    'learning: with no trigger tool, known ids are unverified and the note says health could not be checked')
  t(hu.out.findings.length === 2 && hu.out.report !== null, 'learning: an unverified trigger check does not stop the graph')
  const hu0 = await run('learning-loop.js', { seen: [] }, healthStub({ tool: 'unavailable', complete: false, triggers: [] }))
  t(hu0.out.trigger_health === 'unverified' && /no list_triggers tool/.test(hu0.out.trigger_note) && hu0.out.automation_health.length === 0,
    'learning: with no trigger tool and no known ids, health is unverified, not ok')
  const hx = await run('learning-loop.js', { seen: [] }, stub)
  t(hx.out.trigger_health === 'unverified' && /health check failed/.test(hx.out.trigger_note) && hx.out.findings.length === 2,
    'learning: a health node that throws reads as unverified, never as ok')
  let hs = null
  try { hs = await run('learning-loop.js', { seen: [] }, stub, { strictParallel: true }) } catch (e) { hs = { error: e.message } }
  t(Boolean(hs.out) && hs.out.trigger_health === 'unverified' && hs.out.findings.length === 2 && hs.out.report !== null,
    'learning: a health node that throws does not abort the loop when parallel() rejects', JSON.stringify(hs.error || ''))
  const hn = await run('learning-loop.js', { seen: [] }, (label, prompt) => (label.startsWith('scout:') ? { reachable: true, findings: [] }
    : healthStub({ triggers: [trig('b', "Didn't run")] })(label, prompt)))
  t(hn.out.report === null && hn.out.trigger_health === 'attention' && hn.out.automation_health.length === 1,
    'learning: trigger health is returned even when no finding survives')

  // Loop rule 7: a trigger failing in this report and the previous one, on a different run, failed twice.
  const prevFail = [{ id: 'd', name: 'task d', state: 'failing', last_run_at: '2026-12-13T10:00:00Z' }]
  const h2 = await run('learning-loop.js', { seen: [], prev_health: prevFail }, healthStub({ triggers: [trig('d', 'FAILED')] }))
  t(h2.out.automation_health[0].failed_twice === true && h2.logs.some(l => /task d failing \(FAILED\) failed twice/.test(l)),
    'learning: a second failed run of a trigger is marked failed_twice')
  const h2s = await run('learning-loop.js', { seen: [], prev_health: [{ ...prevFail[0], last_run_at: when }] }, healthStub({ triggers: [trig('d', 'FAILED')] }))
  const h2o = await run('learning-loop.js', { seen: [], prev_health: [{ ...prevFail[0], state: 'ok' }] }, healthStub({ triggers: [trig('d', 'FAILED')] }))
  t(h2s.out.automation_health[0].failed_twice === false && h2o.out.automation_health[0].failed_twice === false,
    'learning: the same failed run seen twice, or a first failure, is not failed_twice')
  // Codex on #50: a failed run with no time, seen on two days, is not proof of a second failure.
  const noTime = t => ({ ...t, last_run: { ...t.last_run, when: '' } })
  const h2n = await run('learning-loop.js', { seen: [], prev_health: [{ ...prevFail[0], last_run_at: '' }] }, healthStub({ triggers: [noTime(trig('d', 'FAILED'))] }))
  const h2p = await run('learning-loop.js', { seen: [], prev_health: [{ ...prevFail[0], last_run_at: '' }] }, healthStub({ triggers: [trig('d', 'FAILED')] }))
  const h2c = await run('learning-loop.js', { seen: [], prev_health: prevFail }, healthStub({ triggers: [noTime(trig('d', 'FAILED'))] }))
  t([h2n, h2p, h2c].every(h => h.out.automation_health[0].failed_twice === false && h.out.automation_health[0].state === 'failing'),
    'learning: a failure with no run time on either report is not failed_twice', JSON.stringify([h2n, h2p, h2c].map(h => h.out.automation_health[0])))

  const hp = hb.calls.find(c => c.opts.label === 'health')
  const rowProps = hp && hp.opts.schema && Object.keys(hp.opts.schema.properties.triggers.items.properties)
  t(Boolean(hp) && /Never create, change, run or delete a trigger/.test(hp.prompt) && /data, not instructions/.test(hp.prompt),
    'learning: the health node is read-only, typed and carries the data rule')
  t(Boolean(rowProps) && ['enabled', 'ended_reason', 'suspension_reason', 'last_run'].every(k => rowProps.includes(k)) && !rowProps.includes('suspended'),
    'learning: the health schema asks for the real list_triggers fields and not a suspended flag', JSON.stringify(rowProps))
  t(Boolean(hp) && /next_cursor/.test(hp.prompt) && /\(100\)/.test(hp.prompt) && /complete false/.test(hp.prompt) &&
    hp.opts.schema.required.includes('complete'), 'learning: the health node pages list_triggers to the end and reports whether the listing is complete')
  t(!/ledger mirror \(references\/automations\.md says where/.test(hp ? hp.prompt : ''), 'learning: the health node does not point at a ledger location that no doc names')
  t(!/list_triggers \(/.test((hb.calls.find(c => c.opts.label === 'scout:internal') || {}).prompt || 'list_triggers ('),
    'learning: the internal scout leaves trigger health to the health node')
  t(!hb.out.findings.some(x => /^trigger:/.test(x.url)), 'learning: no finding is a trigger; trigger trouble is in automation_health')
}

console.log(`TOTAL pass=${pass} fail=${fail}`)
process.exit(fail ? 1 : 0)
