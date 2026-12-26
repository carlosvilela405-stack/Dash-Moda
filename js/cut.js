// Recorte da roupa no próprio aparelho (modelo U²-Net, em recorte/). Só é baixado quando a primeira foto chega.
// Cut.mask(canvas) devolve a opacidade de cada ponto (0 a 255), ou null se o modelo não puder rodar ou ficar em dúvida.
(function () {
  const N = 320; let ready;
  const base = new URL('recorte/', document.baseURI).href;
  function load() {
    return ready ||= (async () => {
      if (location.protocol === 'file:') throw 0;
      const [ort, bin] = await Promise.all([import(`${base}ort.wasm.min.mjs`), fetch(`${base}modelo.bin`).then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); })]);
      ort.env.wasm.wasmPaths = base; ort.env.wasm.numThreads = 1;
      const s = await ort.InferenceSession.create(new Uint8Array(bin), { executionProviders: ['wasm'] });
      return { ort, s };
    })().catch((e) => { ready = null; throw e; });
  }
  async function mask(src) {
    let m; try { m = await load(); } catch { return null; }
    const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, N, N);
    const p = g.getImageData(0, 0, N, N), x = new Float32Array(3 * N * N), mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225];
    let top = 1; for (let i = 0; i < p.data.length; i += 4) top = Math.max(top, p.data[i], p.data[i + 1], p.data[i + 2]);
    for (let i = 0; i < N * N; i++) for (let k = 0; k < 3; k++) x[k * N * N + i] = (p.data[i * 4 + k] / top - mean[k]) / std[k];
    const out = (await m.s.run({ [m.s.inputNames[0]]: new m.ort.Tensor('float32', x, [1, 3, N, N]) }))[m.s.outputNames[0]].data;
    let lo = 1, hi = 0, sure = 0, doubt = 0; for (const v of out) { if (v < lo) lo = v; if (v > hi) hi = v; }
    for (let i = 0; i < N * N; i++) {
      const v = (out[i] - lo) / (hi - lo || 1); if (v > 0.75) sure++; else if (v > 0.25) doubt++;
      p.data[i * 4 + 3] = Math.max(0, Math.min(1, (v - 0.3) / 0.4)) * 255;
    }
    if (doubt > sure * 0.16) return null;
    g.putImageData(p, 0, 0);
    const d = document.createElement('canvas'); d.width = src.width; d.height = src.height; const h = d.getContext('2d', { willReadFrequently: true });
    h.imageSmoothingQuality = 'high'; h.drawImage(c, 0, 0, d.width, d.height);
    const a = h.getImageData(0, 0, d.width, d.height).data, r = new Uint8Array(d.width * d.height); for (let i = 0; i < r.length; i++) r[i] = a[i * 4 + 3];
    return r;
  }
  window.Cut = { mask, isReady: () => !!ready };
})();
