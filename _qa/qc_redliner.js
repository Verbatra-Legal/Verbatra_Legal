/* Contract Negotiator and Redliner rules (verbatra-redline-core.js + -rules.js). The practice grader marks the redliner's own work on 300 generated
   contracts (same standard as students), fair contracts must stay untouched, and house rules hold for all text. Run: node _qa/qc_redliner.js */
const C = require('../verbatra-redline-core.js'), RL = require('../verbatra-redline-rules.js'), B = require('../verbatra-practice-bank.js'), G = require('../verbatra-practice-engine.js'), fs = require('fs');
let bad = 0; const ok = (n, c, x) => { if (!c) { bad++; console.log('FAIL', n, x === undefined ? '' : x); } };
const map = { 'nda-recipient-01': ['nda', 'recv', 'disc', 95], 'msa-customer-01': ['msa', 'buy', 'sell', 78], 'consultancy-consultant-01': ['msa', 'sell', 'buy', 70] };
for (const t in map) { const [ty, me, th, min] = map[t], sc = []; let clean = 0;
  for (let s = 1; s <= 100; s++) { const x = B.build(t, s * 7919), P = [x.doc, x.parties].concat(x.clauses.map(c => c.title + '. ' + c.text)).map((t, i) => ({ i, text: t, style: '', num: i > 1 })), d = C.detect(P);
    if (d.type !== ty || !d.roles[me] || !d.roles[th]) { ok(t + ' recognised', false, d.type); continue; }
    const a = C.analyze(P, { type: ty, role: me, me: [d.roles[me]], them: [d.roles[th]], level: 3, law: 'india', city: 'Mumbai', nums: { capAmount: ty === 'nda' ? 5e6 : 0 } }), cl = {}, add = { text: '', comment: '' };
    x.clauses.forEach(c => cl[c.id] = { state: 'accept' });
    a.edits.forEach(e => { if (e.after !== undefined) { add.text += ' ' + e.paras.map(p => p.text).join(' '); add.comment += ' ' + e.comment; return; } const c = x.clauses[e.p - 2]; cl[c.id] = { state: e.text === undefined && !e.remove ? 'flag' : 'redline', text: e.remove ? '' : e.text === undefined ? c.text : e.text.slice(c.title.length + 2), comment: e.comment || '' }; if (!c.issue && !a.changes.some(z => z.p === e.p && z.rule === 'price')) clean++; });
    sc.push(G.grade(x, { level: 'senior', clauses: cl, added: add }).score); }
  const lo = Math.min(...sc); console.log('  ', t, 'average', (sc.reduce((a, b) => a + b, 0) / sc.length).toFixed(1), 'lowest', lo, 'clean clauses changed', clean); ok(t + ' lowest score', lo >= min, lo); ok(t + ' clean clauses untouched', clean === 0, clean); }
const load = f => fs.readFileSync(__dirname + '/redliner/' + f + '.txt', 'utf8').trim().split('\n').map((t, i) => ({ i, text: t, style: '', num: false }));
const run = (f, role, o) => { const P = load(f), d = C.detect(P), opp = { recv: 'disc', disc: 'recv', buy: 'sell', sell: 'buy' }[role]; return C.analyze(P, Object.assign({ type: d.type, role, me: [d.roles[role]], them: [d.roles[opp]], level: 2, law: 'keep' }, o)); };
const has = (f, role, want, o) => { const r = run(f, role, o).changes.filter(c => !c.off).map(c => c.rule); want.split(' ').forEach(w => ok(f + ' ' + role + ' finds ' + w, r.includes(w), r.join(' '))); };
has('nda_us_oneway', 'recv', 'compete indemnity def use m-legal term arb return injunct assign'); has('msa_vendor', 'buy', 'ipown data cap subcon price suspend warranty indem terminate exitfee arb amend accept refund interest conf1 indirect renew m-exit publicity');
has('msa_client', 'sell', 'unlimited ms-compete personal s-scope s-withhold s-pwp s-pay s-ip s-warr s-ld indem terminate lockin law m-conf', { law: 'india' });
[['nda_fair_mutual', 'recv'], ['msa_fair', 'buy'], ['msa_fair', 'sell']].forEach(([f, r]) => [1, 2, 3].forEach(l => ok(f + ' ' + r + ' untouched at level ' + l, run(f, r, { level: l }).changes.length === 0)));
let r = run('nda_us_oneway', 'recv'), id = r.changes[0].id; ok('a switched-off change is left out', run('nda_us_oneway', 'recv', { skip: { [id]: true } }).edits.length === r.edits.length - 1); ok('same input, same result', JSON.stringify(r) === JSON.stringify(run('nda_us_oneway', 'recv')));
r.changes.forEach(c => ok('user-only text stays out of the file: ' + c.rule, !r.edits.some(e => (e.comment || '').includes(c.title) || (e.comment || '').includes(c.risk))));
ok('foreign contract does not cite Indian law', !JSON.stringify(run('msa_client', 'sell', { law: 'keep' }).edits).includes('Indian Contract Act'));
const ids = RL.rules.map(x => x.id); ok('rule ids unique', new Set(ids).size === ids.length, ids.filter((x, i) => ids.indexOf(x) !== i));
RL.rules.forEach(x => ['risk', 'say'].forEach(k => { const v = typeof x[k] === 'function' ? x[k]({ india: true }) : x[k]; ok(x.id + ' ' + k, v && v.length > 15 && !/\u2014|for free/.test(v), v); }));
console.log(bad ? 'REDLINER RULES: ' + bad + ' FAILED' : 'REDLINER RULES: ALL PASSED (' + ids.length + ' rules)'); process.exit(bad ? 1 : 0);
