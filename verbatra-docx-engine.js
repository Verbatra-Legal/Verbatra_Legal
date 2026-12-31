/* Verbatra Word engine: edits a .docx in the browser with REAL tracked changes and comments. Nothing is uploaded.
   Needs JSZip 3.10.1. The original formatting, numbering, tables, headers and earlier tracked changes are kept:
   only the runs that change are split, and they are wrapped in w:ins / w:del.

   var doc = await VBDocx.open(arrayBuffer);
   doc.paragraphs            [{ i, text, style, num, inTable }]  text = what the reader sees with earlier changes accepted
   doc.apply([ { p: 7, text: 'new text', comment: '...' },       change a paragraph (word-level redline)
               { p: 9, remove: true, comment: '...' },            delete a paragraph
               { after: 4, paras: [{ text: '...', like: 3 }], comment: '...' },   insert paragraphs, formatted like paragraph 3
               { p: 2, comment: '...' } ],                        comment only (comments: ['..', '..'] for more than one)
             { author: 'Acme Legal', initials: 'AL', date: '2026-12-31T10:00:00Z' });
   var blob = await doc.save();     // or doc.save('uint8array')

   Paragraph numbers always refer to the file as opened. Call apply() once per open file. QC: _qa/qc_docx.py */
(function (root) {
  'use strict';
  var W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  var XMLNS = 'http://www.w3.org/XML/1998/namespace', CT = 'http://schemas.openxmlformats.org/package/2006/content-types', RL = 'http://schemas.openxmlformats.org/package/2006/relationships';
  var MAX = 15 * 1024 * 1024, MAXXML = 60 * 1024 * 1024;

  function fail(code, msg) { var e = new Error(msg); e.code = code; return e; }
  function is(n, name) { return n && n.nodeType === 1 && n.namespaceURI === W && n.localName === name; }
  function kids(n) { return [].slice.call(n.childNodes); }
  function kid(n, name) { for (var c = n.firstChild; c; c = c.nextSibling) if (is(c, name)) return c; return null; }
  function el(doc, name, attrs) { var e = doc.createElementNS(W, 'w:' + name); Object.keys(attrs || {}).forEach(function (k) { e.setAttributeNS(W, 'w:' + k, attrs[k]); }); return e; }
  function parse(xml, part) {
    var d = new DOMParser().parseFromString(xml, 'application/xml');
    if (d.getElementsByTagName('parsererror').length) throw fail('bad_xml', 'This Word file is damaged (' + part + ').'); return d;
  }
  function serial(d) { var s = new XMLSerializer().serializeToString(d); return (/^<\?xml/.test(s) ? '' : '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n') + s; }
  function insertAfter(node, ref) { ref.parentNode.insertBefore(node, ref.nextSibling); return node; }

  /* ---------- reading a paragraph ---------- */
  var THROUGH = { ins: 1, moveTo: 1, hyperlink: 1, smartTag: 1, sdt: 1, sdtContent: 1, fldSimple: 1, customXml: 1, dir: 1, bdo: 1 };
  function runsOf(p) {                      // runs the reader sees, in order; earlier deletions are skipped
    var out = []; (function walk(n) { kids(n).forEach(function (c) { if (is(c, 'r')) out.push(c); else if (c.nodeType === 1 && c.namespaceURI === W && THROUGH[c.localName]) walk(c); }); })(p); return out;
  }
  function textOfChild(c) {
    if (is(c, 't')) return c.textContent; if (is(c, 'tab')) return '\t'; if (is(c, 'br') || is(c, 'cr')) return '\n'; if (is(c, 'noBreakHyphen')) return '\u2011'; return '';
  }
  function runText(r) { return kids(r).map(textOfChild).join(''); }
  function paraText(p) { return runsOf(p).map(runText).join(''); }

  /* ---------- word diff with exact character positions ---------- */
  function same(a, b) { var f = function (s) { return s.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\u00a0/g, ' ').replace(/\u2011/g, '-').replace(/^ +$/, ' '); }; return f(a) === f(b); }
  function tokens(s) { return s.match(/\s+|[A-Za-z0-9\u00c0-\uffff\u2018\u2019'%]+(?:[.,][0-9]+)*|[^\s]/g) || []; }
  function changes(a, b) {
    var A = tokens(a), B = tokens(b), n = A.length, m = B.length, s = 0, i, j;
    while (s < n && s < m && same(A[s], B[s])) s++;
    var ea = n, eb = m; while (ea > s && eb > s && same(A[ea - 1], B[eb - 1])) { ea--; eb--; }
    var N = ea - s, M = eb - s, ops = [];
    if (N * M > 9e6) { for (i = s; i < ea; i++) ops.push(['-', A[i]]); for (j = s; j < eb; j++) ops.push(['+', B[j]]); }
    else {
      var L = []; for (i = 0; i <= N; i++) L.push(new Uint16Array(M + 1));
      for (i = N - 1; i >= 0; i--) for (j = M - 1; j >= 0; j--) L[i][j] = same(A[s + i], B[s + j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
      i = j = 0;
      while (i < N || j < M) {
        if (i < N && j < M && same(A[s + i], B[s + j])) { ops.push(['=', A[s + i]]); i++; j++; }
        else if (i < N && (j >= M || L[i + 1][j] >= L[i][j + 1])) { ops.push(['-', A[s + i]]); i++; } else { ops.push(['+', B[s + j]]); j++; }
      }
    }
    /* join edits separated only by a space, a comma or one short word: that is how a person redlines */
    var pos = A.slice(0, s).join('').length, out = [], cur = null, k = 0;
    while (k < ops.length) {
      var o = ops[k];
      if (o[0] !== '=') { if (!cur) cur = { start: pos, end: pos, ins: '' }; if (o[0] === '-') { cur.end += o[1].length; pos += o[1].length; } else cur.ins += o[1]; k++; continue; }
      var q = k, gap = ''; while (q < ops.length && ops[q][0] === '=') { gap += ops[q][1]; q++; }
      var words = (gap.match(/\w+/g) || []).length;
      if (cur && q < ops.length && (!words || (words === 1 && gap.trim().length <= 4)) && !/[.;:]/.test(gap)) { cur.end += gap.length; cur.ins += gap; pos += gap.length; }
      else { if (cur) out.push(cur); cur = null; pos += gap.length; }
      k = q;
    }
    if (cur) out.push(cur);
    /* do not strike and retype spaces shared at either end */
    out.forEach(function (c) {
      var d = a.slice(c.start, c.end), x;
      while ((x = d.charAt(0)) && x === c.ins.charAt(0) && /\s/.test(x)) { d = d.slice(1); c.ins = c.ins.slice(1); c.start++; }
      while ((x = d.charAt(d.length - 1)) && x === c.ins.charAt(c.ins.length - 1) && /\s/.test(x)) { d = d.slice(0, -1); c.ins = c.ins.slice(0, -1); c.end--; }
    });
    return out.filter(function (c) { return c.end > c.start || c.ins; });
  }

  /* ---------- the file ---------- */
  function Doc(zip, path, xml) {
    var self = this; this.zip = zip; this.path = path; this.xml = xml; this.applied = false; this.comments = [];
    this.nodes = [].slice.call(xml.getElementsByTagNameNS(W, 'p')).filter(function (p) {   // text boxes are left alone
      for (var n = p.parentNode; n && n.nodeType === 1; n = n.parentNode) { if (n.localName === 'txbxContent' || n.localName === 'AlternateContent') return false; } return true; });
    this.paragraphs = this.nodes.map(function (p, i) {
      var pPr = kid(p, 'pPr'), st = pPr && kid(pPr, 'pStyle'), t = p.parentNode; while (t && t.nodeType === 1 && !is(t, 'tc')) t = t.parentNode;
      return { i: i, text: paraText(p), style: st ? st.getAttributeNS(W, 'val') : '', num: !!(pPr && kid(pPr, 'numPr')), inTable: !!(t && t.nodeType === 1) };
    });
    this.hadChanges = ['ins', 'del', 'moveFrom', 'moveTo'].some(function (n) { return self.xml.getElementsByTagNameNS(W, n).length > 0; });
  }

  Doc.prototype.meta = function () { return { id: String(this.nextId++), author: this.who.author, date: this.who.date }; };

  /* make sure a run boundary exists at character position pos */
  Doc.prototype.split = function (p, pos) {
    var at = 0, runs = runsOf(p);
    for (var i = 0; i < runs.length; i++) {
      var r = runs[i], len = runText(r).length;
      if (pos <= at || pos >= at + len) { at += len; continue; }
      var right = r.cloneNode(false), rPr = kid(r, 'rPr'), off = at, moving = false; if (rPr) right.appendChild(rPr.cloneNode(true));
      kids(r).forEach(function (c) {
        if (is(c, 'rPr')) return; if (moving) { right.appendChild(c); return; }
        var t = textOfChild(c), l = t.length;
        if (off + l <= pos) { off += l; if (off === pos && l) moving = true; return; }
        if (is(c, 't')) { var c2 = c.cloneNode(false); c2.textContent = t.slice(pos - off); c.textContent = t.slice(0, pos - off); [c, c2].forEach(function (x) { x.setAttributeNS(XMLNS, 'xml:space', 'preserve'); }); right.appendChild(c2); }
        moving = true;
      });
      insertAfter(right, r); return;
    }
  };

  function newRun(doc, text, rPr) {
    var r = el(doc, 'r'); if (rPr) { rPr = rPr.cloneNode(true); ['ins', 'del', 'rPrChange', 'moveFrom', 'moveTo'].forEach(function (n) { var x = kid(rPr, n); if (x) rPr.removeChild(x); }); if (rPr.firstChild) r.appendChild(rPr); }
    text.split(/(\t|\n)/).forEach(function (s) { if (s === '\t') r.appendChild(el(doc, 'tab')); else if (s === '\n') r.appendChild(el(doc, 'br')); else if (s) { var t = el(doc, 't'); t.setAttributeNS(XMLNS, 'xml:space', 'preserve'); t.textContent = s; r.appendChild(t); } });
    return r;
  }
  function keepOut(r) { return kids(r).some(function (c) { return is(c, 'fldChar') || is(c, 'instrText') || is(c, 'commentReference') || is(c, 'annotationRef'); }); }

  /* an insertion may not sit inside someone else's w:ins: open that wrapper around it */
  Doc.prototype.place = function (node, ref, before) {
    var par = ref.parentNode;
    while (is(par, 'ins') || is(par, 'moveTo')) {
      var tail = par.cloneNode(false), n = before ? ref : ref.nextSibling; if (tail.hasAttributeNS(W, 'id')) tail.setAttributeNS(W, 'w:id', String(this.nextId++));
      while (n) { var nx = n.nextSibling; tail.appendChild(n); n = nx; }
      insertAfter(tail, par); if (!par.firstChild) { ref = tail; before = true; par.parentNode.removeChild(par); } else { ref = par; before = false; }
      if (!tail.firstChild) tail.parentNode.removeChild(tail); par = ref.parentNode;
    }
    par.insertBefore(node, before ? ref : ref.nextSibling); return node;
  };

  Doc.prototype.strike = function (runs) {   // wrap runs in w:del, one wrapper per neighbouring group
    var self = this, made = [], last = null;
    runs.forEach(function (r) {
      if (keepOut(r)) { last = null; return; }
      kids(r).forEach(function (c) { if (is(c, 't')) { var d = el(self.xml, 'delText'); d.setAttributeNS(XMLNS, 'xml:space', 'preserve'); d.textContent = c.textContent; r.replaceChild(d, c); } });
      if (last && last.nextSibling === r) { last.appendChild(r); return; }
      var w = el(self.xml, 'del', self.meta()); r.parentNode.insertBefore(w, r); w.appendChild(r); last = w; made.push(w);
    }); return made;
  };

  /* the run that carries most of the text: new words copy its look, not that of a bold number or a link beside it */
  function main(runs) { var best = null, n = -1; runs.forEach(function (r) { var l = runText(r).replace(/\s/g, '').length || kids(r).map(function (c) { return is(c, 'delText') ? c.textContent : ''; }).join('').length; if (l > n) { n = l; best = r; } }); return best; }
  Doc.prototype.change = function (p, text) {
    var self = this, old = paraText(p), ops = changes(old, text), marks = [];
    ops.slice().reverse().forEach(function (o) {
      self.split(p, o.start); self.split(p, o.end);
      var at = 0, hit = [], before = null, next = null;
      runsOf(p).forEach(function (r) { var l = runText(r).length, a = at; at += l; if (!l) { if (a > o.start && a < o.end && !keepOut(r)) hit.push(r); return; } if (a >= o.start && at <= o.end) hit.push(r); else if (at <= o.start) before = r; else if (!next) next = r; });
      var src = main(hit) || before || next, rPr = src ? kid(src, 'rPr') : null; if (!src) { var pp = kid(p, 'pPr'); rPr = pp && kid(pp, 'rPr'); }
      var dels = self.strike(hit), made = dels.slice();
      if (o.ins) {
        var w = el(self.xml, 'ins', self.meta()); w.appendChild(newRun(self.xml, o.ins, rPr));
        if (dels.length) self.place(w, dels[dels.length - 1]); else if (before) self.place(w, before); else if (next) self.place(w, next, true); else p.appendChild(w);
        made.push(w);
      }
      marks = made.concat(marks);
    });
    return marks;
  };

  function markPara(self, p, kind) {     // tracked paragraph mark
    var pPr = kid(p, 'pPr'); if (!pPr) { pPr = el(self.xml, 'pPr'); p.insertBefore(pPr, p.firstChild); }
    var rPr = kid(pPr, 'rPr'); if (!rPr) { rPr = el(self.xml, 'rPr'); var stop = kid(pPr, 'sectPr') || kid(pPr, 'pPrChange'); pPr.insertBefore(rPr, stop); }
    if (!kid(rPr, kind)) { var m = el(self.xml, kind, self.meta()), i = kid(rPr, 'ins'); rPr.insertBefore(m, kind === 'del' && i ? i.nextSibling : rPr.firstChild); }
  }
  Doc.prototype.remove = function (p) {
    var made = this.strike(runsOf(p)), pPr = kid(p, 'pPr'), sib = p.nextSibling; while (sib && sib.nodeType !== 1) sib = sib.nextSibling;
    if (!(pPr && kid(pPr, 'sectPr')) && is(sib, 'p')) markPara(this, p, 'del');   // the last paragraph of a cell must stay
    return made;
  };
  Doc.prototype.insert = function (ref, items) {
    var self = this, made = [], after = this.nodes[ref];
    while (after.vbTail) after = after.vbTail;
    items.forEach(function (it) {
      var like = self.nodes[it.like === undefined ? ref : it.like], p = el(self.xml, 'p'), pPr = kid(like, 'pPr'), rs = runsOf(like).filter(function (r) { return runText(r).trim(); });
      if (pPr) { pPr = pPr.cloneNode(true); ['sectPr', 'pPrChange'].forEach(function (n) { var x = kid(pPr, n); if (x) pPr.removeChild(x); }); var q = kid(pPr, 'rPr'); if (q) ['ins', 'del', 'moveFrom', 'moveTo', 'rPrChange'].forEach(function (n) { var x = kid(q, n); if (x) q.removeChild(x); }); p.appendChild(pPr); }
      var base0 = main(rs), title = rs.filter(function (r) { return /[A-Za-z]{2}/.test(runText(r)); })[0], tp = title && kid(title, 'rPr');
      markPara(self, p, 'ins'); var w = el(self.xml, 'ins', self.meta());
      /* **words** are a clause title on the same line as the text: they copy the look of the title in the clause they follow */
      String(it.text).split(/(\*\*[^*]+\*\*)/).forEach(function (s) {
        if (!s) return; var bold = /^\*\*/.test(s), r = newRun(self.xml, bold ? s.slice(2, -2) : s, bold ? tp : base0 && kid(base0, 'rPr'));
        w.appendChild(r); });
      p.appendChild(w); insertAfter(p, after); after.vbTail = p; after = p; made.push(w);
    });
    return made;
  };

  Doc.prototype.note = function (marks, p, text, removed) {
    var id = String(this.nextComment++), self = this, a = marks[0], b = marks[marks.length - 1];
    function top(n) { while (n.parentNode && !is(n.parentNode, 'p')) n = n.parentNode; return n; }
    var s = el(this.xml, 'commentRangeStart', { id: id }), e = el(this.xml, 'commentRangeEnd', { id: id }), r = el(this.xml, 'r'); r.appendChild(el(this.xml, 'commentReference', { id: id }));
    var ppr = kid(p, 'pPr'), rp = ppr && kid(ppr, 'rPr'), nx = p.nextSibling; while (nx && nx.nodeType !== 1) nx = nx.nextSibling;
    if (a && removed && rp && kid(rp, 'del') && is(nx, 'p')) {      // a deleted paragraph: the comment ends in the next one, so that accepting
      a = top(a); a.parentNode.insertBefore(s, a); var np = kid(nx, 'pPr');   // the change leaves no empty numbered line behind (LibreOffice)
      nx.insertBefore(r, np ? np.nextSibling : nx.firstChild); nx.insertBefore(e, r);
    } else if (a) { a = top(a); b = top(b); a.parentNode.insertBefore(s, a); insertAfter(e, b); insertAfter(r, e); }
    else { var pPr = kid(p, 'pPr'); p.insertBefore(s, pPr ? pPr.nextSibling : p.firstChild); p.appendChild(e); p.appendChild(r); }
    self.comments.push({ id: id, text: String(text) });
  };

  Doc.prototype.apply = function (edits, who) {
    if (this.applied) throw fail('twice', 'Open the file again before applying another set of changes.');
    this.applied = true; who = who || {};
    this.who = { author: who.author || 'Verbatra', initials: who.initials || 'V', date: (who.date || new Date().toISOString()).replace(/\.\d+Z$/, 'Z') };
    var max = 0, all = this.xml.getElementsByTagName('*'), i, v; for (i = 0; i < all.length; i++) { v = parseInt(all[i].getAttributeNS(W, 'id'), 10); if (v > max && v < 2e9) max = v; } this.nextId = max + 1;
    this.nextComment = this.firstComment; var self = this, used = {}, report = [];
    edits.forEach(function (e) {
      var i = e.p !== undefined ? e.p : e.after, p = self.nodes[i], marks = [];
      if (!p) throw fail('no_para', 'There is no paragraph ' + i + '.');
      if (e.p !== undefined && (e.remove || e.text !== undefined)) { if (used[i]) throw fail('same_para', 'Paragraph ' + i + ' was changed twice.'); used[i] = 1; }
      if (e.after !== undefined) marks = self.insert(e.after, e.paras); else if (e.remove) marks = self.remove(p); else if (e.text !== undefined) marks = self.change(p, e.text);
      if (e.comment && (marks.length || (e.text === undefined && !e.remove))) (e.comments || [e.comment]).forEach(function (c) { self.note(marks, p, c, e.remove); });
      report.push({ edit: e, changed: marks.length });
    });
    return report;
  };

  function dirOf(p) { return p.slice(0, p.lastIndexOf('/') + 1); }
  Doc.prototype.save = async function (type) {
    var zip = this.zip, dir = dirOf(this.path); zip.file(this.path, serial(this.xml));
    if (this.comments.length) {
      var rp = dir + '_rels/' + this.path.slice(dir.length) + '.rels', R = this.rels || parse('<Relationships xmlns="' + RL + '"/>', 'rels'), C = this.cxml;
      if (!C) {
        C = parse('<w:comments xmlns:w="' + W + '"/>', 'comments'); this.cpath = dir + 'comments.xml';
        var n = 1, ids = {}; [].forEach.call(R.documentElement.childNodes, function (x) { if (x.getAttribute) ids[x.getAttribute('Id')] = 1; }); while (ids['rIdVb' + n]) n++;
        var rel = R.createElementNS(RL, 'Relationship'); rel.setAttribute('Id', 'rIdVb' + n); rel.setAttribute('Type', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments'); rel.setAttribute('Target', 'comments.xml'); R.documentElement.appendChild(rel); zip.file(rp, serial(R));
        var T = parse(await zip.file('[Content_Types].xml').async('string'), 'content types'), o = T.createElementNS(CT, 'Override'); o.setAttribute('PartName', '/' + this.cpath); o.setAttribute('ContentType', 'application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml'); T.documentElement.appendChild(o); zip.file('[Content_Types].xml', serial(T));
      }
      var who = this.who;
      this.comments.forEach(function (c) {
        var x = el(C, 'comment', { id: c.id, author: who.author, date: who.date, initials: who.initials });
        c.text.split('\n').forEach(function (line) { var p = el(C, 'p'); var rp = el(C, 'rPr'); rp.appendChild(el(C, 'sz', { val: '20' })); p.appendChild(newRun(C, line, rp)); x.appendChild(p); }); C.documentElement.appendChild(x); });
      zip.file(this.cpath, serial(C));
    }
    Object.keys(zip.files).forEach(function (k) { if (zip.files[k].dir) delete zip.files[k]; });   // Word online refuses folder entries
    return zip.generateAsync({ type: type || 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  };

  async function open(buf, JSZ) {
    JSZ = JSZ || root.JSZip; var size = buf.byteLength || buf.size || 0, zip;
    if (size > MAX) throw fail('too_big', 'This file is larger than 15 MB.');
    var head = new Uint8Array(buf.slice ? buf.slice(0, 8) : buf);
    if (head[0] === 0xD0 && head[1] === 0xCF) throw fail('old_or_locked', 'This is an old .doc file or it has a password. Save it as .docx without a password and try again.');
    try { zip = await JSZ.loadAsync(buf); } catch (e) { throw fail('not_docx', 'This is not a Word .docx file.'); }
    var total = 0; Object.keys(zip.files).forEach(function (k) { var d = zip.files[k]._data; total += (d && /\.xml(\.rels)?$/.test(k) && d.uncompressedSize) || 0; }); if (total > MAXXML) throw fail('too_big', 'This file is too large to open safely.');
    var path = 'word/document.xml', rr = zip.file('_rels/.rels');
    if (rr) { var m = [].slice.call(parse(await rr.async('string'), 'rels').documentElement.childNodes).filter(function (x) { return x.getAttribute && /\/officeDocument$/.test(x.getAttribute('Type')); })[0]; if (m) path = m.getAttribute('Target').replace(/^\//, ''); }
    if (!zip.file(path)) throw fail('not_docx', 'This is not a Word .docx file.');
    var d = new Doc(zip, path, parse(await zip.file(path).async('string'), 'document'));
    if (!d.xml.documentElement || d.xml.documentElement.namespaceURI !== W) throw fail('strict', 'This file uses the "Strict Open XML" format. Save it as a normal .docx and try again.');
    d.firstComment = 0; var dir = dirOf(path), rf = zip.file(dir + '_rels/' + path.slice(dir.length) + '.rels');
    if (rf) {
      d.rels = parse(await rf.async('string'), 'rels');
      var cr = [].slice.call(d.rels.documentElement.childNodes).filter(function (x) { return x.getAttribute && /\/relationships\/comments$/.test(x.getAttribute('Type')); })[0];
      if (cr) { var t = cr.getAttribute('Target'); d.cpath = t.charAt(0) === '/' ? t.slice(1) : dir + t; if (zip.file(d.cpath)) { d.cxml = parse(await zip.file(d.cpath).async('string'), 'comments'); [].forEach.call(d.cxml.getElementsByTagNameNS(W, 'comment'), function (c) { d.firstComment = Math.max(d.firstComment, parseInt(c.getAttributeNS(W, 'id'), 10) + 1); }); } }
    }
    return d;
  }
  /* ---------- the check before a file is handed over ----------
     Undo our own changes in the finished file and compare it with the original: same text, same formatting, same parts. */
  function sign(n) {          // an element and everything in it, without the order of attributes or empty property blocks
    if (n.nodeType === 3) return n.nodeValue; if (n.nodeType !== 1) return '';
    var a = [].filter.call(n.attributes, function (x) { return x.prefix !== 'xmlns' && x.name !== 'xmlns'; }).map(function (x) { return x.localName + '=' + x.value; }).sort().join(','), k = kids(n).map(sign).join('');
    return (is(n, 'rPr') || is(n, 'pPr')) && !k ? '' : '<' + n.localName + ' ' + a + '>' + k + '</>';
  }
  function outline(d, who) {
    var ours = function (n) { return who && n.getAttributeNS(W, 'author') === who.author && n.getAttributeNS(W, 'date') === who.date; }, out = [];
    function all(name) { return [].slice.call(d.getElementsByTagNameNS(W, name)); }
    all('ins').filter(ours).forEach(function (x) { if (is(x.parentNode, 'rPr')) { var p = x.parentNode.parentNode.parentNode; p.parentNode.removeChild(p); } else if (x.parentNode) x.parentNode.removeChild(x); });
    all('del').filter(ours).forEach(function (x) { if (is(x.parentNode, 'rPr')) x.parentNode.removeChild(x); else { while (x.firstChild) x.parentNode.insertBefore(x.firstChild, x); x.parentNode.removeChild(x); } });
    all('p').forEach(function (p) {
      var s = kid(p, 'pPr') ? sign(kid(p, 'pPr')) : '', last = null;
      all2(p).forEach(function (r) {
        if (kid(r, 'commentReference')) return; var f = kid(r, 'rPr') ? sign(kid(r, 'rPr')) : '';
        kids(r).forEach(function (c) { if (c.nodeType !== 1 || is(c, 'rPr')) return; var t = is(c, 't') || is(c, 'delText') ? c.textContent : sign(c); if (!t) return; if (f !== last) { s += '\u0001' + f + '\u0002'; last = f; } s += t; });
      }); out.push(s);
    });
    all('sectPr').concat(all('tblPr'), all('tcPr'), all('trPr')).forEach(function (x) { out.push(sign(x)); }); return out;
  }
  function all2(p) { return [].slice.call(p.getElementsByTagNameNS(W, 'r')).filter(function (r) { var n = r.parentNode; while (n && !is(n, 'p')) n = n.parentNode; return n === p; }); }
  async function verify(before, after, who) {
    var a = await open(before), b = await open(after), x = outline(a.xml), y = outline(b.xml, who);
    var parts = Object.keys(a.zip.files).filter(function (k) { return !a.zip.files[k].dir && !b.zip.files[k]; });
    return { ok: !parts.length && x.length === y.length && x.every(function (s, i) { return s === y[i]; }), paragraphs: a.nodes.length };
  }
  root.VBDocx = { open: open, changes: changes, verify: verify };
})(window);
