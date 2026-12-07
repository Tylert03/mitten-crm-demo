// Runs inside the local CRM's browser tab (see capture-server.cjs). capture('name') sends the screen as it stands to the
// receiver; captureStyles() sends every style rule the page uses, and the pictures those rules and the screen point at.
(() => {
  const HOME = 'http://localhost:5192';
  const send = (name, body) => fetch(`${HOME}/save?name=${encodeURIComponent(name)}`, { method: 'POST', body }).then((r) => r.text());

  window.capture = async (name) => {
    // Copy what the person typed or picked into the markup, so the still page shows it.
    for (const el of document.querySelectorAll('input,textarea,select')) {
      if (el.tagName === 'SELECT') for (const o of el.options) o.toggleAttribute('selected', o.selected);
      else if (el.type === 'checkbox' || el.type === 'radio') el.toggleAttribute('checked', el.checked);
      else if (el.tagName === 'TEXTAREA') el.textContent = el.value;
      else el.setAttribute('value', el.value);
    }
    const doc = document.documentElement.cloneNode(true);
    for (const el of doc.querySelectorAll('script,noscript,link[rel=modulepreload],link[rel=preload],link[rel=stylesheet],style,vite-error-overlay,[class^=holiday],[aria-label="Phone alerts"],next-route-announcer')) el.remove();
    doc.removeAttribute('data-holiday');
    for (const el of doc.querySelectorAll('canvas')) el.remove();
    const html = '<!doctype html>\n' + doc.outerHTML;
    return `${name}: ${await send(name + '.html', html)} bytes · ${location.pathname}`;
  };

  window.captureStyles = async () => {
    let css = '';
    for (const sheet of document.styleSheets) {
      let rules; try { rules = sheet.cssRules; } catch { continue; }
      css += `/* ${sheet.href ? new URL(sheet.href).pathname : 'inline'} */\n`;
      for (const rule of rules) css += rule.cssText + '\n';
    }
    const out = [`crm.css: ${await send('crm.css', css)} bytes`];
    const wanted = new Set();
    for (const m of css.matchAll(/url\((["']?)(\/[^"')]+)\1\)/g)) wanted.add(m[2]);
    for (const img of document.querySelectorAll('img[src^="/"]')) wanted.add(new URL(img.src).pathname);
    for (const link of document.querySelectorAll('link[rel~=icon][href^="/"],link[rel=apple-touch-icon][href^="/"]')) wanted.add(new URL(link.href).pathname);
    for (const p of wanted) {
      const r = await fetch(p); if (!r.ok) { out.push(`MISSING ${p}`); continue; }
      out.push(`${p}: ${await send('asset' + p.replace(/\//g, '__'), await r.blob())} bytes`);
    }
    return out.join('\n');
  };
  return 'capture ready';
})();
