// Streams "Head Back South" in small pieces so it stays sharp (each file on the host must be under 25 MB).
(function () {
  const video = document.getElementById('hbs-video');
  if (!video) return;
  const base = '/head-back-south/';
  const MIME = 'video/mp4; codecs="avc1.64002a,mp4a.40.2"';
  const useNative = () => { video.src = base + 'index.m3u8'; };
  const MS = window.MediaSource;
  if (!MS || !MS.isTypeSupported(MIME)) { useNative(); return; }

  let started = false;
  const start = async () => {
    if (started) return;
    started = true;
    try {
      const text = await (await fetch(base + 'index.m3u8')).text();
      const segs = [];
      let at = 0, dur = 0;
      for (const line of text.split(/\r?\n/)) {
        if (line.startsWith('#EXTINF:')) dur = parseFloat(line.slice(8));
        else if (line && !line.startsWith('#')) { segs.push({ url: base + line, start: at, end: at + dur, state: 0 }); at += dur; }
      }
      const ms = new MS();
      video.src = URL.createObjectURL(ms);
      await new Promise(r => ms.addEventListener('sourceopen', r, { once: true }));
      ms.duration = at;
      const sb = ms.addSourceBuffer(MIME);
      const wait = () => new Promise((ok, no) => {
        sb.addEventListener('updateend', ok, { once: true });
        sb.addEventListener('error', no, { once: true });
      });
      let current = null;             // the download in progress
      const load = async (url, seg) => {
        const ctl = new AbortController();
        const mine = current = { ctl, seg };
        let timer;
        const alive = () => { clearTimeout(timer); timer = setTimeout(() => ctl.abort(), 6000); };
        try {
          alive();                    // give up and retry if nothing arrives for 6 seconds
          const r = await fetch(url, { signal: ctl.signal });
          if (!r.ok) throw new Error(url + ' ' + r.status);
          const reader = r.body.getReader(), parts = [];
          for (;;) {
            alive();
            const { done: end, value } = await reader.read();
            if (end) break;
            parts.push(value);
          }
          return await new Blob(parts).arrayBuffer();
        } finally {
          clearTimeout(timer);
          if (current === mine) current = null;
        }
      };
      const loadRetry = async url => {
        for (let i = 0; ; i++) {
          try { return await load(url); } catch (e) { if (i > 3) throw e; }
        }
      };
      const init = await loadRetry(base + 'init.mp4');
      let done = wait();
      sb.appendBuffer(init);
      await done;
      let busy = false, fails = 0, skipped = false;
      const pump = async () => {
        if (busy) return;
        busy = true;
        try {
          for (;;) {
            const t = video.currentTime;
            const ahead = video.paused && !t ? 9 : 25;   // just the first few seconds until someone presses play
            const next = segs.find(s => !s.state && s.end > t && s.start < t + ahead);
            if (!next) break;
            const data = await load(next.url, next);
            if (t > 40) {               // free what was already watched
              done = wait(); sb.remove(0, t - 30); await done;
              segs.forEach(s => { if (s.start < t - 30) s.state = 0; });
            }
            done = wait(); sb.appendBuffer(data); await done;
            next.state = 1; fails = 0;
          }
          if (segs[segs.length - 1].state && ms.readyState === 'open' && !sb.updating) ms.endOfStream();
        } catch (e) {
          if (skipped) { skipped = false; setTimeout(pump, 0); }
          else if (++fails < 6) setTimeout(pump, 700);
          else document.getElementById('hbsStatus').hidden = false;
        }
        busy = false;
      };
      video.addEventListener('seeking', () => {
        const t = video.currentTime, seg = current && current.seg;
        if (seg && (seg.end <= t || seg.start >= t + 25)) { skipped = true; current.ctl.abort(); }
      });
      ['play', 'timeupdate', 'seeking', 'waiting'].forEach(e => video.addEventListener(e, pump));
      pump();
    } catch (e) {
      document.getElementById('hbsStatus').hidden = false;
    }
  };
  // Nothing downloads until the player is close to the screen.
  new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { o.disconnect(); start(); } }, { rootMargin: '300px' }).observe(video);
})();
