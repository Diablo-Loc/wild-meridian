import assert from 'node:assert/strict';

// The default and "visual" retain every historical gate in its original order.
// CI runs both visual halves as independent, required native Firefox jobs.
export function browserQaPhases(phase='all'){
 const both=phase==='all'||phase==='visual';
 const runVisualLandscape=both||phase==='visual-landscape';
 const runVisualReleaseDetail=both||phase==='visual-release-detail';
 const runGameplay=phase==='all'||phase==='gameplay';
 const runVisual=runVisualLandscape||runVisualReleaseDetail;
 assert.ok(runVisual||runGameplay,'unknown browser QA phase');
 return {runVisual,runVisualLandscape,runVisualReleaseDetail,runGameplay};
}
