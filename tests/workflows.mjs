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
  const refutes = { 1: { refuted: false, status: 'supported', evidence: 'ok' }, 2: { refuted: false, status: 'supported', evidence: 'ok' },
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
  t(out.actions.find(a => a.pr === 1 && a.kind === 'merge-candidate').head_sha === 'sha1', 'sweep: merge-candidate carries the audited head')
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
  const rf2 = { 10: { refuted: false, status: 'supported', evidence: 'ok' }, 11: { refuted: false, status: 'supported', evidence: 'ok' },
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
    : label === 'refute:#21' ? { refuted: false, status: 'supported', evidence: 'ok' } : label === 'refute:#22' ? null : 'none')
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
      return { verdicts: items.map(i => ({ ...verdict(i.url), key: i.key })) }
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
      return { verdicts: items.map(i => ({ key: i.key, url: i.url, keep: i.date !== '2026-12-01', reason: 'r', novelty: 'new', impact: 'high' })) }
    }
    return stub(label, prompt)
  }
  const m1 = await run('learning-loop.js', { seen: [cl + '@2026-11-25', cl + '#old'] }, clStub)
  t(m1.out.findings.length === 1 && m1.out.findings[0].date === '2026-12-02',
    'learning: at a changelog URL only the new dated entry is reported; the seen entry and a legacy plain URL stay seen')
  t(JSON.stringify(m1.out.seen_keys) === JSON.stringify([cl + '@2026-12-02']), 'learning: the graph returns url@date keys to record')
  const m2 = await run('learning-loop.js', { seen: [cl + '@2026-12-02', cl + '@2026-11-25', cl + '#old'] }, clStub)
  t(m2.out.findings.length === 0, 'learning: the same dated entry is not reported twice')
  // Review round 6: verdicts are matched by key, so a rejected entry at a confirmed URL stays rejected.
  clScout.findings.push(f(cl, { date: '2026-12-01' }))
  const m3 = await run('learning-loop.js', { seen: [] }, clStub)
  const m3dates = m3.out.findings.filter(x => x.url === cl).map(x => x.date).sort()
  t(!m3dates.includes('2026-12-01') && m3dates.includes('2026-12-02'), 'learning: a rejected entry at a confirmed URL is not reported', JSON.stringify(m3dates))
  clScout.findings.pop()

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
