// Vivos de YouTube: averigua qué video está transmitiendo ahora un canal.
// Hace falta porque pedirle a YouTube "el vivo del canal" falla cuando el canal tiene varios vivos a la vez
// (Discovery, Nat Geo, Plim Plim) y en algunos otros; pidiendo el video directo, se ve.

// De la respuesta de videos.list (API oficial): vivos ahora mismo, que dejan verse fuera de YouTube, el más visto primero.
export function vivosDesdeApi(items) {
  const vistos = new Set();
  return (items || [])
    .filter(v => v?.snippet?.liveBroadcastContent === 'live' && v?.status?.embeddable !== false)
    .filter(v => !vistos.has(v.id) && vistos.add(v.id))
    .sort((a, b) => Number(b.liveStreamingDetails?.concurrentViewers || 0) - Number(a.liveStreamingDetails?.concurrentViewers || 0))
    .map(v => v.id);
}

// De la pestaña "En directo" (youtube.com/channel/…/streams): los videos con la marca EN VIVO, en el orden de la página.
export function vivosDesdePagina(html) {
  const ids = [];
  for (const parte of String(html || '').split(/"(?:videoRenderer|lockupViewModel)":\{/).slice(1)) {
    const id = parte.match(/"(?:videoId|contentId)":"([\w-]{11})"/)?.[1];
    if (id && !ids.includes(id) && /"style":"LIVE"|LIVE_NOW|BADGE_STYLE(?:_TYPE)?_LIVE/.test(parte.slice(0, 6000))) ids.push(id);
  }
  return ids;
}

// Qué videos preguntarle a la API por un canal: el anotado a mano en youtube.json ("video"), los que estaban en vivo la
// vez anterior y lo último que subió. Un vivo que arrancó hace días ya no aparece entre lo último: por eso los dos primeros.
export function candidatos(canal, previos, subidas) {
  return [...new Set([canal?.video, ...(previos || []), ...(subidas || [])].filter(id => /^[\w-]{11}$/.test(id || '')))].slice(0, 50);
}
