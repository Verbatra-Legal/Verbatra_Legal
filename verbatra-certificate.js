/* ============================================================
   Verbatra — Shared Certificate Generator
   Used by ALL course quiz pages. Edit design HERE only.
   
   Usage in any course page:
     <script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>
     <script src="/verbatra-certificate.js"></script>
     ...
     generateCertificatePDF(studentName, courseTitle, certId, onDoneCallback);
   ============================================================ */

/* Show a short message under the certificate button (no blocking alerts). */
function vbCertNotice(html){
  var out = document.getElementById('certIdOut');
  if(out){ out.innerHTML = '<div class="cert-id-display">' + html + '</div>'; }
}

/* Save the PDF straight to the device. jsPDF's save() starts the download
   on desktop and Android; iOS Safari ignores the download attribute, so
   there we open the PDF in the same tab where Share > Save to Files works. */
function vbDownloadPdf(doc, filename){
  var ua = navigator.userAgent || '';
  var iOS = /iP(hone|od|ad)/.test(ua) || (ua.indexOf('Macintosh') > -1 && 'ontouchend' in document);
  try{
    if(iOS){
      var url = URL.createObjectURL(doc.output('blob'));
      window.location.href = url;
      setTimeout(function(){ URL.revokeObjectURL(url); }, 60000);
    } else {
      doc.save(filename);
    }
    return true;
  }catch(e){
    try{ window.open(doc.output('bloburl'), '_blank', 'noopener'); return true; }catch(e2){ return false; }
  }
}

/* Press Enter in the name box to generate. */
document.addEventListener('keydown', function(e){
  if(e.key === 'Enter' && e.target && e.target.id === 'certName'){
    var b = document.getElementById('certGen');
    if(b && !b.disabled){ e.preventDefault(); b.click(); }
  }
});

