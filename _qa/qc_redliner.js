/* Contract Negotiator and Redliner rules (verbatra-redline-core.js + -rules.js). The practice grader marks the redliner's own work on 300 generated
   contracts (same standard as students), fair contracts must stay untouched, and house rules hold for all text. Run: node _qa/qc_redliner.js */
const C = require('../verbatra-redline-core.js'), RL = require('../verbatra-redline-rules.js'), B = require('../verbatra-practice-bank.js'), G = require('../verbatra-practice-engine.js'), fs = require('fs');
let bad = 0; const ok = (n, c, x) => { if (!c) { bad++; console.log('FAIL', n, x === undefined ? '' : x); } };
const map = { 'nda-recipient-01': ['nda', 'recv', 'disc', 95], 'msa-customer-01': ['msa', 'buy', 'sell', 78], 'consultancy-consultant-01': ['msa', 'sell', 'buy', 70], 'employment-employee-01': ['emp', 'ee', 'er', 72] };
for (const t in map) { const [ty, me, th, min] = map[t], sc = []; let clean = 0;
  for (let s = 1; s <= 100; s++) { const x = B.build(t, s * 7919), P = [x.doc, x.parties].concat(x.clauses.map(c => c.title + '. ' + c.text)).map((t, i) => ({ i, text: t, style: '', num: i > 1 })), d = C.detect(P);
    if (d.type !== ty || !d.roles[me] || !d.roles[th]) { ok(t + ' recognised', false, d.type); continue; }
    const a = C.analyze(P, { type: ty, role: me, me: [d.roles[me]], them: [d.roles[th]], level: 3, law: 'india', city: 'Mumbai', nums: { capAmount: ty === 'nda' ? 5e6 : 0 } }), cl = {}, add = { text: '', comment: '' };
    x.clauses.forEach(c => cl[c.id] = { state: 'accept' });
    a.edits.forEach(e => { if (e.after !== undefined) { add.text += ' ' + e.paras.map(p => p.text).join(' '); add.comment += ' ' + e.comment; return; } const c = x.clauses[e.p - 2]; cl[c.id] = { state: e.text === undefined && !e.remove ? 'flag' : 'redline', text: e.remove ? '' : e.text === undefined ? c.text : e.text.slice(c.title.length + 2), comment: e.comment || '' }; if (!c.issue && !a.changes.some(z => z.p === e.p && z.rule === 'price')) clean++; });
    sc.push(G.grade(x, { level: 'senior', clauses: cl, added: add }).score); }
  const lo = Math.min(...sc); console.log('  ', t, 'average', (sc.reduce((a, b) => a + b, 0) / sc.length).toFixed(1), 'lowest', lo, 'clean clauses changed', clean); ok(t + ' lowest score', lo >= min, lo); ok(t + ' clean clauses untouched', clean === 0, clean); }
