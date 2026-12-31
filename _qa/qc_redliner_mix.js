/* The same contract in other clothes must give the same redlines. Every run takes a new seed: node _qa/qc_redliner_mix.js [seed] [rounds]
   For each test contract in _qa/redliner it changes the party names, the title style, the numbering, the signatures and the exhibit, and compares the points found
   with the plain version. A difference is a bug in how the redliner reads contracts. Also checks what must hold for every contract: no text outside the body,
   no broken wording, no comment without a change, and that a second pass over our own redline finds nothing new. */
const fs = require('fs'), C = require('../verbatra-redline-core.js'), RL = require('../verbatra-redline-rules.js');
let seed = +process.argv[2] || Math.floor(Date.now() / 3600000), N = +process.argv[3] || 6; const first = seed; let bad = 0, runs = 0; const seen = {};
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }, pick = a => a[Math.floor(rnd() * a.length)];
const fail = (what, more) => { bad++; const k = what.replace(/ \[.*/, ''); if ((seen[k] = (seen[k] || 0) + 1) < 3) console.log('FAIL', what, String(more || '').slice(0, 420)); };
const NAMES = ['Lumora', 'Trivexa', 'Oakfern', 'Zelcrest', 'Marivo', 'Pinehollow', 'Quantrel', 'Sundrift', 'Belavista', 'Corvane', 'Hexley', 'Nimbara', 'Rovanta', 'Tamarin Foods', 'Blue Kite', 'Ardent Labs'];
const paras = (lines, num) => lines.map((l, i) => ({ i, text: l.text, style: l.style || '', num: !!(num && l.num) }));
function look(P, type, role, names, o) { const d = C.detect(P), sides = RL.types[type].sides.map(x => x[0]), opp = sides.find(x => x !== role);
  const me = names ? names[role] : d.roles[role], th = names ? names[opp] : d.roles[opp]; return { d, me, th, r: me && th ? C.analyze(P, Object.assign({ type, role, me: [me], them: [th], level: 2, law: 'keep', country: 'india' }, o || {})) : null }; }
const key = r => r.changes.filter(c => !c.off).map(c => c.rule + (c.kind === 'new' ? '+' : '')).sort().join(' ');
const files = fs.readdirSync(__dirname + '/redliner').filter(f => /\.txt$/.test(f));
files.forEach(f => {
  const src = fs.readFileSync(__dirname + '/redliner/' + f, 'utf8').trim().split('\n'), P0 = paras(src.map(text => ({ text }))), d0 = C.detect(P0), type = d0.type;
  RL.types[type].sides.forEach(([role]) => {
    const base = look(P0, type, role); if (!base.r) return fail(f + ' ' + role + ': a party has no name', JSON.stringify(d0.roles)); const want = key(base.r);
    /* our own redline, read again, gives nothing new */
    const t = P0.map(p => p.text), add = {}; base.r.edits.forEach(e => { if (e.after !== undefined) (add[e.after] = add[e.after] || []).push(...e.paras.map(p => p.text.replace(/\*\*/g, ''))); else t[e.p] = e.remove ? '' : e.text === undefined ? t[e.p] : e.text; });
    const T2 = []; t.forEach((x, i) => { T2.push({ text: x }); (add[i] || []).forEach(y => T2.push({ text: y })); }); const again = key(look(paras(T2), type, role, { [role]: base.me, [RL.types[type].sides.map(x => x[0]).find(x => x !== role)]: base.th }).r);
    if (again) fail(f + ' ' + role + ': our own wording is changed again', again);
    for (let k = 0; k < N; k++) { runs++;
      const tag = [], sides = RL.types[type].sides.map(x => x[0]), opp = sides.find(x => x !== role); let L = src.slice(), names = { [role]: base.me, [opp]: base.th };
      const swap = (a, b) => { const e = a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); L = L.map(x => x.replace(new RegExp('\\b' + e + '\\b', 'g'), b).replace(new RegExp('\\b' + e.toUpperCase() + '\\b', 'g'), b.toUpperCase())); };
      /* other brand names, for parties that already go by a brand name */
      [role, opp].forEach(s => { if (!Object.values(RL.lex).some(r => r.test(names[s])) && names[s] !== 'you') { let b; do b = pick(NAMES); while (Object.values(names).includes(b)); swap(names[s], b); names[s] = b; tag.push(b); } });
      /* title style */
      const st = pick(['keep', 'colon', 'dash', 'heading']); let rows = L.map(text => ({ text }));
      if (st !== 'keep') { rows = [].concat.apply([], rows.map((x, i) => { const m = i > 1 && /^(\d{1,2}(?:\.\d{1,2})?\.?\s+)([A-Z][A-Za-z ,/&-]{2,40})\. (?=[A-Z\u201C])(.*)$/.exec(x.text); if (!m || m[2].split(' ').length > 5) return [x];
        if (st === 'colon') return [{ text: m[1] + m[2] + ': ' + m[3] }]; if (st === 'dash') return [{ text: m[1] + m[2] + '. ' + m[3] }]; if (/\.\d/.test(m[1])) return [x]; return [{ text: m[1] + m[2].toUpperCase() }, { text: m[3] }]; })); tag.push('title:' + st); }
      /* automatic numbering in place of typed numbers; not when clauses refer to each other */
      let auto = false; if (rnd() < .4 && !rows.some(x => /\b(?:clause|section)s? \d/i.test(x.text))) { auto = true; rows = rows.map(x => { const m = /^\d{1,2}(?:\.\d{1,2})?\.?\s+/.exec(x.text); return m ? { text: x.text.slice(m[0].length), num: true } : x; }); tag.push('auto numbers'); }
      /* empty lines, then signatures and an exhibit if there are none */
      if (rnd() < .4) { rows = [].concat.apply([], rows.map(x => [x, { text: '' }])); tag.push('empty lines'); }
      const SIGN = /^(?:in witness|signed|accepted and agreed|please sign|signature)/i; let at = rows.findIndex((x, i) => i > 4 && SIGN.test(x.text)); if (at < 0) { rows.push(...pick([['IN WITNESS WHEREOF the parties have signed this document.', 'Signature:', 'Name:'], ['Accepted and Agreed:', 'Signature:', 'Print Name:', 'Date:'], ['Signed for and on behalf of the parties', 'By:', 'Title:']]).map(text => ({ text }))); at = rows.findIndex((x, i) => i > 4 && SIGN.test(x.text)); tag.push('signatures'); }
      if (rnd() < .5) { rows.push(...pick([['EXHIBIT A', 'ORDER FORM', 'Name of the product:'], ['SCHEDULE 1', 'Contact persons'], ['ANNEXURE A', 'Rates']]).map(text => ({ text }))); tag.push('exhibit'); }
      const P = paras(rows, true), label = f + ' ' + role + ' [' + tag.join(', ') + ']', d = C.detect(P);
      if (d.type !== type) { fail(f + ': read as ' + d.type + ' and not ' + type + ' [' + tag + ']'); continue; }
      if (d.roles[role] !== names[role] || d.roles[opp] !== names[opp]) { fail(f + ': wrong party name [' + tag + ']', JSON.stringify(d.roles) + ' expected ' + JSON.stringify(names)); continue; }
      const x = look(P, type, role).r, got = key(x), all = JSON.stringify(x.edits); if (got !== want) { const a = want.split(' '), b = got.split(' '); fail(f + ' ' + role + ': other points found [' + tag.join(', ') + ']', 'lost: ' + a.filter(y => !b.includes(y)) + ' | new: ' + b.filter(y => !a.includes(y)) + ' | count ' + a.length + ' to ' + b.length); }
      if (x.edits.some(e => (e.after === undefined ? e.p : e.after) >= at)) fail(label + ': text at or after the signatures');
      if (/undefined|NaN|\{(?:me|them|Me|Them|pct|years)\}|\bthe the\b|\s{2,}[a-z]|\.\.(?!\.)|\byou (?:resigns|creates|is|has|does)\b/.test(all.replace(/\\n/g, ' '))) fail(label + ': broken wording', (all.match(/.{40}(?:undefined|NaN|\bthe the\b|\.\.(?!\.)).{20}/) || [''])[0]);
      if (x.edits.some(e => e.comment && e.text === undefined && !e.remove && !e.paras)) fail(label + ': a comment without a tracked change');
    }
  });
});
console.log(bad ? 'REDLINER MIX: ' + bad + ' FAILED (seed ' + first + ', ' + runs + ' contracts)' : 'REDLINER MIX: ALL PASSED (seed ' + first + ', ' + runs + ' contracts)'); process.exit(bad ? 1 : 0);
