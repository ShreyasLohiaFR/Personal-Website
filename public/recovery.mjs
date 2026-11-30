// Explicit, finite example of lease fencing; this is not the Nexus runtime.
export const steps = [
  {job:'Queued', token:'None', a:'Available', b:'Available', next:'Claim job →',
    note:'Job 01 waits in the durable queue. No worker holds a lease.'},
  {job:'Running', token:'A / 01', a:'Executing', b:'Available', next:'Simulate crash →',
    note:'Worker A claims the job and receives a lease token.'},
  {job:'Running', token:'A / 01', a:'Interrupted', b:'Available', next:'Expire lease →',
    note:'Worker A stops renewing its lease. The job is still recorded as running until the lease expires.'},
  {job:'Queued', token:'Invalidated', a:'Interrupted', b:'Available', next:'Reclaim job →',
    note:'The expired lease is no longer valid. The unfinished job becomes eligible for another claim.'},
  {job:'Running', token:'B / 02', a:'Stale token', b:'Executing', next:'Attempt stale commit →',
    note:'Worker B claims the retry with a fresh lease token. A late result from A must not overwrite it.'},
  {job:'Succeeded', token:'B / 02', a:'Commit rejected', b:'Completed', next:'',
    note:'The stale commit from A is rejected. B commits with the valid token. One result is persisted.'}
];

export function nextStep(index) {
  return Math.max(0, Math.min(steps.length - 1, index + 1));
}

const root = typeof document === 'undefined' ? null : document.querySelector('#recovery-controls');
if (root) {
  const nodes = Object.fromEntries(['job','token','a','b','result','step','next','reset'].map(id => [id,document.querySelector('#recovery-' + id)]));
  let index = 0;
  function render() {
    const step = steps[index];
    for (const field of ['job','token','a','b']) nodes[field].textContent = step[field];
    nodes.result.textContent = step.note;
    nodes.step.textContent = 'Step ' + (index + 1) + ' of ' + steps.length;
    nodes.next.textContent = step.next || 'Result persisted';
    nodes.next.disabled = !step.next;
  }
  nodes.next.addEventListener('click', () => {index = nextStep(index);render();});
  nodes.reset.addEventListener('click', () => {index=0;render();nodes.next.focus();});
  root.hidden=false;
  render();
}