const load = f => fs.readFileSync(__dirname + '/redliner/' + f + '.txt', 'utf8').trim().split('\n').map((t, i) => ({ i, text: t, style: '', num: false }));
const run = (f, role, o) => { const P = load(f), d = C.detect(P), opp = RL.types[d.type].sides.map(x => x[0]).find(x => x !== role); return C.analyze(P, Object.assign({ type: d.type, role, me: [d.roles[role]], them: [d.roles[opp]], level: 2, law: 'keep' }, o)); };
const has = (f, role, want, o) => { const r = run(f, role, o).changes.filter(c => !c.off).map(c => c.rule); want.split(' ').forEach(w => ok(f + ' ' + role + ' finds ' + w, r.includes(w), r.join(' '))); };
has('nda_us_oneway', 'recv', 'compete indemnity def use m-legal term arb return injunct assign'); has('msa_vendor', 'buy', 'ipown data cap subcon price suspend warranty indem terminate exitfee arb amend accept refund interest conf1 indirect renew m-exit publicity');
has('msa_client', 'sell', 'unlimited ms-compete personal s-scope s-withhold s-pwp s-pay s-ip s-warr s-ld indem terminate lockin law m-conf', { law: 'india' });
[['nda_fair_mutual', 'recv'], ['msa_fair', 'buy'], ['msa_fair', 'sell'], ['saas_fair', 'buy'], ['saas_fair', 'sell'], ['emp_fair', 'ee'], ['emp_fair', 'er'], ['lease_fair', 'ten'], ['lease_fair', 'own'], ['loan_fair', 'bor'], ['loan_fair', 'len']].forEach(([f, r]) => [1, 2, 3].forEach(l => ok(f + ' ' + r + ' untouched at level ' + l, run(f, r, { level: l }).changes.length === 0)));
let r = run('nda_us_oneway', 'recv'), id = r.changes[0].id; ok('a switched-off change is left out', run('nda_us_oneway', 'recv', { skip: { [id]: true } }).edits.length === r.edits.length - 1); ok('same input, same result', JSON.stringify(r) === JSON.stringify(run('nda_us_oneway', 'recv')));
r.changes.forEach(c => ok('user-only text stays out of the file: ' + c.rule, !r.edits.some(e => (e.comment || '').includes(c.title) || (e.comment || '').includes(c.risk))));
ok('foreign contract does not cite Indian law', !JSON.stringify(run('msa_client', 'sell', { law: 'keep' }).edits).includes('Indian Contract Act'));
has('saas_vendor', 'buy', 'cap sa-change sa-licence price suspend terminate sa-accel warranty indem refund renew indirect sa-audit publicity sa-sla sa-sec sa-exit sa-infringe m-conf');
has('emp_risky', 'ee', 'e-bond e-compete e-change e-notice e-ip e-final e-liab arb e-probation'); has('lease_risky', 'ten', 't-evict t-rent t-deposit t-lock t-entry t-repair'); has('loan_risky', 'bor', 'b-recall b-cheque b-seize b-rate b-penal b-prepay arb');
has('supply_seller', 'buy', 'cap price g-late g-risk g-accept g-return g-warranty g-min terminate'); has('supply_buyer', 'sell', 'unlimited gs-cancel s-pay gs-return s-ld gs-title'); has('dist_risky', 'dist', 'di-post di-price price terminate di-claims di-stock di-territory'); has('other_jv', 'b', 'x-penalty ms-compete amend indem terminate lockin arb');
/* Arnav, 31 Dec 2026: a licence restriction is not a non-compete, and no comment without a redline */
ok('SaaS licence restrictions are left alone', !run('saas_vendor', 'buy').changes.some(c => /reverse engineer/.test(c.before)));
const types = { nda: 'nda_us_oneway', msa: 'msa_vendor', msa2: 'msa_client', saas: 'saas_vendor', supply: 'supply_seller', supply2: 'supply_buyer', dist: 'dist_risky', emp: 'emp_risky', lease: 'lease_risky', loan: 'loan_risky', any: 'other_jv' };
for (const k in types) { const f = types[k], P = load(f), d = C.detect(P); ok(f + ' type', d.type === k.replace('2', ''), d.type);
  for (const role of RL.types[d.type].sides.map(x => x[0])) for (const level of [1, 2, 3]) { const a = run(f, role, { level, country: 'india', industry: 'finance' });
    a.changes.forEach(c => ok(f + ' ' + role + ' real redline for ' + c.rule, c.kind !== 'comment' && c.after !== c.before, c.kind));
    a.edits.forEach(e => ok(f + ' ' + role + ' comment only with a tracked change', !e.comment || e.remove || e.paras || (e.text !== undefined && e.text !== P[e.p].text), JSON.stringify(e).slice(0, 200)));
    const done = P.map(x => x.text); a.edits.forEach(e => { if (e.remove) done[e.p] = ''; else if (e.text !== undefined) done[e.p] = e.text; }); a.edits.forEach(e => { if (e.paras) done[e.after] += '\n' + e.paras.map(q => q.text.replace(/\*\*/g, '')).join('\n'); });
    const P2 = done.join('\n').split('\n').filter(Boolean).map((t, i) => ({ i, text: t, style: '', num: false })), opp = RL.types[d.type].sides.map(x => x[0]).find(x => x !== role);
    const again = C.analyze(P2, { type: d.type, role, me: [d.roles[role]], them: [d.roles[opp]], level, law: 'keep', country: 'india', industry: 'finance' }).changes.filter(c => !c.off).map(c => c.rule); ok(f + ' ' + role + ' level ' + level + ': our own wording is not redlined again', !again.length, again.join(' ')); } }
