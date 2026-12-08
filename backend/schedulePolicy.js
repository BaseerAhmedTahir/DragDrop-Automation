const intervals = new Map([['Every 5 minutes', 300000], ['Every hour', 3600000], ['Daily', 86400000], ['Weekly', 604800000]]);
export function scheduleInterval(workflow) {
  const node = (Array.isArray(workflow.nodes) ? workflow.nodes : []).find(n =>
    (n?.type === 'trigger' && n.subtype === 'schedule') ||
    (n?.data?.type === 'trigger' && n.data.subtype === 'schedule'));
  const interval = (node?.config || node?.data?.config)?.interval;
  return intervals.get(interval) ?? null;
}
export function shouldRunWorkflow(workflow, localLastRun = 0, now = Date.now()) {
  const interval = scheduleInterval(workflow);
  if (interval === null) return false;
  const persisted = Date.parse(workflow.last_run_at || '');
  return now - Math.max(localLastRun, Number.isFinite(persisted) ? persisted : 0) >= interval;
}
