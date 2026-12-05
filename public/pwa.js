/* HYPHEN Cases — "make it an app" (shared by every case page).
   1. Registers the service worker (offline shell + cached case media).
   2. Once per phone, when the team reaches the case cover, offers to put the case on
      the home screen: one tap on Android/Chrome (the browser's own install prompt),
      a three-step walkthrough on iPhone/iPad (Safari has no install API).
   3. Hands the team code (and this phone's id) to the installed copy on iPhone, where
      the home-screen app does not share Safari's storage — the manifest Safari reads
      at "Add" time carries them in start_url, so the app opens straight into the case.
   4. Push: dormant until the server has VAPID keys (/api/push/key answers empty). */
(function () {
  const $ = s => document.querySelector(s);
  const EN = (document.documentElement.lang || '').toLowerCase().startsWith('en');
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const safari = ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|Instagram|FBAN|FBAV|Snapchat|Line\//.test(ua);
  const inApp = /Instagram|FBAN|FBAV|Snapchat|Line\/|Twitter|TikTok|WhatsApp/.test(ua);
  const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches;
  const dir = document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr';
  const G = (function(){try{return typeof GAME==='string'?GAME:''}catch(e){return ''}})() || (location.pathname.split('/')[1] === 'shaleh' ? 'shaleh' : location.pathname.split('/')[1] === 'villa' ? 'villa' : 'khalid');
  const title = (document.querySelector('meta[name="apple-mobile-web-app-title"]') || {}).content || (document.title || '').split('·')[0].trim() || (EN ? 'HYPHEN Cases' : 'قضايا HYPHEN');
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };

  /* ---- 1. service worker ---- */
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
  }

  /* ---- Chrome's install event (the page may already keep one in _installEv) ---- */
  let installEv = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEv = e; });
  const getEv = () => installEv || (typeof _installEv !== 'undefined' ? _installEv : null);
  window.addEventListener('appinstalled', () => { ls.set('hyphen_a2hs', 'installed'); note(EN ? '✓ Added — open it from the icon' : '✓ انضافت — افتحوها من الأيقونة'); });

  /* ---- 3. a manifest that carries the code to the home-screen copy ---- */
  function savedCode() {
    try { const p = JSON.parse(localStorage.getItem(G + '_pass') || 'null'); if (p && p.code) return p.code; } catch (e) {}
    try { const p = JSON.parse(localStorage.getItem('khalid_pass') || 'null'); if (p && p.code) return p.code; } catch (e) {}
    return '';
  }
  function pointManifest() {
    const link = document.querySelector('link[rel="manifest"]'); if (!link) return;
    const code = savedCode(); if (!code) return;
    const dev = ls.get('hyphen_dev') || '';
    const q = new URLSearchParams({ code, dev, lang: EN ? 'en' : 'ar' }).toString();
    link.href = 'm.json?' + q;                 // /game/m.json → /api/manifest?game=khalid
  }

  /* ---- small toast (no dependency on the page's own helpers) ---- */
  function note(txt) {
    const t = document.createElement('div');
    t.textContent = txt; t.dir = dir;
    t.style.cssText = 'position:fixed;left:50%;bottom:max(24px,env(safe-area-inset-bottom));transform:translateX(-50%);background:#1c2331;color:#fff;border:1px solid #2a3344;border-radius:14px;padding:12px 18px;font:500 15px Tajawal,Readex Pro,system-ui,sans-serif;z-index:1000;box-shadow:0 10px 30px rgba(0,0,0,.4);max-width:90vw;text-align:center';
    document.body.appendChild(t); setTimeout(() => t.remove(), 3200);
  }

  /* ---- 2. the offer, once per phone, on the case cover ---- */
  const T = EN ? {
    h: '📲 Make it an app',
    p: 'One tap puts <b>' + title + '</b> on your home screen: it opens full screen with no browser bar, loads faster, and looks better on the TV.',
    go: 'Add to home screen', later: 'Later', ok: 'Done',
    iosH: '📲 Add it to your home screen',
    s1: 'Tap the <b>Share</b> button at the bottom of Safari:', s2: 'Tap <b>View More</b> (or scroll the list):', s3: 'Choose <b>Add to Home Screen</b>, then <b>Add</b> at the top.',
    f: 'Then open the case from the icon — your code and progress come with it.',
    inapp: 'Open this page in Safari (tap ··· then “Open in browser”) to add it to your home screen.',
    other: 'Open the browser menu and choose <b>Install app</b> or <b>Add to Home screen</b>.',
  } : {
    h: '📲 خلّوها تطبيق',
    p: 'بضغطة وحدة تنحط <b>' + title + '</b> على الشاشة الرئيسية: تفتح على كامل الشاشة بدون شريط المتصفح، أسرع، وأحلى على التلفزيون.',
    go: 'حطّها على الشاشة الرئيسية', later: 'بعدين', ok: 'تمام',
    iosH: '📲 حطّوها على الشاشة الرئيسية',
    s1: 'اضغطوا زر <b>المشاركة</b> تحت بسفاري:', s2: 'اضغطوا <b>View More</b> (أو انزلوا بالقائمة):', s3: 'اختاروا <b>Add to Home Screen</b>، وبعدها <b>Add</b> فوق.',
    f: 'بعدها افتحوا القضية من الأيقونة — الكود وتقدّمكم يجون معاها.',
    inapp: 'افتحوا الصفحة بسفاري (اضغطوا ··· ثم «فتح بالمتصفح») عشان تقدرون تحطّونها على الشاشة الرئيسية.',
    other: 'افتحوا قائمة المتصفح واختاروا <b>تثبيت التطبيق</b> أو <b>إضافة إلى الشاشة الرئيسية</b>.',
  };
  const SHARE_SVG = '<svg viewBox="0 0 24 24" fill="none" style="width:22px;height:22px"><path d="M12 15.5V4.2m0 0L8.9 7.3M12 4.2l3.1 3.1" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M7.6 10.3H5.2v9.5h13.6v-9.5h-2.4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const step = (n, d, v) => '<div class="a2h-s"><span class="a2h-n">' + n + '</span><div><div class="a2h-d">' + d + '</div>' + (v || '') + '</div></div>';
  const iosSteps = () => '<div class="a2h">'
    + step(EN ? '1' : '١', T.s1, '<div class="a2h-bar"><i>‹</i><i>›</i><i class="hi">' + SHARE_SVG + '</i><i>☰</i><i>⧉</i></div>')
    + step(EN ? '2' : '٢', T.s2, '<img class="a2h-img" src="/img/a2hs_more.jpg" alt="">')
    + step(EN ? '3' : '٣', T.s3, '<img class="a2h-img" src="/img/a2hs_add.jpg" alt="">')
    + '<div class="a2h-f">' + T.f + '</div></div>';

  function canOffer() {
    if (standalone()) return false;
    if (ls.get('hyphen_a2hs')) return false;                // offered (or installed) before on this phone
    if (getEv()) return true;                               // Android / desktop Chrome: one tap
    if (ios) return true;                                   // iPhone/iPad: walkthrough (or "open in Safari")
    return false;                                           // other desktops: nothing to show
  }

  function offer() {
    if (typeof sheet !== 'function') return;
    ls.set('hyphen_a2hs', String(Date.now()));
    pointManifest();
    const body = '<h3>' + T.h + '</h3><div class="h">' + T.p + '</div>'
      + '<div class="acts"><button class="btn" id="pwaGo">' + T.go + '</button><button class="btn lite" data-close>' + T.later + '</button></div>';
    sheet(body);
    const g = $('#pwaGo'); if (!g) return;
    g.onclick = async () => {
      const ev = getEv();
      if (ev) {
        try { ev.prompt(); const r = await ev.userChoice; installEv = null; if (typeof _installEv !== 'undefined') { try { _installEv = null; } catch (e) {} }
          if (r && r.outcome === 'accepted') { ls.set('hyphen_a2hs', 'installed'); $('#modal').classList.remove('on'); note(EN ? '✓ Added — open it from the icon' : '✓ انضافت — افتحوها من الأيقونة'); }
        } catch (e) {}
        return;
      }
      let html;
      if (ios && inApp) html = '<h3>' + T.iosH + '</h3><div class="h">' + T.inapp + '</div>';
      else if (ios) html = '<h3>' + T.iosH + '</h3>' + iosSteps();
      else html = '<h3>' + T.h + '</h3><div class="h">' + T.other + '</div>';
      sheet(html + '<div class="acts"><button class="btn" data-close>' + T.ok + '</button></div>');
    };
  }

  /* show it when the case cover (#intro) comes on — i.e. the code has been accepted */
  function watch() {
    const intro = $('#intro'); if (!intro) return;
    let done = false;
    const check = () => { if (done || !intro.classList.contains('on')) return; pointManifest(); if (!canOffer()) { done = true; return; }
      // never on top of a sheet the page just opened; wait for a quiet moment
      const modal = $('#modal'); if (modal && modal.classList.contains('on')) { setTimeout(check, 1500); return; }
      done = true; setTimeout(offer, 900); };
    new MutationObserver(check).observe(intro, { attributes: true, attributeFilter: ['class'] });
    // the cover may already be on when this script runs (returning team)
    setTimeout(check, 1200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
  window.addEventListener('load', () => setTimeout(pointManifest, 2500)); // returning teams: Safari's "Add" (from the TV sheet, say) also carries the code

  /* also offered from the TV sheet / anywhere with data-a2hs-app */
  document.addEventListener('click', e => { const t = e.target.closest('[data-a2hs-app]'); if (t) { e.preventDefault(); ls.set('hyphen_a2hs', ''); try { localStorage.removeItem('hyphen_a2hs'); } catch (x) {} offer(); } });

  /* ---- 4. push (dormant until /api/push/key returns a key) ---- */
  async function pushSetup() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return;
    if (!standalone() && ios) return;                      // iOS only allows push inside the home-screen app
    if (Notification.permission === 'denied') return;
    let key = '';
    try { const r = await fetch('/api/push/key', { cache: 'no-store' }); const j = await r.json(); key = j && j.key || ''; } catch (e) {}
    if (!key) return;
    const reg = await navigator.serviceWorker.ready;
    const subscribe = async () => {
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(key) });
      await fetch('/api/push/subscribe', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sub, game: G, code: savedCode(), device: ls.get('hyphen_dev') || '', lang: EN ? 'en' : 'ar', standalone: standalone() }) });
      ls.set('hyphen_push', String(Date.now()));
    };
    if (Notification.permission === 'granted') { try { await subscribe(); } catch (e) {} return; }
    if (ls.get('hyphen_push_asked')) return;
    // asked once, from a button (browsers ignore permission requests without a tap)
    const ask = () => { if (typeof sheet !== 'function') return; ls.set('hyphen_push_asked', '1');
      sheet('<h3>' + (EN ? '🔔 Reminders' : '🔔 تنبيهات') + '</h3><div class="h">' + (EN ? 'We can nudge you when your join window is closing, and tell you when a new case is out.' : 'نقدر ننبّهكم قبل ما يسكّر وقت الانضمام، ونعلمكم أول ما تنزل قضية يديدة.') + '</div>'
        + '<div class="acts"><button class="btn" id="pushGo">' + (EN ? 'Allow' : 'موافقين') + '</button><button class="btn lite" data-close>' + (EN ? 'No thanks' : 'لا، شكراً') + '</button></div>');
      const b = $('#pushGo'); if (b) b.onclick = async () => { $('#modal').classList.remove('on'); try { if (await Notification.requestPermission() === 'granted') await subscribe(); } catch (e) {} }; };
    setTimeout(ask, 90e3);                                  // a minute and a half into the installed app
  }
  function b64ToU8(s) { const p = '='.repeat((4 - s.length % 4) % 4); const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); }
  window.addEventListener('load', () => setTimeout(() => pushSetup().catch(() => {}), 4000));
  window.hyphenPwa = { offer, pointManifest, standalone, pushSetup };
})();
