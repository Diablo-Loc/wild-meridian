// The legacy whole-frame oracles compare the pre-v63 pass. Never use in a
// live or current-release gate: the integrated v63 comparison renders all
// healthy scenery and its own genuine missing-resource cases separately.
export function replyHistoricalPassResource(res, name, {stillCanopy = true} = {}) {
  const relic = name === 'forest-relics.mjs';
  if (!relic && !(stillCanopy && name === 'crown-breeze.mjs')) return false;
  res.writeHead(404, {'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store'});
  // Log the server's finished response, not a request listener / attempted abort.
  res.once('finish', () => console.log('Historical pass optional resource', res.req.url, res.statusCode));
  res.end('Optional scenery postdates this historical pass fixture.');
  return true;
}
