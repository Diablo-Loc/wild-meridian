// One decision for the entire module graph before any terrain, material,
// foliage, collision or water scene is built. A missing survey OR missing
// imported survey data leaves the previously released v50 world intact.
// No late switch of geometry under a player and no query/QA-only override.
const survey=await import('./headwall-survey.mjs').catch(()=>null);
export const headwallSurveyEnabled=survey!==null;
export const scarpInfluence=survey?.scarpInfluence??(()=>0);
export const scarpFootingWeight=survey?.scarpFootingWeight??(()=>0);
export const surveyHeight=survey?.surveyHeight??(()=>0);
export const shapeScarp=survey?.shapeScarp??((_x,_z,base)=>base);
export const createSurveyFooting=survey?.createSurveyFooting??(height=>height);
export const createLocalScarpSurface=survey?.createLocalScarpSurface??(()=>()=>undefined);
