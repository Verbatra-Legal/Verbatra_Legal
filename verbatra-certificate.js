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
  const GREEN = [31, 61, 48];
  const CREAM = [244, 239, 228];
  const GOLD = [168, 132, 63];
  const OXBLOOD = [122, 46, 38];
  const INK = [35, 33, 28];
  const INK_SOFT = [110, 105, 95];
  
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
  const sigData = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAASEAAACYCAYAAACrr18SAAAWvElEQVR4nO2dcaRW2bvHv5PjkMSRQxLjiOQwckh35M7NIYmMITkkQ5KbMSKJjEgiiZFIhjFySIZkyIgkfo5hfvldGRmSSA5JJOOm2zUy175/PHvNfs9617P2Wnuv/e79vu/3w2PXefde+9nvu/ez13rW8zwLIIQQQgghhBBCCCGEEEIIIYQQQgghhJB4NretACFkfPkXgCyXUy3rQggZAj5K3F7WcPuEkBFjVcK2fnb8bUfC9gkhxMsCiqGYEUIIGRjP0W+EplvViBAyVtg9IdfwjBBCGmED+ntBVYZjM/l2TRq1CCHjxHdYaYDWRx4/AeBXAMv58Z+lVI4QMtrsBLAdK43QuYjjP4O7J0XnNiEkmF7D8R4yRPsk4LjzAI5AN0JfNKEsIWT0uIeVxuNy4HGnoBugDMBrAF+nVpYQMlrsQb/x+FfgsZ87juWwjBASjW00pgKO2QAZupUZoC/Tq0sIGSVc0dL3A46byvcL6QntTK00IWR0+BTxw6dJAN87jtMkxKgRQsYUlzEpYw1Wlv4IkdWpFSeEtEuqLPr/sf7/z5L9ZwD8F4B/izzPtcj9CSFjwhfo77WsKznGjrDulT89n80k154QMvTYRuNHAIc9+38F3cgcB/DW8/kfjVwBIWSo+RErDcX1kv3Xwm1gAGA232pGKCQKmxAyRqyD21jMeY5x7f8UhQHyDdX+kfoCCCHDzQyAN1hpKL4vOeaBtf+L/O+T+XYVgKPQjdVvybQnhFRlI4rwnFa5CX1o5eIogEPWvs8AbLP2m1XazQD8lE59QkgFLgE4gZXP5eW2lLENSgZgt2f/3Y79tRigl8q+GdIW6SekLvshcW8XUYwGWnsoB8A59D+T37aljMtALMFtJNZBFke099dKwe5Q2k/d/ZvJtxMANiVum4weayExa9ch9+Iv0O/TJu7XtjkF4DQ6dJ3XHIrsgzuBdRLuKOl3nvYvOfbPINn3qTgF8UuN2s1C0nIs39rDkBB5BektjQLz0K9zYtDK7IA7UNFX5P6MY/8yXBe7p7LWBTcAPFHa/5CgfRLGOkjs2JZcush6+INoQ2UUmEH/db1AeYByY8R82VW6cMcgpTzsAMandRWH/432Ij8HVw1JzxFIobre7/si5Dd+3qJeNpOQSZAMwF3UN0AZgKsAPh7kRTSA1tNrjb8cCi0p+1507BvCesdxGYq4oipcUdq0ZVS60G2xCfLQXYTcF1rPs1dOoRvVNEPvkXHrEdnX8gfC6oc1wjcOhTK432auYVjMj+E6dqqi3oDUtg69YUKrRJJ+riHMceuSw2hn1RXfhEiZmBndVyX7HUT9Gd7tPf8eVCaBdj12iM1AeeRQyIWr8NnWiPM8dRz/OG83lmOOtsokpSN8HNiG4e01aC9XW8xkxkEUAbonIBVDtdQkIw9R38D2+jTbNEKXB3RuJ1pv4qC1n8sAxT7YG+Huyr+voPcBRR+fTFU4zziyGjKEvYx0RijDYHxFms+yVy4i3Al7FMAdT1t1CvV9cLT3skZ7IexznDODrBXYGnNwK2Vz0LHPYsVzlhm8EJYc7ZTJW9TzQY0LrtnSVNIUG/Ptr55zbwAwXbH9d0qbVWPSpqDXZj+LIv0pNVr1i1ZZglupfdZ+rsjnx5B4gxi0Lm5spOaXSjtlcjzyPOPGTuhvy175gOIhOgn5/bRcwV65gWZ+A3vhTlse1Wh7dX78kqPd2FWKDb97dD1fQ1cfHyvn+6uh8wWzF/1KfQeZhuzlhrXPC4g1r+KYe+44Z5XYEu1HvOz5rHWr33F81Q8ySLjDJRQvH/v3/wr6BIaRHUj7pn8G/yTFvQTn8K0wXMWnWTZr11QFUu15WNvQ+YJwzSIsW/t8A3cN6rkK55uD3DR1jYPmo8rgd0pehzxETXV3hx3NpxL7di7rlRxJo27puZYhL9oUuAIdb1ZoZxoyjPPpvSuBvjZa5sJcA+eK4jX0B9ngmomagZQAqIrd3musnK4sw/dmWgPgh1zYGwpnEXrvp8oQoWzIXJftkAfa1+NKhVZzK0P8hMc2uJ3STd+jVx3nOIhqPtmkuKZhe9MdpuEuyVHXUv/D0ebmiOMfO443sl7RuVdO1tQ/hNZC4CE9RTMbtdG3Yw+P0P893aipx0u4g2EziG8o5je3cbkSmnyItZ5WFcr8ZzNIG5V9Cf0R7hnkRd06Lv9MhmIW4RPlc1/96RBsH5OR0CWB1kEf1n0OKU+inSODRPSmZiMkH24HZJZmLZrpVpcxgf4aUT58Q4O6volZSE9Ka7+KkTMuhIdKm4dq6uxiQjlXFWO3xtOWEdsnWxeXn+4OJAi1dVwOsivWPk1ZT/vmvB1x7DqUR/H6ZiAyyFR0SlwpLU28kX243nZGXDOQO6FnVN9AOt+ZNsVd5ftpsge0ARJdfxdyf25CsXKwy+hVzX8sM0IZ0gUvnoP0/O32O1Fm2RX7k2HlcMz1+a+Jzu96aDdEHL9B0S9E3kDihlIwD7lBtaC2MxhcoOTnig7aA7rLs+8xx/5V2ek5T8zMjE/f2wn0PAh3D/tbz3lj7llAhnBl9+frepexAl+Sdx2/bhI2oH+VjQzSFTTK2Z89THh+U1CqV7YgPABsHaoFLRo5m+Yy/s7S9klZze4UTEISETUd7jqO0XxndXw1Lj4BcMGjW6jj22dkb9fU0WdofEm7selArqKALilb8SaEoxAXgav9VLOGtdgCt3Jm2tHlU0k9hnQ9wIcijg/NEXJJilKWoctgDwqTC+USuwfrKu9ppClflubHC/GBzEOfFZ1PoJsWzOeTKgs2aH5YW1KUoPFFv3+ZoP0k+B4aVxRqSrZCdy7GYK8UEiopGOS5fExAgvJc8VxG1ljHaIGJTQWubYf0AlwP4WOURx8fchxnfE0p/HtVqi0uVzjPb4Ftu3qusbhig96gG2VW/uYW3BZyFu6ufepiTlq4fRUGYYTuw5/Q6JJfUS9tIASzbItPeh9UX4+pSXyZ6b7I5lm4w0n+QPV8MJvVHt00ifWb3YHcQ6Ht1zFE2gvpJ3SoDrvmD1iGKGn3MOxZsxRo3cUqTlGtV+WSx5Cb+oCjnal8a94WZpra51xtwuCFEpI5nmGl76INPQ1fQw/W09BmxO4gbU3k2N81NmI69gVWx0G96GivE3FBNq5QdMAdTLjYkA5LjnPFPhDb4I8LsqV3SGCKVxn/1BSKt5WrBlIVORN5PTFo4fiaDm0ZS8Mk9PCJM+g3Kjuh1zYKDcQMocrvGsNtuKOWy6TK8FgLhnyF/mF5q2jZ0rvQnzXfVKbtJshD75qZCMVXvqEr0hRPoS9e2StPUERQt2mADFs9etxy7KvFGZ1IqFPTv2sVA5ShmtE4rrQ1X6GtxrGV9N3Qg9Qjg+5snIW8HT+DOwiri3Kpxnfj416EDrfhX4xy0GiF513flcs/+SShLkcUXXwSEx+0AH810APoXwjCSKxfSKsZlKEIvOwM2tvINY3aNK7u+Yyy7xXoP1gbcg7S/fUNi5qYcfoB7jgvn8T6YppES+c47thXu56UJXtjf/cYv6VvqvyPAB1iZv+0F3PdVKtG8MVF2FXfmkYLBut9eEODvDL0J2M2YbR+gTi4Tfa/L5CuiaqOIcOwUGkLbXZ0FkUw3aSyz1cJ9Siro1T3u9sfeLwrxyum/LEv9quNBQdK0R5Mu4u/FWkdgC5mHef9GRIM+DFWrrBaJvcAPIAYhe0oCqYtoIgefY+4mYpLEINzHCvfgHZ+j3b8SwC7K343Lu7CHXE+TAYIEF+j5u8xaHrfTqhHaNCpS35AfyXSXnzJr2+x8kWrOZRD0yu03uW5wOMHziLcCttLncwPUCdbl5ib45CjvRnPuc5Bxsh7IEZmHcTQbMq3VfJqXkM37r4btcp5Uhigto3QHPQH53S+j6Z3ilmeQ572U36PWq/1sWNf134hvWifX+vHgONbo+yL3Yy0xaF8VFnGx/iSUpc+qIpv1idD/R6lMZxakfRhMkC9uHQ7A38Q5tma51yft5HKCD2AOxLZd0+40qC0fcvSOLRYqjclx7VKiFNzkA/38QB9bJlGx+Iecly6/oF6Rd4138ioGqEMEkPmK2BXpdTIAqrdayHiMipTnv3huAbfBIfGVviTlzvLHMq/1N/QbD3mWYjXPuaH7nTXMiflgz+NsIdmAf6Stl2+MbV15N7D7/s6izCH6w4UtZbqLGn0LfwZ9c8gPVXjKyz7PTQWlf1Pw51jtw66z/Q9BrewYjQhN2xTcQWTkCBDV2S2T94ifZmJJvCtOBFbTGoB5TVo7kKGLmWrhvZK1eVqmmAv3C+jZchEg1Yi1shRFCkU2yGrgKyH/A5lQ+QyeQV5yC/n7YceFzLSmFG+D1dOpxE7Pmoa/oDdQ8o5OkHZWk0ZZGoxFTP59hTic2iayFtrkiPQg8auIqzI2RH4l7Jx3ciL8JdTNbIX3Xs7apUpbyHcgWzSkB4E7h8idiH4/age/dwrvlIyvt99DisnTfbA7yMcRD31ytyG/0tKFRK/CjINGzNUsKWzU4wefNejVSPo7Z2EvCQy6/jQTPCUMTap0BJxdyIuOTmVvIN/TbG6OvmM0KkA3YDyfMkUNbMapawUaJXKbhOQ8f0yiqFW3bfSXxiOIZjNZujd6mdw16K5rOzvEi0ptmzm7ALSxiylQnvwzOzOnPJ5k1I2m1lW71qTkJVYynxXJ1BeIK3JxOkkaJnJGeLyckxezGEUwYChhZt6ZRZ68fqqBcXbZBXKI3HvQd5qMblLF1Eko7ooO/5yuktMzln063sLxQJ9qaoaLJV8/jvCV36JOe8WxEVA13mBL0acpzXKLtDlMzDRx+YHCq1lo8l3EItu57XY+6UoddkWKR6aXinLIwoZ9naVMn0Po/70+jL6A3JtqTIKKDvvMchLOoY9iJ+8GYbf+W983T0tOa/KjJZLdkFf+2sT3N3MYaVsbfZQOZ+3VRZ5XdbOT8muLD1noevdO4Q5gyLF4Sn8iwnug/Q0pyG9qtfwT/tXLQC/KpfetlL5ZGLvlaaqNiTHty6XcQRvgvxwZWt8hchrhK977UpLSJkxPWjK/G9l8gHhCbBlvdOuRJdraHq7mIE480+i8N+Y2ay7EFeBMSrvEVaPPBUxy5qHEDMj1/rSzqFoS4G8hBidHYgvFWHLC8gb6AFkWjF0Wtie3v7g330o+Br+ZWVc8mfFcw3iIWsC31DyLuJDRj6Fvr6e617tMvMovwafr7CT+C5mqeTzENmF6smvrqqPvkLow8IkZDgUUg3yOmSYEUvZ8C9l7FcT+IpyxRjRtXCXL9YkZZXGpghZdXio8L2Vq049ZnAXj6+C3a5d9nPY+Rz9SbuanyyWYe0JAeV1o8o4j7gefKeD+SxOQvd/Dd0M8hxkuKW9EVKUTd2IYjz+GeKN0zA+QF3B97t0LVLaRUjUdy/r4C9dq8kLhE/Fd4WnkNk9O1BxmIzp32gRnw8gBuSR8nmsXIU4BfdDwu/nA/VbdLTVyRKVHURzwC5iMEtS12UKsv5d6Msutr7SWwyR81bhAvwR3UOBtja4WQL4LIohW9VVTjXZhrC6uZet4x5hBL74hjkO/3cfG6vSJinvuQzSI5+Fv9gdGRC+vKTvrH1NslyGal1en9xCsbigzbRyTJWFEccNXyzXMCUD18k3tOV7DJcBHgtcP9RSwHH3UeT5/IZqKRq2mDrD1yEzR4Ylx753qlzsGLEf+rT0B4THanWJqvfVw/z4mcGqS0LwFRKbD2xjN8Qh2FvS8hIk0PFPlCfXlb21fJ83tRjjqODLru5yxLSLTRBn+m7E30cXWtCXBKKVCr2KtFPht5B2aZpeOZJQz1HDV9JjWNkKeTmF1Fj6AYVvk3QU3w/YBFcQHrkaKveh1+UZdwb9+w6aM+jvzX8LMVI3PceRDtHWTTqHIvz8BcQpXccQuZZMIfr3dQ3pc5raxBSBu9iqFiSaW9Cn3I8PSIfewMWy9aV8cgrDF2w2CHzf2USLehECwJ8I96w9tf4mxgh1PQ+qLR5B/84GtY4cIV60G7TJ5X1i+AThhugbDOe0c1OsgswoPUP/d1UlIZaQ5CxjOHoWvvWdRtHZmhrX91SlYiAhydGiaR/6DmqBDQgvBvYN6BuyOQlJvdkI+X4I6QRlBdW7yCmEzaIxbsjNMGTNkzFDe4ivoihk30V8hcDut6gXIWPNqsj9ywpgd7kw0r8D+A/lMwYtEjIkTEDvTbzxHNclfoSUes0gUbLn21WHkPHmo8j9fX6f2LYIISR6OPZ/ns/Wez4jhJDa7IZerf+rFvUihIwJvlUMhrHgNyFkCHGF8meQms+EENIoP8EfI0QIIY2irVE+LFPzhJAhxrc08C8t6kUIGRPmoRuhfSiW9SGEkORMQ1an0IzQcmuaEULGhtsYvux5QsiI8ClogAghLeMzQnPtqUUIGQduQl+Rk2s0EUJc7EXicsBamdS7ANamPBEhZCR4AbERD5CwPPBpFGkbTyDryBNCiE3jvuPTkGl7Qkjz3GhbgQrY7htW2SBkCFmALE89jDPRewAchuj8FlxEgpDOsxey4ORdAN9Bn4leyj8nhBAvM/n2cM/fZgGsgThpd0LW6fMZHE32NK49IaSzbARwDLLS8A0A2yEr0CxAlpRC/tk7AHcgRkNbLLSqfNHsJRJCBs18vj2db3dD6qWfA/Ah35oZ4ZTGpKpcSHz9hJABcALSg3gEMTYXIQt1noU82A/hfuDfKX9vSw4m/l4IIQk5AfG73AHwPVY+vN+gWePwHoUhc630+8767HW+vQhZovwVitkkM4wzlSv25td3C8BUkm+KEFKJNT3//hXAAchDamJSTqIZA7Pc8+9ZAKdyHU706LIx//dCvj0CGdKZHtdpyLAOKJbG2pFvXTF3xyEG57jvCyGE1GdLvp23/r4fkpdonLp38+0TAL8jvbPXyMt8eznXY9bSa6LW1RJCWmUfgEOQPERADM02yAIK79HcUOlNvr2Sb+/n22M9egESp0MIGXJmAGyA+Dm2QNaqm0Axw9SUmJmrK9bff8h1mGvukgkhbfEVgE8A3IMsJ34O4sf4gGYNznUAzyG+lAyyCMMTMH6GkJFmM8TgbM7/v4BmezX7IA7fXQCO5ufMUMwUsYIDIWOAccJ+jJW+lRj5Pd+a3tFzyNTz0fz/tyAzS8bQGE6AEDKS2LM763v+/QWArRDjcA3xBseOzTEr9u7P2ze9KAN7M4SMOFvzre0rOQCpemeSJ7/NtyaALkQO5tslSC/nDIBFiFOaEDJG7IA4gxchOU9P87/vgxgJY2jqTIGbNkxEsJnaJoSMCavz7RVItO4jAD9DDMIcqvlqyuQlZPhk+2oIIWPCLsh6b8bANBnMZ3o3pljWZNMXRwjpFpOQOJt7kOC6s2jW4NyE9HTWoPAbEULGjDOQFAaT3e3KvE4p1yBOZELImHMBkhndpMExJSD+hAQVmpibqYavjRDSUUywX9NyAZJdvgniUyKEjClHIPVjzDCoCYNzCxKf8yWKrHRCCMEFpDc4JvWBazcRQvrYiCLVIYU8zbef5e2vHdB1EEKGiFWQ9ITnqG90jkFqCq9GkVvFaXNCiJNpSA8lQ7WaOQuQafJNkNyrQyiq+hFCiJMZSOb5MsKjlj9ApuF/hGSK34OUMSWEkGBeo1hlwWzLxJSyOD9wbQkhI0fMaptH0L9aBCGEVMZU/dPkFSQAkTWNCSGNYRudDEV94wXtIEJIPB+1rUBHeQTgvyE9nv8E8L8AHrSoDyGEEEIIIYQQQgghhBBCCCGEEEIIIXX4fzZJPs7QBDb8AAAAAElFTkSuQmCC";
  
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
  doc.setFillColor.apply(doc, GREEN);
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
  const NAVY = [28, 42, 74];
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
    // A medal-shaped badge (rosette + ribbon tails) on a transparent background.
    var S = 1200, c = document.createElement('canvas'); c.width = S; c.height = S;
    var x = c.getContext('2d'), cx = S / 2, cy = 500;
    var SERIF = "Fraunces, 'Playfair Display', Georgia, serif", SANS = "'Hanken Grotesk', 'Helvetica Neue', Arial, sans-serif";
    function gold(y0, y1){ var g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#f6e4ad'); g.addColorStop(.35, '#dcbf7e'); g.addColorStop(.6, '#b38a3a'); g.addColorStop(1, '#7d5f24'); return g; }
    function arcText(txt, r, mid, top, gap){
      // characters along a circle; top=true reads left-to-right over the top
      var widths = [], tot = 0, i;
      for(i = 0; i < txt.length; i++){ var w = x.measureText(txt[i]).width + gap; widths.push(w); tot += w; }
      var ang = mid - (top ? 1 : -1) * tot / r / 2;
      for(i = 0; i < txt.length; i++){
        var half = widths[i] / 2 / r; ang += (top ? 1 : -1) * half;
        x.save(); x.translate(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
        x.rotate(ang + (top ? Math.PI / 2 : -Math.PI / 2)); x.fillText(txt[i], 0, 0); x.restore();
        ang += (top ? 1 : -1) * half;
      }
    }
    x.textAlign = 'center'; x.textBaseline = 'middle';

    // ribbon tails (behind the medal)
    function tail(sd){
      var x0 = cx + sd * 120, g = x.createLinearGradient(x0, 760, x0 + sd * 140, 1150);
      g.addColorStop(0, '#9c3d33'); g.addColorStop(1, '#5e1f19');
      x.save(); x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 24; x.shadowOffsetY = 10;
      x.beginPath(); x.moveTo(x0 - sd * 95, 760); x.lineTo(x0 + sd * 95, 760);
      x.lineTo(x0 + sd * 215, 1150); x.lineTo(x0 + sd * 140, 1095); x.lineTo(x0 + sd * 60, 1170); x.closePath();
      x.fillStyle = g; x.fill(); x.restore();
      x.strokeStyle = 'rgba(246,228,173,.75)'; x.lineWidth = 3;
      x.beginPath(); x.moveTo(x0 - sd * 70, 770); x.lineTo(x0 + sd * 74, 1140); x.moveTo(x0 + sd * 70, 770); x.lineTo(x0 + sd * 190, 1125); x.stroke();
    }
    tail(-1); tail(1);

    // scalloped rosette edge
    x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 50; x.shadowOffsetY = 18;
    x.beginPath();
    var N = 36, R1 = 440, R2 = 412;
    for(var k = 0; k <= N * 2; k++){
      var a = k / (N * 2) * Math.PI * 2 - Math.PI / 2, rr = k % 2 ? R2 : R1;
      if(k === 0) x.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      else x.quadraticCurveTo(cx + Math.cos(a - Math.PI / (N * 2)) * (rr + (k % 2 ? 18 : -6)), cy + Math.sin(a - Math.PI / (N * 2)) * (rr + (k % 2 ? 18 : -6)), cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    x.closePath(); x.fillStyle = gold(cy - 440, cy + 440); x.fill(); x.restore();
    // fine ridges on the gold edge
    x.strokeStyle = 'rgba(125,95,36,.35)'; x.lineWidth = 1.5;
    for(k = 0; k < 144; k++){ var aa = k / 144 * Math.PI * 2; x.beginPath(); x.moveTo(cx + Math.cos(aa) * 392, cy + Math.sin(aa) * 392); x.lineTo(cx + Math.cos(aa) * 408, cy + Math.sin(aa) * 408); x.stroke(); }

    // outer green ring with arc lettering
    var ring = x.createRadialGradient(cx, cy - 120, 40, cx, cy, 390); ring.addColorStop(0, '#2c5644'); ring.addColorStop(1, '#14291f');
    x.beginPath(); x.arc(cx, cy, 385, 0, Math.PI * 2); x.fillStyle = ring; x.fill();
    x.beginPath(); x.arc(cx, cy, 372, 0, Math.PI * 2); x.strokeStyle = gold(cy - 372, cy + 372); x.lineWidth = 3; x.stroke();
    x.beginPath(); x.arc(cx, cy, 300, 0, Math.PI * 2); x.strokeStyle = gold(cy - 300, cy + 300); x.lineWidth = 5; x.stroke();
    x.fillStyle = '#f3dfa6'; x.font = '700 34px ' + SANS;
    arcText('VERBATRA · COURSE COMPLETED', 336, -Math.PI / 2, true, 9);
    x.font = '700 28px ' + SANS;
    arcText(('COMPLETED ' + (when || monthYear())).toUpperCase(), 336, Math.PI / 2, false, 8);
    [Math.PI, 0].forEach(function(a2){ x.save(); x.translate(cx + Math.cos(a2) * 336, cy + Math.sin(a2) * 336); x.rotate(Math.PI / 4); x.fillStyle = '#d7b979'; x.fillRect(-9, -9, 18, 18); x.restore(); });

    // inner disc
    var inner = x.createRadialGradient(cx, cy - 140, 30, cx, cy, 300); inner.addColorStop(0, '#2f5b48'); inner.addColorStop(1, '#173126');
    x.beginPath(); x.arc(cx, cy, 296, 0, Math.PI * 2); x.fillStyle = inner; x.fill();
    x.save(); x.globalAlpha = .08; x.strokeStyle = '#d7b979'; x.lineWidth = 1;
    for(var r = 40; r < 296; r += 12){ x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.stroke(); }
    x.restore();

    // star + wordmark
    x.fillStyle = gold(cy - 230, cy - 170);
    x.beginPath();
    for(k = 0; k < 10; k++){ var sa = -Math.PI / 2 + k * Math.PI / 5, sr = k % 2 ? 13 : 32; x.lineTo(cx + Math.cos(sa) * sr, cy - 200 + Math.sin(sa) * sr); }
    x.closePath(); x.fill();

    // course title, sized to fit the disc
    var T = t || title(), size = 64, lines;
    do { x.font = '600 ' + size + 'px ' + SERIF; lines = wrap(x, T, 440); size -= 4; } while((lines.length > 3 || lines.some(function(l){ return x.measureText(l).width > 470; })) && size > 34);
    size += 4; var lh = size * 1.12, ty = cy + 10 - (lines.length - 1) * lh / 2;
    x.fillStyle = '#ffffff';
    lines.slice(0, 3).forEach(function(l, i){ x.fillText(l, cx, ty + i * lh); });

    // divider + tagline
    var yb = ty + (Math.min(lines.length, 3) - 1) * lh + size * 0.95;
    x.strokeStyle = 'rgba(215,185,121,.85)'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(cx - 110, yb); x.lineTo(cx - 16, yb); x.moveTo(cx + 16, yb); x.lineTo(cx + 110, yb); x.stroke();
    x.save(); x.translate(cx, yb); x.rotate(Math.PI / 4); x.fillStyle = '#d7b979'; x.fillRect(-6, -6, 12, 12); x.restore();
    x.fillStyle = 'rgba(244,239,228,.85)'; x.font = '600 24px ' + SANS;
    x.fillText('verbatra.com', cx, yb + 44);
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
