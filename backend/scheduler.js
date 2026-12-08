import { createClient } from '@supabase/supabase-js';
import { shouldRunWorkflow } from './schedulePolicy.js';

export function startScheduler(jobQueue, enqueueWorkflow, isBusy) {
  const supabase = createClient(process.env.VITE_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY);
  const lastRunTimes = new Map();
  let checking = false;
  async function check() {
    if (checking) return;
    checking = true;
    try {
      const { data: workflows, error } = await supabase.from('workflows').select('*').eq('enabled', true);
      if (error) throw error;
      for (const workflow of workflows || []) {
        if (isBusy(workflow.id) || !shouldRunWorkflow(workflow, lastRunTimes.get(workflow.id))) continue;
        try {
          const job = await enqueueWorkflow(workflow);
          if (job) lastRunTimes.set(workflow.id, Date.now());
        } catch (error) {
          console.error('Could not schedule workflow:', workflow.id, error.message);
        }
      }
    } catch (error) {
      console.error('Scheduler check failed:', error.message);
    } finally {
      checking = false;
    }
  }
  const timer = setInterval(check, 60_000);
  void check();
  return () => clearInterval(timer);
}
