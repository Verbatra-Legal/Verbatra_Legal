/* Verbatra: UPI at checkout, for certificates and plans.
   - VBUPI.config(): Razorpay Checkout display settings. UPI first, everything else below it.
       Computers: UPI as a QR code. The old "type your UPI ID" flow was retired by NPCI on 28 Feb 2026 and Razorpay says
       to hide it so that the QR appears. Phones: UPI apps. iPhones keep the UPI ID option, which is still allowed there.
   - VBUPI.panel(): on computers, a box with our own QR code. The phone opens /pay.html, where the UPI apps work,
       and this page moves on by itself once the payment is in. */
(function(){
  'use strict';
  var ua = navigator.userAgent || '', touch = navigator.maxTouchPoints || 0;
  var ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1);
  var phone = ios || /Android|Mobi/i.test(ua);
  var small = Math.min(screen.width || 9999, screen.height || 9999) <= 600;

  function config(){
    var d = {
      blocks: { upi: { name: phone ? 'Pay by UPI' : 'Pay by UPI QR', instruments: [phone ? { method: 'upi' } : { method: 'upi', flows: ['qr'] }] } },
      sequence: ['block.upi'],
      preferences: { show_default_blocks: true }
    };
    if(!ios) d.hide = [{ method: 'upi', flows: ['collect'] }];
    return { display: d };
  }

  function css(){
    if(document.getElementById('vbu-css')) return;
    var s = document.createElement('style'); s.id = 'vbu-css';
    s.textContent = '.vbu-ov{position:fixed;inset:0;z-index:100000;background:rgba(3,6,14,.78);display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto}' +
      '.vbu{background:#0e1526;color:#eaf0ff;border:1px solid #2a3658;border-radius:16px;max-width:400px;width:100%;padding:24px;text-align:center;font-family:"Hanken Grotesk",Inter,Arial,sans-serif;margin:auto}' +
      '.vbu h3{font-family:Fraunces,Georgia,serif;font-weight:500;font-size:22px;margin:0 0 4px;color:#eaf0ff}' +
      '.vbu p{font-size:14px;line-height:1.55;margin:6px 0;color:#c9d3ec}.vbu .amt{color:#d8b36a;font-weight:700}' +
      '.vbu .qr{background:#fff;border-radius:12px;padding:12px;width:220px;height:220px;margin:14px auto;box-sizing:border-box}.vbu .qr svg{width:100%;height:100%;display:block}' +
      '.vbu button{font:inherit;font-size:14.5px;font-weight:600;border-radius:9px;padding:12px 14px;width:100%;cursor:pointer;margin-top:10px;border:1px solid #2a3658;background:transparent;color:#8fbcff}' +
      '.vbu button.x{border:0;color:#9aa4c2;padding:8px;margin-top:4px}.vbu a{color:#8fbcff}' +
      '@media print{.vbu-ov{display:none!important}}';
    document.head.appendChild(s);
  }
  function qrLib(){
    if(window.qrcode) return Promise.resolve();
    return new Promise(function(res, rej){
      var s = document.createElement('script'); s.src = '/verbatra-qr.js'; s.onload = function(){ res(); }; s.onerror = function(){ rej(new Error('qr')); };
      document.head.appendChild(s);
    });
  }
  function esc(t){ return String(t == null ? '' : t).replace(/[&<>"]/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); }

  /* o: { id, title, amount (Rs text), here(): open checkout on this computer, close(), check(): Promise<bool>, paid() } */
  function panel(o){
    return qrLib().then(function(){
      css();
      var url = location.origin + '/pay.html#' + o.id, q = window.qrcode(0, 'M'); q.addData(url); q.make();
      var ov = document.createElement('div'); ov.className = 'vbu-ov'; ov.id = 'vbuPanel';
      ov.innerHTML = '<div class="vbu" role="dialog" aria-modal="true" aria-labelledby="vbuH"><h3 id="vbuH">Pay by UPI</h3>' +
        '<p>' + esc(o.title) + (o.amount ? ' &middot; <span class="amt">' + esc(o.amount) + '</span>' : '') + '</p>' +
        '<div class="qr" role="img" aria-label="QR code that opens the payment page on your phone">' + q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }) + '</div>' +
        '<p>Scan with your phone&rsquo;s <b>camera</b> or Google Lens, not the scanner inside a UPI app. The payment page opens on your phone, and you pay there with any UPI app.</p>' +
        (touch > 1 && small ? '<p><a href="' + esc(url) + '">On your phone already? Open the payment page</a></p>' : '') +
        '<p id="vbuMsg" role="status">This page moves on by itself after you pay.</p>' +
        '<button type="button" id="vbuHere">Pay on this computer (UPI QR, card, netbanking)</button><button type="button" class="x" id="vbuX">Cancel</button></div>';
      document.body.appendChild(ov);
      var done = false, busy = false, n = 0;
      function stop(){ done = true; clearInterval(iv); document.removeEventListener('keydown', key); if(ov.parentNode) ov.parentNode.removeChild(ov); }
      function key(e){ if(e.key === 'Escape'){ stop(); o.close(); } }
      var iv = setInterval(function(){
        if(done || busy || document.hidden) return;
        if(++n > 150){ clearInterval(iv); var m = document.getElementById('vbuMsg'); if(m) m.textContent = 'Already paid? Refresh this page to continue.'; return; }
        busy = true;
        Promise.resolve(o.check()).then(function(ok){ busy = false; if(ok && !done){ stop(); o.paid(); } }, function(){ busy = false; });
      }, window.VBUPI_POLL || 6000);
      document.addEventListener('keydown', key);
      document.getElementById('vbuHere').onclick = function(){ stop(); o.here(); };
      document.getElementById('vbuX').onclick = function(){ stop(); o.close(); };
      document.getElementById('vbuHere').focus();
    });
  }
  window.VBUPI = { phone: phone, config: config, panel: panel };
})();
