/* City of Legends — lightweight performance monitor
 * Monitors frame rate, frame stalls, long tasks, JavaScript errors and WebGL loss.
 * Local-only: no telemetry or network requests. Safe to include before game.js.
 */
(() => {
  'use strict';
  if (window.CityPerformanceMonitor) return;

  const CFG = {
    sampleMs: 1000,
    lowFps: 25,
    mediumFps: 40,
    consecutiveSamples: 3,
    stallMs: 100,
    maxEvents: 80
  };

  const state = {
    fps: 0, frameMs: 0, callbackMs: 0, lowFpsSeconds: 0,
    stalls: 0, longTasks: 0, errors: 0, webglLost: 0,
    severity: 'good', startedAt: performance.now(),
    lastFrame: 0, frames: 0, events: [], mapCanvasSeen: false,
    mapReady: false, lastSample: performance.now()
  };

  function addEvent(type, detail) {
    const item = { time: new Date().toISOString(), type, detail: String(detail || '').slice(0, 220) };
    state.events.push(item);
    if (state.events.length > CFG.maxEvents) state.events.shift();
    window.dispatchEvent(new CustomEvent('city-performance-event', { detail: item }));
  }

  function setSeverity(level, message) {
    state.severity = level;
    if (message) addEvent(level, message);
    render();
  }

  function render() {
    const el = document.getElementById('city-perf-monitor');
    if (!el) return;
    const color = state.severity === 'critical' ? '#ff5d5d' :
      state.severity === 'warning' ? '#ffc247' : '#72e6a1';
    el.style.borderColor = color;
    const fps = Math.round(state.fps);
    el.querySelector('[data-perf-main]').textContent = fps + ' FPS · ' +
      (state.severity === 'critical' ? 'تقطيع شديد' :
       state.severity === 'warning' ? 'الأداء منخفض' : 'الأداء جيد');
    el.querySelector('[data-perf-main]').style.color = color;
    const details = el.querySelector('[data-perf-details]');
    details.textContent = 'زمن الإطار: ' + state.frameMs.toFixed(1) + 'ms' +
      '\nتوقفات طويلة: ' + state.stalls +
      '\nمهام طويلة: ' + state.longTasks +
      '\nأخطاء: ' + state.errors +
      '\nفقد WebGL: ' + state.webglLost;
  }

  function installUI() {
    if (document.getElementById('city-perf-monitor')) return;
    const el = document.createElement('button');
    el.id = 'city-perf-monitor';
    el.type = 'button';
    el.setAttribute('aria-label', 'مراقبة أداء اللعبة');
    el.style.cssText = 'position:fixed;right:8px;top:calc(env(safe-area-inset-top,0px) + 8px);z-index:9999;max-width:190px;padding:6px 9px;border:1px solid #72e6a1;border-radius:9px;background:rgba(8,12,18,.84);color:#fff;font:11px monospace;text-align:right;direction:rtl;line-height:1.5;white-space:pre-line;box-shadow:0 2px 9px #0005;cursor:pointer';
    el.innerHTML = '<span data-perf-main>جاري قياس الأداء…</span><span data-perf-details style="display:none;margin-top:4px;color:#e6edf3"></span>';
    el.addEventListener('click', () => {
      const d = el.querySelector('[data-perf-details]');
      d.style.display = d.style.display === 'none' ? 'block' : 'none';
    });
    document.body.appendChild(el);
    render();
  }

  // Wrap RAF before game.js starts so the game loop is observed without changing its callback.
  const nativeRAF = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = function (callback) {
    return nativeRAF(function (timestamp) {
      const now = typeof timestamp === 'number' ? timestamp : performance.now();
      if (state.lastFrame) {
        const delta = now - state.lastFrame;
        state.frameMs = delta;
        if (delta >= CFG.stallMs) {
          state.stalls++;
          addEvent('frame-stall', 'توقف إطار لمدة ' + Math.round(delta) + 'ms');
        }
      }
      state.lastFrame = now;
      state.frames++;
      const start = performance.now();
      try { callback(timestamp); }
      finally { state.callbackMs = performance.now() - start; }
    });
  };

  function sample() {
    const now = performance.now();
    const elapsed = Math.max(1, now - state.lastSample);
    state.fps = state.frames * 1000 / elapsed;
    state.frames = 0;
    state.lastSample = now;

    if (state.fps < CFG.lowFps) state.lowFpsSeconds++;
    else state.lowFpsSeconds = 0;

    if (state.lowFpsSeconds >= CFG.consecutiveSamples) {
      setSeverity('critical', 'معدل الإطارات منخفض باستمرار: ' + Math.round(state.fps) + ' FPS');
    } else if (state.fps < CFG.mediumFps) {
      setSeverity('warning');
    } else {
      setSeverity('good');
    }
    render();
  }

  function installObservers() {
    if ('PerformanceObserver' in window) {
      try {
        const observer = new PerformanceObserver(list => {
          for (const entry of list.getEntries()) {
            state.longTasks++;
            addEvent('long-task', 'مهمة حجبت الصفحة لمدة ' + Math.round(entry.duration) + 'ms');
          }
          render();
        });
        observer.observe({ entryTypes: ['longtask'] });
      } catch (_) {}
    }

    window.addEventListener('error', event => {
      state.errors++;
      addEvent('javascript-error', event.message || 'خطأ JavaScript');
      render();
    });
    window.addEventListener('unhandledrejection', event => {
      state.errors++;
      addEvent('promise-error', event.reason && event.reason.message ? event.reason.message : event.reason);
      render();
    });

    const watchCanvas = () => {
      document.querySelectorAll('canvas').forEach(canvas => {
        if (canvas.dataset.cityPerfWatched) return;
        canvas.dataset.cityPerfWatched = '1';
        state.mapCanvasSeen = true;
        canvas.addEventListener('webglcontextlost', event => {
          event.preventDefault();
          state.webglLost++;
          setSeverity('critical', 'فُقد اتصال WebGL — قد تتوقف الرسوميات');
        });
        canvas.addEventListener('webglcontextrestored', () => {
          addEvent('webgl-restored', 'تمت استعادة WebGL');
          render();
        });
      });
    };
    watchCanvas();
    const mo = new MutationObserver(watchCanvas);
    mo.observe(document.documentElement, { childList: true, subtree: true });

    window.addEventListener('load', () => {
      state.mapReady = !!document.querySelector('canvas');
      addEvent('page-loaded', state.mapReady ? 'تم تحميل الصفحة وظهرت لوحة الرسم' : 'اكتمل تحميل الصفحة ولم تظهر لوحة الرسم بعد');
      render();
    }, { once: true });
  }

  window.CityPerformanceMonitor = {
    getReport() {
      return {
        fps: Math.round(state.fps),
        frameMs: Number(state.frameMs.toFixed(1)),
        callbackMs: Number(state.callbackMs.toFixed(1)),
        stalls: state.stalls,
        longTasks: state.longTasks,
        errors: state.errors,
        webglLost: state.webglLost,
        severity: state.severity,
        mapCanvasSeen: state.mapCanvasSeen,
        mapReady: state.mapReady,
        events: state.events.slice()
      };
    },
    clear() {
      state.events.length = 0;
      state.stalls = state.longTasks = state.errors = state.webglLost = 0;
      render();
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', installUI, { once: true });
  } else installUI();
  installObservers();
  setInterval(sample, CFG.sampleMs);
})();