function generateCertificatePDF(name, courseTitle, certId, onDone){
  if(typeof window.jspdf === 'undefined'){
    vbCertNotice('The certificate generator is still loading. Please wait a few seconds and press the button again.');
    return;
  }
  courseTitle = (function(t){ var el = document.createElement('textarea'); el.innerHTML = String(t || ''); return el.value; })(courseTitle);
  name = String(name || '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  const jsPDF = window.jspdf.jsPDF;
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
  const W = 297, H = 210;
  
  // Brand colors
  const GREEN = [232, 227, 214];
  const CREAM = [9, 13, 24];
  const GOLD = [198, 160, 95];
  const OXBLOOD = [206, 168, 104];
  const INK = [238, 234, 224];
  const INK_SOFT = [155, 162, 180];
  
  // --- Helper: arc text, fixed degrees-per-char ---
  function vbArc(text, ccx, ccy, rad, centerDeg, degPerChar, fontSize, color, flip){
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(fontSize);
    doc.setTextColor.apply(doc, color);
    const n = text.length, total = (n-1)*degPerChar;
    for(let i = 0; i < n; i++){
      const aDeg = flip ? (centerDeg + total/2 - i*degPerChar) : (centerDeg - total/2 + i*degPerChar);
      const ang = aDeg * Math.PI/180;
      const lx = ccx + rad*Math.cos(ang), ly = ccy + rad*Math.sin(ang);
      doc.text(text[i], lx, ly, { align:'center', baseline:'middle', angle: -(aDeg + (flip?-90:90)) });
    }
  }
  const sigData = "data:image/png;base64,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";
  
  // --- Helper: centered text WITH letter-spacing (jsPDF center+charSpace is buggy) ---
  function vbCenterText(txt, centerX, y, fontSize, charSpace){
    doc.setFontSize(fontSize);
    const baseW = doc.getTextWidth(txt);
    const renderedW = baseW + (txt.length - 1) * charSpace;
    doc.text(txt, centerX - renderedW/2, y, { align: 'left', charSpace: charSpace });
  }
  
  // ===== Page geometry & equal margins =====
  const M = 0;                       // border at page edge — no outside white margin
  const cx = W / 2;                  // horizontal center = 148.5
  
  // Background cream
  doc.setFillColor.apply(doc, CREAM);
  doc.rect(0, 0, W, H, 'F');
  
  // Double border. Outer line is INSET by half its width so it sits fully inside the page
  // (otherwise half the stroke would fall outside the page and be clipped).
  doc.setDrawColor.apply(doc, GREEN);
  doc.setLineWidth(0.8);
  const outerInset = 0.4;
  doc.rect(M + outerInset, M + outerInset, W - 2*M - 2*outerInset, H - 2*M - 2*outerInset);  // outer
  doc.setLineWidth(0.3);
  doc.rect(M + 2.5, M + 2.5, W - 2*M - 5, H - 2*M - 5);   // inner
  
  // Top stripe (sits on the outer border, symmetric L/R)
  doc.setFillColor.apply(doc, GOLD);
  doc.rect(M, M, W - 2*M, 5, 'F');
  
  // ---------- HEADER ----------
  doc.setFont('helvetica', 'bold');
  doc.setTextColor.apply(doc, GREEN);
  doc.setFontSize(12);
  // Compute total assembly width = wordmark + gap + dot, then center it on cx
  const wmRenderedW = doc.getTextWidth('VERBATRA') + ('VERBATRA'.length - 1) * 0.5;
  const wmDotGap = 3.5;        // center-to-center distance from wordmark right edge to dot
  const wmDotRadius = 1.0;
  const wmAssemblyW = wmRenderedW + wmDotGap + wmDotRadius;
  const wmShift = (wmDotGap + wmDotRadius) / 2;  // how far LEFT to shift wordmark so assembly midpoint = cx
  vbCenterText('VERBATRA', cx - wmShift, 27, 12, 0.5);
  doc.setFillColor.apply(doc, GOLD);
  doc.circle(cx - wmShift + wmRenderedW/2 + wmDotGap, 26, wmDotRadius, 'F');
  
  doc.setFont('helvetica', 'normal');
  doc.setTextColor.apply(doc, OXBLOOD);
  vbCenterText('CERTIFICATE OF COMPLETION', cx, 44, 8, 2);
  
  // ---------- RECIPIENT ----------
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor.apply(doc, INK_SOFT);
  doc.text('This is to certify that', cx, 63, { align: 'center' });
  
  // Name (auto-shrink for long names)
  let nameSize = 34;
  doc.setFont('times', 'normal');
  doc.setFontSize(nameSize);
  while(doc.getTextWidth(name) > (W - 90) && nameSize > 18){ nameSize -= 1; doc.setFontSize(nameSize); }
  doc.setTextColor.apply(doc, INK);
  doc.text(name, cx, 82, { align: 'center' });
  
  const nameW = doc.getTextWidth(name);
  const ulHalf = Math.min(nameW/2 + 6, 88);
  doc.setDrawColor.apply(doc, GOLD);
  doc.setLineWidth(0.4);
  doc.line(cx - ulHalf, 87.5, cx + ulHalf, 87.5);
  
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor.apply(doc, INK_SOFT);
  doc.text('has successfully completed the Verbatra course', cx, 99, { align: 'center' });
  
  // Course title (wraps if long)
  doc.setFont('times', 'italic');
  doc.setFontSize(22);
  doc.setTextColor.apply(doc, GREEN);
  const titleLines = doc.splitTextToSize(courseTitle, W - 70);
  let titleY = 114;
  titleLines.forEach(line => { doc.text(line, cx, titleY, { align: 'center' }); titleY += 9; });
  
  // Date
  const today = new Date();
  const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const dateStr = today.getDate() + ' ' + monthNames[today.getMonth()] + ' ' + today.getFullYear();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor.apply(doc, INK_SOFT);
  doc.text('on ' + dateStr, cx, titleY + 4, { align: 'center' });
  
  // ========== BOTTOM ZONE — symmetric outer edges (LHS = RHS) ==========
  // Note: columns have DIFFERENT widths (signature rule wider than seal),
  // so we anchor on OUTER EDGES rather than column centers. The OUTER constant
  // is the distance from page center cx to the outermost edge of each column.
  const OUTER = 90;              // distance from cx to outer edge of each column
  const ruleHalf = 32;           // half-width of signature rule (defined here for use below)
  const sealR = 15;              // seal radius
  const LX = cx - (OUTER - ruleHalf);  // signature column center: cx - 58
  const RX = cx + (OUTER - sealR);      // seal column center:      cx + 75
  const colMid = 161;            // shared vertical midline for both columns
  
  // --- LEFT column: signature image + rule + name + title, vertically centered on colMid ---
  const sigH = 13;
  const sigW = sigH * 1.901;
  const ruleY = colMid + 2;                 // signature rule
  doc.addImage(sigData, 'PNG', LX - sigW/2, ruleY - sigH - 3, sigW, sigH);
  doc.setDrawColor.apply(doc, GREEN);
  doc.setLineWidth(0.3);
  doc.line(LX - ruleHalf, ruleY, LX + ruleHalf, ruleY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor.apply(doc, INK);
  doc.text('Verbatra Team', LX, ruleY + 5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setTextColor.apply(doc, INK_SOFT);
  vbCenterText('Authorised Signatory, Verbatra', LX, ruleY + 9, 7, 0.2);
  
  // --- RIGHT column: navy seal, vertically centered on colMid ---
  const NAVY = [198, 160, 95];
  const stampCx = RX, stampCy = colMid, R = sealR;
  doc.setDrawColor.apply(doc, NAVY);
  // Three concentric circles — outer heavy, mid hairline, inner hairline
  doc.setLineWidth(R*0.05); doc.circle(stampCx, stampCy, R, 'S');
  doc.setLineWidth(R*0.02); doc.circle(stampCx, stampCy, R*0.86, 'S');
  doc.setLineWidth(R*0.02); doc.circle(stampCx, stampCy, R*0.42, 'S');
  // Center monogram V — proportionate, not crowding the inner ring
  doc.setFont('times', 'normal');
  doc.setFontSize(R*1.15);
  doc.setTextColor.apply(doc, NAVY);
  doc.text('V', stampCx, stampCy, { align:'center', baseline:'middle' });
  // Gold dot — tightly after V, baseline-aligned (echoes wordmark "VERBATRA •")
  const vW = doc.getTextWidth('V');
  doc.setFillColor.apply(doc, GOLD);
  doc.circle(stampCx + vW/2 + R*0.08, stampCy - R*0.05, R*0.045, 'F');
  // Arc text — TIGHT spacing so VERBATRA spans only ~77deg at top, CERTIFIED ~88deg at bottom
  const textRad = R*0.66, afs = R*0.34, dpc = 11;
  vbArc('VERBATRA', stampCx, stampCy, textRad, -90, dpc, afs, NAVY, false);
  vbArc('CERTIFIED', stampCx, stampCy, textRad, 90, dpc, afs, NAVY, true);
  // Side ornaments — small navy diamonds at 9 and 3 o'clock, well clear of arc text termini
  // (no more tiny asterisks or specks)
  const ornR = R*0.04;
  function navyDiamond(x, y, s){
    doc.setFillColor.apply(doc, NAVY);
    doc.triangle(x-s, y, x, y-s, x+s, y, 'F');
    doc.triangle(x-s, y, x, y+s, x+s, y, 'F');
  }
  navyDiamond(stampCx - textRad, stampCy, ornR);
  navyDiamond(stampCx + textRad, stampCy, ornR);
  
  // ---------- CENTERED FOOTER (cert ID + URL), inside the border ----------
  // Both centered on page center, stacked, with equal margin from the bottom border.
  doc.setFont('helvetica', 'normal');
  doc.setTextColor.apply(doc, INK_SOFT);
  vbCenterText('Certificate ID:  ' + certId, cx, 182, 8, 0.3);
  doc.setTextColor.apply(doc, GOLD);
  vbCenterText('verbatra.com/course-verify.html?id=' + certId, cx, 187, 7.5, 0.2);
  
  const safeName = name.replace(/[^A-Za-z0-9\u00C0-\u024F\u0900-\u097F]+/g, '_').replace(/^_+|_+$/g, '') || 'Certificate';
  const filename = 'Verbatra_Certificate_' + safeName + '.pdf';
  const ok = vbDownloadPdf(doc, filename);
  if(onDone) onDone();

  // Under the button: confirmation, a re-download button and the public verification link.
  var out = document.getElementById('certIdOut');
  if(out){
    var verifyUrl = '/course-verify.html?id=' + encodeURIComponent(certId);
    var box = document.createElement('div');
    box.className = 'cert-id-display';
    box.style.marginTop = '10px';
    box.innerHTML = (ok ? 'Your certificate has been downloaded. ' : 'Your browser blocked the download. ')
      + '<a href="#" id="certAgain">Download again</a> &middot; <a href="' + verifyUrl + '">Verification page</a>';
    out.appendChild(box);
    var again = document.getElementById('certAgain');
    if(again){ again.addEventListener('click', function(ev){ ev.preventDefault(); vbDownloadPdf(doc, filename); }); }
  }
}

/* ============================================================
   VBCertFlow — what a learner gets after passing a final assessment
     1. FREE completion badge (PNG, no name, no ID) + "Share on LinkedIn"
     2. VERIFIED certificate (their name + a unique ID anyone can verify):
        free with any paid plan, otherwise Rs 499 (Rs 349 with FIRSTBUY on
        the first purchase). The ID is issued ONLY by the server
        (Supabase Edge Function "certificate") after the plan check or a
        paid Razorpay order, so it cannot be faked in the browser.
   It replaces the old ".cert-prompt" box on every quiz page and also shows
   on page load when the course was already passed (e.g. after signing in).
   ============================================================ */
(function(){
  'use strict';
  var SDK = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js';
  var PENDING = 'vb_cert_pending';
  var cfg = null;

  var CSS = '' +
  '.vbc{text-align:left;max-width:720px;margin:0 auto}' +
  '.vbc h3{font-family:"Fraunces",Georgia,serif;font-weight:500;font-size:23px;color:#1f3d30;text-align:center;margin-bottom:6px}' +
  '.vbc .vbc-sub{text-align:center;font-size:14px;color:#5b574d;margin-bottom:18px}' +
  '.vbc-grid{display:grid;grid-template-columns:1fr 1.15fr;gap:16px}' +
  '@media(max-width:720px){.vbc-grid{grid-template-columns:1fr}}' +
  '.vbc-card{background:#fbf8f1;border:1px solid #d8cfbc;border-radius:14px;padding:18px}' +
  '.vbc-card.pro{border:2px solid #1f3d30;box-shadow:0 8px 28px -12px rgba(31,61,48,.35)}' +
  '.vbc-tag{display:inline-block;font-size:10.5px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;padding:3px 9px;border-radius:20px;margin-bottom:8px}' +
  '.vbc-tag.free{background:rgba(168,132,63,.15);color:#7a5c22}.vbc-tag.pro{background:#1f3d30;color:#f4efe4}' +
  '.vbc-card h4{font-family:"Fraunces",Georgia,serif;font-weight:500;font-size:18px;color:#23211c;margin-bottom:6px}' +
  '.vbc-card p{font-size:13.5px;color:#5b574d;line-height:1.55;margin-bottom:10px}' +
  '.vbc-card ul{font-size:13.5px;color:#3d3a33;margin:0 0 10px 18px;line-height:1.6}' +
  '.vbc-badge-img{width:100%;max-width:260px;display:block;margin:4px auto 12px;border-radius:10px;border:1px solid #d8cfbc}' +
  '.vbc-price{font-family:"Fraunces",Georgia,serif;font-size:26px;color:#23211c}.vbc-price small{font-family:inherit;font-size:13px;color:#5b574d}' +
  '.vbc-note{font-size:12.5px;color:#1f3d30;background:rgba(31,61,48,.07);border-radius:8px;padding:7px 10px;margin:8px 0 12px}' +
  '.vbc input{width:100%;font:inherit;font-size:15px;padding:11px 13px;border:1.5px solid #d8cfbc;border-radius:9px;background:#fff;margin:4px 0 8px;text-align:left;max-width:none}' +
  '.vbc label{font-size:12.5px;font-weight:600;color:#3d3a33}' +
  '.vbc .vbc-btn{display:inline-block;width:100%;text-align:center;font:inherit;font-size:14.5px;font-weight:600;border-radius:9px;padding:11px 14px;cursor:pointer;text-decoration:none;border:1px solid #1f3d30;margin-top:6px;box-shadow:none}' +
  '.vbc .vbc-btn.pri{background:#1f3d30;color:#f4efe4}.vbc .vbc-btn.sec{background:transparent;color:#1f3d30}' +
  '.vbc .vbc-btn:disabled{opacity:.55;cursor:not-allowed;transform:none}' +
  '.vbc-msg{font-size:13px;margin-top:10px;min-height:18px;color:#7a2e26}.vbc-msg.ok{color:#1f3d30}' +
  '.vbc .cert-id-display{font-size:13px}';

  function $(id){ return document.getElementById(id); }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(ch){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]; }); }
  function plain(s){ var t = document.createElement('textarea'); t.innerHTML = String(s || ''); return t.value; }
  function css(){ if($('vbc-css')) return; var st = document.createElement('style'); st.id = 'vbc-css'; st.textContent = CSS; document.head.appendChild(st); }
  function loadScript(src){
    return new Promise(function(res, rej){
      var s = document.createElement('script'); s.src = src; s.onload = function(){ res(); }; s.onerror = function(){ rej(new Error('load ' + src)); };
      document.head.appendChild(s);
    });
  }
  function auth(){
    if(window.VBAuth && window.VBAuth.callFunction) return Promise.resolve(window.VBAuth);
    if(window.VBLoadAuth) return window.VBLoadAuth();
    var p = (window.supabase && window.supabase.createClient) ? Promise.resolve() : loadScript(SDK);
    return p.then(function(){ return loadScript('/verbatra-auth.js'); }).then(function(){
      if(!window.VBAuth) throw new Error('auth'); return window.VBAuth;
    });
  }
  function readConfig(){
    var scripts = document.querySelectorAll('script:not([src])');
    for(var i = 0; i < scripts.length; i++){
      var t = scripts[i].textContent, k = t.indexOf('VBQuiz.init(');
      if(k < 0) continue;
      var s = t.slice(k + 12), depth = 0, end = -1, inStr = false, q = '', esc_ = false;
      for(var j = 0; j < s.length; j++){
        var ch = s[j];
        if(inStr){ if(esc_){ esc_ = false; } else if(ch === '\\'){ esc_ = true; } else if(ch === q){ inStr = false; } continue; }
        if(ch === '"' || ch === "'"){ inStr = true; q = ch; continue; }
        if(ch === '{') depth++;
        else if(ch === '}'){ depth--; if(depth === 0){ end = j; break; } }
      }
      if(end > 0){ try { return JSON.parse(s.slice(0, end + 1)); } catch(e){ return null; } }
    }
    return null;
  }
  function courseUrl(){ return location.origin + (cfg.returnHref || ('/course-' + cfg.courseId + '.html')); }
  function title(){ return plain(cfg.courseTitle || 'Verbatra course'); }
  function monthYear(){ return new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }); }
  function shareCaption(t, url){
    t = t || title(); url = url || courseUrl();
    return 'I just completed the "' + t + '" course on Verbatra and earned my completion badge.\n\n' +
      'Short, practical law & compliance courses you can finish in one sitting — each with a shareable badge and a verifiable certificate.\n\n' +
      url + '\n\n#Law #LegalTech #ContractLaw #Compliance #ContinuingEducation';
  }

  /* ---------- free badge (canvas -> PNG, no name, no ID) ---------- */
  function wrap(ctx, text, maxW){
    var words = text.split(/\s+/), lines = [], line = '';
    words.forEach(function(w){ var t = line ? line + ' ' + w : w; if(ctx.measureText(t).width > maxW && line){ lines.push(line); line = w; } else { line = t; } });
    if(line) lines.push(line); return lines;
  }
  function drawBadge(t, when){
    // Flat, LinkedIn-native completion-badge card (square).
    var S = 1200, c = document.createElement('canvas'); c.width = S; c.height = S;
    var x = c.getContext('2d'), cx = S / 2;
    var SERIF = "Fraunces, 'Playfair Display', Georgia, serif", SANS = "'Hanken Grotesk', 'Helvetica Neue', Arial, sans-serif";
    var GREEN = '#e8e3d4', OX = '#c9a86a', GOLD = '#c6a05c', GOLDL = '#e4c98a', CREAM = '#0b1020', INK = '#eae6dc', MUTE = '#9aa4b5';
    x.textBaseline = 'top';
    x.fillStyle = CREAM; x.fillRect(0, 0, S, S);
    x.strokeStyle = GOLD; x.lineWidth = 3; x.strokeRect(46, 46, S - 92, S - 92);
    x.strokeStyle = '#c8aa6e'; x.lineWidth = 1.5; x.strokeRect(64, 64, S - 128, S - 128);
    // medallion
    var mcx = cx, mcy = 300, R = 96;
    var go = x.createRadialGradient(mcx, mcy - 30, 10, mcx, mcy, R);
    go.addColorStop(0, GOLDL); go.addColorStop(1, GOLD);
    x.beginPath(); x.arc(mcx, mcy, R, 0, Math.PI * 2); x.fillStyle = go; x.fill();
    x.lineWidth = 3; x.strokeStyle = '#7d5f24'; x.stroke();
    var gi = x.createRadialGradient(mcx, mcy - 25, 8, mcx, mcy, R - 20);
    gi.addColorStop(0, '#2f5b48'); gi.addColorStop(1, '#173126');
    x.beginPath(); x.arc(mcx, mcy, R - 20, 0, Math.PI * 2); x.fillStyle = gi; x.fill();
    x.fillStyle = GOLDL; x.beginPath();
    for(var k = 0; k < 10; k++){ var a = -Math.PI / 2 + k * Math.PI / 5, r = (k % 2 === 0) ? 42 : 17, px = mcx + Math.cos(a) * r, py = mcy + Math.sin(a) * r; if(k === 0) x.moveTo(px, py); else x.lineTo(px, py); }
    x.closePath(); x.fill();
    // letter-spaced centered text
    function tracked(text, y, fontStr, fill, track){
      x.font = fontStr; x.textAlign = 'left';
      var ws = [], tot = 0, i;
      for(i = 0; i < text.length; i++){ var w = x.measureText(text[i]).width + track; ws.push(w); tot += w; }
      tot -= track; var sx = cx - tot / 2; x.fillStyle = fill;
      for(i = 0; i < text.length; i++){ x.fillText(text[i], sx, y); sx += ws[i]; }
      return tot;
    }
    var wmW = tracked('VERBATRA', 452, '600 46px ' + SERIF, GREEN, 2);
    x.fillStyle = OX; x.beginPath(); x.arc(cx + wmW / 2 + 15, 470, 6, 0, Math.PI * 2); x.fill();
    tracked('COMPLETION BADGE', 520, '700 23px ' + SANS, OX, 6);
    // title sized to fit
    var T = t || title(), size = 76, lines, mw = S - 230;
    do { x.font = '600 ' + size + 'px ' + SERIF; lines = wrap(x, T, mw); size -= 4; }
    while((lines.length > 3 || lines.some(function(l){ return x.measureText(l).width > mw; })) && size > 44);
    size += 4;
    var n = Math.min(lines.length, 3), lh = size * 1.18;
    // vertically centre the [intro + title + divider + completed] group below the brand cluster, so 1-line and 3-line badges stay balanced
    var INTRO_GAP = 50, DIV_GAP = 22, COMP_GAP = 24, INTRO_H = 30, COMP_H = 34;
    var gH = INTRO_H + INTRO_GAP + n * lh + DIV_GAP + COMP_GAP + COMP_H;
    var gTop = Math.max(574, Math.round(805 - gH / 2));
    x.textAlign = 'center';
    x.fillStyle = MUTE; x.font = '500 24px ' + SANS;
    x.fillText('This badge certifies the completion of', cx, gTop);
    var topY = gTop + INTRO_H + INTRO_GAP;
    x.fillStyle = GREEN; x.font = '600 ' + size + 'px ' + SERIF;
    lines.slice(0, 3).forEach(function(l, i){ x.fillText(l, cx, topY + i * lh); });
    var yb = topY + n * lh + DIV_GAP;
    x.strokeStyle = GOLD; x.lineWidth = 2;
    x.beginPath(); x.moveTo(cx - 120, yb); x.lineTo(cx - 18, yb); x.moveTo(cx + 18, yb); x.lineTo(cx + 120, yb); x.stroke();
    x.fillStyle = GOLD; x.beginPath(); x.moveTo(cx, yb - 7); x.lineTo(cx + 7, yb); x.lineTo(cx, yb + 7); x.lineTo(cx - 7, yb); x.closePath(); x.fill();
    x.fillStyle = INK; x.font = '600 27px ' + SANS; x.fillText('Completed · ' + (when || monthYear()), cx, yb + COMP_GAP);
    x.fillStyle = GOLD; x.font = '600 26px ' + SANS; x.fillText('verbatra.com', cx, S - 128);
    return c;
  }

  function badgeReady(){
    try { if(document.fonts && document.fonts.load) return Promise.all([document.fonts.load("500 68px Fraunces"), document.fonts.load("700 27px 'Hanken Grotesk'"), document.fonts.load("500 30px 'Hanken Grotesk'")]).catch(function(){}); } catch(e){}
    return Promise.resolve();
  }
  function downloadBadge(canvas, t){
    var name = 'Verbatra_Badge_' + (t || title()).replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '') + '.png';
    canvas.toBlob(function(blob){
      var url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function(){ URL.revokeObjectURL(url); }, 30000);
    }, 'image/png');
  }

  /* ---------- reusable badge share helpers (used by the quiz flow and by account.html) ---------- */
  function vbFlash(btn, txt){ if(!btn) return; var o = btn.getAttribute('data-label') || btn.textContent; btn.setAttribute('data-label', o); btn.textContent = txt; setTimeout(function(){ btn.textContent = o; }, 1800); }
  function vbLegacyCopy(t){ var ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.focus(); ta.select(); try { document.execCommand('copy'); } catch(e){} ta.remove(); }
  function vbCopyCaption(btn, t, url){
    var cap = shareCaption(t, url);
    function done(){ vbFlash(btn, 'Caption copied ✓'); }
    try {
      if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(cap).then(done, function(){ vbLegacyCopy(cap); done(); }); }
      else { vbLegacyCopy(cap); done(); }
    } catch(e){ vbLegacyCopy(cap); done(); }
  }
  function vbBadgeFile(canvas, cb){ try { canvas.toBlob(function(b){ cb(b ? new File([b], 'Verbatra_Badge.png', { type: 'image/png' }) : null); }, 'image/png'); } catch(e){ cb(null); } }
  function vbLinkedIn(url){ return 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(url); }
  function vbShareBadge(canvas, t, url, tipEl){
    function desktop(){ downloadBadge(canvas, t); vbCopyCaption(null, t, url); window.open(vbLinkedIn(url), '_blank', 'noopener'); if(tipEl) tipEl.innerHTML = 'Badge downloaded and caption copied. In the LinkedIn box that opened, paste the caption and attach the badge image.'; }
    vbBadgeFile(canvas, function(file){
      if(file && navigator.canShare && navigator.canShare({ files: [file] })){ navigator.share({ files: [file], text: shareCaption(t, url) }).catch(function(){}); }
      else if(navigator.share){ navigator.share({ title: 'Verbatra — ' + (t || title()), text: shareCaption(t, url), url: url }).catch(function(){ desktop(); }); }
      else { desktop(); }
    });
  }

  /* ---------- verified certificate ---------- */
  var ERR = {
    coupon_invalid: 'That coupon code is not valid.',
    coupon_used: 'FIRSTBUY works only on your first purchase on Verbatra.',
    invalid_name: 'Please enter your full name (at least 2 characters).',
    not_configured: 'Verified certificates are not available right now. Please try again later.',
    invalid_session: 'Your session has expired. Please sign in again.',
    missing_auth: 'Please sign in first.',
    network: 'Network problem. Check your connection and try again.'
  };
  function msg(text, ok){ var m = $('vbcMsg'); if(m){ m.className = 'vbc-msg' + (ok ? ' ok' : ''); m.innerHTML = text; } }
  function fn(body){
    return auth().then(function(A){ return A.callFunction('certificate', body); });
  }
  function deliver(cert){
    var box = $('vbcPro');
    if(box) box.querySelectorAll('input,button.vbc-go').forEach(function(el){ el.disabled = true; });
    msg('Your verified certificate is ready. ID <b>' + esc(cert.certificate_id) + '</b>.', true);
    try { VBCourses.updateCourse(cfg.courseId, { certificate_id: cert.certificate_id, name_on_certificate: cert.name_on_certificate, completed_at: cert.issued_at }); } catch(e){}
    try { sessionStorage.removeItem(PENDING); } catch(e){}
    generateCertificatePDF(cert.name_on_certificate, cert.course_title || title(), cert.certificate_id, function(){});
  }
  function claim(orderId, tries){
    return fn({ action: 'claim', order_id: orderId }).then(function(r){
      if(r.ok && r.data.certificate){ deliver(r.data.certificate); return; }
      if(r.status === 402 && tries < 6){ msg('Confirming your payment&hellip;', true); return new Promise(function(res){ setTimeout(res, 2000); }).then(function(){ return claim(orderId, tries + 1); }); }
      msg('We could not confirm the payment yet. If money was debited, open <a href="/account.html#certificates">My Account</a> and press <b>Get certificate</b> next to the order, or email verbatra.legal@gmail.com with the order ID ' + esc(orderId) + '.');
    });
  }
  function startVerified(){
    var name = ($('certName').value || '').trim();
    var coupon = (($('vbcCoupon') || {}).value || '').trim().toUpperCase();
    if(name.length < 2){ msg(ERR.invalid_name); return; }
    var btn = $('certGen'); btn.disabled = true; msg('Please wait&hellip;', true);
    auth().then(function(A){ return A.getSession().then(function(s){ return { A: A, s: s }; }); }).then(function(o){
      if(!o.s){
        try { sessionStorage.setItem(PENDING, JSON.stringify({ course: cfg.courseId, name: name, coupon: coupon })); } catch(e){}
        location.href = '/login.html?redirect=' + encodeURIComponent(location.pathname + '#certificate');
        return;
      }
      return fn({ action: 'status', course_id: cfg.courseId }).then(function(st){
        if(!st.ok) throw new Error((st.data && st.data.error) || 'server');
        if(st.data.certificate){ deliver(st.data.certificate); return; }
        if(st.data.subscriber){
          return fn({ action: 'plan', course_id: cfg.courseId, course_title: title(), name: name }).then(function(r){
            if(!r.ok) throw new Error((r.data && r.data.error) || 'server'); deliver(r.data.certificate);
          });
        }
        return fn({ action: 'order', course_id: cfg.courseId, course_title: title(), name: name, coupon: coupon }).then(function(r){
          if(r.status === 409 && r.data.certificate){ deliver(r.data.certificate); return; }
          if(!r.ok) throw new Error((r.data && r.data.error) || 'server');
          var d = r.data;
          return (window.Razorpay ? Promise.resolve() : loadScript('https://checkout.razorpay.com/v1/checkout.js')).then(function(){
            var rz = new window.Razorpay({
              key: d.key_id, order_id: d.order_id, amount: d.amount, currency: d.currency || 'INR',
              name: 'Verbatra', description: 'Verified certificate — ' + title(),
              prefill: { email: d.email || '' }, notes: { course: cfg.courseId }, theme: { color: '#1f3d30' },
              handler: function(){ msg('Payment received. Issuing your certificate&hellip;', true); claim(d.order_id, 0); },
              modal: { ondismiss: function(){ btn.disabled = false; msg('Payment cancelled. You can try again anytime.'); } }
            });
            rz.open();
          });
        });
      });
    }).catch(function(e){
      btn.disabled = false;
      var code = e && e.message;
      msg(ERR[code] || 'Something went wrong. Please try again, or email verbatra.legal@gmail.com.');
    });
  }

  function priceInfo(){
    // personalise the price line when signed in (subscriber / FIRSTBUY eligibility)
    auth().then(function(A){ return A.getSession(); }).then(function(s){
      if(!s) return;
      return fn({ action: 'status', course_id: cfg.courseId }).then(function(st){
        if(!st.ok) return;
        var p = $('vbcPrice'), n = $('vbcPriceNote'), cp = $('vbcCouponWrap');
        if(st.data.certificate){ if(p) p.innerHTML = 'Already issued'; if(n) n.textContent = 'You already have a verified certificate for this course. Press the button to download it again.'; if(cp) cp.style.display = 'none'; $('certGen').textContent = 'Download my certificate'; return; }
        if(st.data.subscriber){ if(p) p.innerHTML = 'Free <small>with your plan</small>'; if(n) n.textContent = 'Included with your Verbatra plan.'; if(cp) cp.style.display = 'none'; $('certGen').textContent = 'Get my verified certificate'; return; }
        if(!st.data.firstbuy_eligible && n) n.textContent = 'One-time payment. Free with any Verbatra plan.';
      });
    }).catch(function(){});
  }

  function render(target){
    css();
    var pending = null; try { pending = JSON.parse(sessionStorage.getItem(PENDING) || 'null'); } catch(e){}
    if(pending && pending.course !== cfg.courseId) pending = null;
    target.classList.add('vbc');
    target.innerHTML =
      '<h3>You&rsquo;ve completed ' + esc(title()) + '</h3>' +
      '<p class="vbc-sub">Show it off for free, or get a verified certificate with your name that anyone can check.</p>' +
      '<div class="vbc-grid">' +
        '<div class="vbc-card"><span class="vbc-tag free">Free</span><h4>Completion badge</h4>' +
          '<img class="vbc-badge-img" id="vbcBadgeImg" alt="Verbatra completion badge for ' + esc(title()) + '">' +
          '<p>A shareable image for LinkedIn or your profile. It shows the course and the month you finished &mdash; it carries no name or verification ID.</p>' +
          '<button type="button" class="vbc-btn pri" id="vbcShareBtn">Share my badge</button>' +
          '<button type="button" class="vbc-btn sec" id="vbcBadgeDl">Download badge</button>' +
          '<button type="button" class="vbc-btn sec" id="vbcCopyCap">Copy LinkedIn caption</button>' +
          '<a id="vbcShare" target="_blank" rel="noopener" hidden></a>' +
          '<p style="font-size:12px;margin-top:8px" id="vbcShareTip">On your phone this shares the badge straight to LinkedIn. On a computer it downloads the badge and copies a ready caption to paste.</p>' +
        '</div>' +
        '<div class="vbc-card pro" id="vbcPro"><span class="vbc-tag pro">Verified</span><h4>Verified certificate</h4>' +
          '<ul><li>Your full name on a PDF certificate</li><li>A unique ID that employers can verify on verbatra.com</li><li>Kept in your account to download anytime</li></ul>' +
          '<div class="vbc-price" id="vbcPrice">&#8377;499 <small>one-time</small></div>' +
          '<div class="vbc-note" id="vbcPriceNote">&#8377;349 with code FIRSTBUY on your first purchase. Free with any Verbatra plan.</div>' +
          '<label for="certName">Name on certificate</label><input type="text" id="certName" maxlength="80" autocomplete="name" placeholder="Your full name">' +
          '<div id="vbcCouponWrap"><label for="vbcCoupon">Coupon (optional)</label><input type="text" id="vbcCoupon" maxlength="20" placeholder="FIRSTBUY" autocomplete="off" style="text-transform:uppercase"></div>' +
          '<button type="button" class="vbc-btn pri vbc-go" id="certGen">Get verified certificate</button>' +
          '<p style="font-size:12px;margin-top:8px">You sign in with your email first. Payments by Razorpay. See <a href="/refund-policy.html">refunds</a>.</p>' +
          '<div class="vbc-msg" id="vbcMsg" role="status"></div><div id="certIdOut"></div>' +
        '</div>' +
      '</div>';
    var canvas = drawBadge();
    $('vbcBadgeImg').src = canvas.toDataURL('image/png');
    // redraw once the brand fonts are ready, so the badge never falls back to system fonts
    try { badgeReady().then(function(){ canvas = drawBadge(); $('vbcBadgeImg').src = canvas.toDataURL('image/png'); }).catch(function(){}); } catch(e){}
    $('vbcShare').href = vbLinkedIn(courseUrl());
    $('vbcBadgeDl').addEventListener('click', function(){ downloadBadge(canvas); });
    $('vbcCopyCap').addEventListener('click', function(){ vbCopyCaption(this, title(), courseUrl()); });
    $('vbcShareBtn').addEventListener('click', function(){ vbShareBadge(canvas, title(), courseUrl(), $('vbcShareTip')); });
    if(pending){ $('certName').value = pending.name || ''; $('vbcCoupon').value = pending.coupon || ''; }
    $('certGen').addEventListener('click', startVerified);
    priceInfo();
    if(pending){ try { sessionStorage.removeItem(PENDING); } catch(e){} setTimeout(startVerified, 300); }
  }

  function passedAlready(){
    try { var c = VBCourses.getCourse(cfg.courseId); return !!(c.quizzes && c.quizzes[cfg.quizId] && c.quizzes[cfg.quizId].passed); } catch(e){ return false; }
  }

  function boot(){
    cfg = readConfig();
    if(!cfg || !cfg.isFinal) return;
    // 1. replace the old certificate prompt whenever the quiz result shows it
    var res = $('quizResult');
    if(res && window.MutationObserver){
      new MutationObserver(function(){
        var old = res.querySelector('.cert-prompt:not(.vbc)');
        if(!old) return;
        try { var cc = VBCourses.getCourse(cfg.courseId); if(!cc.completed_at) VBCourses.updateCourse(cfg.courseId, { completed_at: new Date().toISOString() }); } catch(e){}
        var p = old.previousElementSibling;
        if(p && p.tagName === 'P') p.innerHTML = 'You have passed the final assessment for <b>' + esc(title()) + '</b>.';
        render(old);
      }).observe(res, { childList: true, subtree: true });
    }
    // 2. course already passed (returning visitor, or back from sign-in): show it above the quiz
    if(passedAlready()){
      var host = document.createElement('section');
      host.className = 'cert-prompt'; host.id = 'certificate'; host.style.margin = '24px auto';
      var anchor = document.querySelector('.quiz-body') || document.querySelector('.quiz-head');
      if(anchor && anchor.parentNode){ anchor.parentNode.insertBefore(host, anchor); render(host); if(location.hash === '#certificate') host.scrollIntoView(); }
    }
  }
  window.VBCertFlow = { render: function(el, c){ cfg = c; render(el); }, drawBadge: drawBadge, downloadBadge: downloadBadge, badgeReady: badgeReady, shareBadge: vbShareBadge, copyCaption: vbCopyCaption, shareCaption: shareCaption, linkedinUrl: vbLinkedIn };
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