/* countries and industries: every choice in the drop-downs must do something */
Object.keys(RL.countries).forEach(k => { const L = RL.countries[k], P = load('msa_client'), d = C.detect(P.map(p => ({ ...p, text: p.text.replace('the laws of the State of Delaware', L.law) }))); ok('country found from its law: ' + k, d.country === k, d.country);
  const a = run('msa_client', 'sell', { law: 'mine', country: k }).edits.map(e => e.text || '').join(' '); if (k !== 'usa_de') ok('asks for the law of ' + k, a.includes(L.law.replace(/'/g, "'")) || a.includes(L.law.replace(/'/g, '\u2019')), a.slice(0, 80)); });
Object.keys(RL.industries).forEach(k => { const x = RL.industries[k]; ok('industry has checks for both sides: ' + k, x[1].some(y => y[0] === 'buy') && x[1].some(y => y[0] === 'sell')); x[1].forEach(y => ok('industry clause is recognised once added: ' + k + ' ' + y[1], y[5].test(y[4] + '. ' + y[6].replace(/\{me\}/gi, '@me').replace(/\{them\}/gi, '@them'))));
  ['buy', 'sell'].forEach(role => ok('industry adds clauses: ' + k + ' ' + role, run('msa_fair', role, { industry: k, level: 3 }).changes.length > 0)); });
ok('UK contract cites English law, not Indian law', /Makdessi/.test(JSON.stringify(run('supply_buyer', 'sell').edits)) && !/Indian/.test(JSON.stringify(run('supply_buyer', 'sell').edits)));
/* 31 Dec 2026: a real vendor contract that Arnav uploaded. The vendor is known by its brand name, the title is "SaaS Agreement", signatures and an exhibit follow the body. */
{ const P = load('saas_signed'), d = C.detect(P), sign = P.findIndex(x => /^Accepted and Agreed/.test(x.text)); ok('signed: the vendor is found by its own name', d.roles.sell === 'Nimbusly' && d.roles.buy === 'Customer', JSON.stringify(d.roles));
  ['', ...Object.keys(RL.industries)].forEach(k => ['buy', 'sell'].forEach(r => { const x = run('saas_signed', r, { industry: k, level: 3 }); ok('signed: nothing is added after the signatures ' + r + ' ' + k, x.edits.every(e => (e.after === undefined ? e.p : e.after) < sign), JSON.stringify(x.edits.filter(e => e.after >= sign)).slice(0, 200)); }));
  const r = run('saas_signed', 'buy', { industry: 'saas' }), rules = r.changes.map(c => c.rule), all = JSON.stringify(r.edits);
  has('saas_signed', 'buy', 'exitfee refund publicity sa-theft sa-sole sa-exit'); ['ms-compete', 'liab-them', 'suspend', 'sa-change', 'warranty', 'indirect', 'unlimited'].forEach(x => ok('signed: normal wording is left alone, ' + x, !rules.includes(x)));
  ok('signed: the title on the line stays', r.edits.filter(e => e.text && /^\d+\.\d+ [A-Z][A-Za-z ]+: /.test(P[e.p].text)).every(e => e.text.startsWith(P[e.p].text.slice(0, P[e.p].text.indexOf(':') + 1))), all.slice(0, 200));
  ok('signed: new clauses use the vendor name', /Nimbusly shall back up/.test(all) && !/SaaS Agreement shall/.test(all));
  ok('signed: the vendor gets no change that helps the customer', !run('saas_signed', 'sell').changes.some(c => ['liab-them', 's-warr', 'unlimited', 'publicity'].includes(c.rule)), run('saas_signed', 'sell').changes.map(c => c.rule).join()); }
/* Ten full contracts in different styles (31 Dec 2026). who = the two sides; must = found; never = wording that must stay as it is. */
[['x_msa_brands', 'msa', { buy: 'Kestrel', sell: 'Brightloom' }, { buy: '', sell: 'm-dep' }, { buy: '*', sell: 'liab-them s-ld conf1 ms-compete' }],
 ['x_vendor_onesided', 'msa', { buy: 'Company', sell: 'Vendor' }, { sell: 's-pay s-withhold indem terminate lockin ms-compete s-ld liab-them arb amend' }, { buy: 's-pay liab-them m-ip' }],
 ['x_appointment_letter', 'emp', { ee: 'you', er: 'Company' }, { ee: 'e-change e-probation e-compete e-bond' }, { ee: 'e-notice e-ip e-leave' }],
 ['x_leave_licence', 'lease', { ten: 'Licensee', own: 'Licensor' }, { ten: 't-evict t-deposit t-repair t-entry t-lock' }, {}],
 ['x_nda_us_mutual', 'nda', { recv: 'Receiving Party', disc: 'Disclosing Party' }, {}, { recv: '*', disc: '*' }],
 ['x_terms_of_service', 'saas', { buy: 'Customer', sell: 'Fernwick' }, { buy: 'data cap sa-change price warranty indem terminate amend indirect sa-exit' }, { buy: 'sa-sec', sell: 'm-cap' }],
 ['x_purchase', 'supply', { buy: 'Harborview', sell: 'Tessellate' }, { buy: 'g-late price g-accept g-warranty g-risk liab-them' }, { buy: 'm-glate', sell: 'm-cap' }],
 ['x_loan', 'loan', { bor: 'Pebbleworks', len: 'Vantora' }, { bor: 'b-recall b-rate b-prepay b-penal' }, {}],
 ['x_distribution_fr', 'dist', { dist: 'Meridian', prin: 'Aurelle' }, { dist: 'di-post di-price di-territory terminate price' }, { prin: 'publicity' }],
 ['x_consultant', 'msa', { buy: 'Northquay', sell: 'Consultant' }, { sell: 's-ipall ms-compete unlimited s-end conf1' }, { buy: 'conf1 unlimited' }]
].forEach(([f, type, who, must, never]) => { const P = load(f), d = C.detect(P); ok(f + ' type', d.type === type, d.type); Object.keys(who).forEach(k => ok(f + ' name of ' + k, d.roles[k] === who[k], d.roles[k]));
  const stop = P.findIndex((x, i) => i > 4 && /^(?:in witness|signed|accepted and agreed|please sign)/i.test(x.text)), first = P.findIndex(x => /^1\./.test(x.text));
  Object.keys(who).forEach(k => [1, 2, 3].forEach(level => { const x = run(f, k, { level, country: 'india' }), on = x.changes.filter(c => !c.off).map(c => c.rule), all = JSON.stringify(x.edits), n = f + ' ' + k + ' level ' + level;
    ok(n + ': wording is clean', !/undefined|\byou (?:resigns|creates|is|has|does)\b|consent of you\b|[{}]\s*(?:me|them)|\bfees\b.*goods delivered/i.test(all), all.slice(0, 200));
    ok(n + ': every comment sits on a change', x.edits.every(e => !e.comment || e.text !== undefined || e.remove || e.paras));
    ok(n + ': nothing outside the body', x.edits.every(e => { const at = e.after === undefined ? e.p : e.after; return at >= first && (stop < 0 || at < stop); }), all.slice(0, 300));
    if (level === 2) { (must[k] || '').split(' ').filter(Boolean).forEach(w => ok(n + ' finds ' + w, on.includes(w), on.join()));
      if (never[k] === '*') ok(n + ': a fair contract stays as it is', !on.length, on.join()); else (never[k] || '').split(' ').filter(Boolean).forEach(w => ok(n + ' leaves alone ' + w, !on.includes(w), on.join())); } })); });
const ids = RL.rules.map(x => x.id); ok('rule ids unique', new Set(ids).size === ids.length, ids.filter((x, i) => ids.indexOf(x) !== i));
RL.rules.forEach(x => ['risk', 'say'].forEach(k => { const v = typeof x[k] === 'function' ? x[k]({ india: true, role: 'dist' }) : x[k]; ok(x.id + ' ' + k, v && v.length > 15 && !/\u2014|for free/.test(v), v); }));
console.log(bad ? 'REDLINER RULES: ' + bad + ' FAILED' : 'REDLINER RULES: ALL PASSED (' + ids.length + ' rules)'); process.exit(bad ? 1 : 0);
