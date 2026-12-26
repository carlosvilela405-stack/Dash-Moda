// Previsão de 7 dias da Open-Meteo (gratuita, sem chave). Só a cidade é enviada.
(function () {
  async function get(url) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 12000);
    try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error('rede'); return await r.json(); }
    catch { throw new Error('Não consegui falar com o serviço de previsão. Tente de novo ou toque no clima de um dia para informar à mão.'); }
    finally { clearTimeout(t); }
  }
  async function findCity(name) {
    const q = name.split(',')[0].trim();
    const j = await get(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=pt&format=json`);
    if (!j.results?.length) throw new Error(`Não encontrei a cidade “${q}”. Confira a grafia.`);
    return j.results.map((r) => ({ name: [r.name, r.admin1, r.country_code].filter(Boolean).join(', '), lat: r.latitude, lon: r.longitude }));
  }
  const kind = (code) => (code <= 1 ? 'sun' : code < 50 ? 'cloud' : 'rain');
  async function forecast(city) {
    const j = await get(`https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=8`);
    const d = j.daily, out = {};
    d.time.forEach((date, i) => {
      if (d.temperature_2m_max[i] == null || d.temperature_2m_min[i] == null) return;
      out[date] = { min: Math.round(d.temperature_2m_min[i]), max: Math.round(d.temperature_2m_max[i]), rain: d.precipitation_probability_max[i] ?? 0, kind: kind(d.weather_code[i]), src: 'live' };
    });
    return out;
  }
  window.Weather = { findCity, forecast };
})();
