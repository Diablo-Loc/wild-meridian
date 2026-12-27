// Only the v52 botany, v53 terrain-split, and v54 *full old shader*
// comparisons use this matched old material/lighting fixture. Their original
// pinned scene assertions remain intact. Optional v62 modules genuinely
// return HTTP 404; the production loaders choose their own old fallback.
// Do NOT use this helper for actual current-capability/recovery/integration QA.
export const historicalGroundOptional=Object.freeze(['pedon-floor.mjs','sky-transport.mjs']);
export async function isolateHistoricalGround(page){
 for(const name of historicalGroundOptional)await page.route(u=>u.pathname.endsWith('/'+name),route=>route.fulfill({status:404,contentType:'text/plain',body:'Optional post-fixture material unavailable'}));
}
