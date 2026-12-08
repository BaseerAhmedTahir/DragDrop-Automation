-- Serialize scheduled claims across workers without replaying interrupted side effects.
-- Apply before deploying the updated backend.
ALTER TABLE public.workflow_runs ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'manual';

DROP POLICY IF EXISTS "System can insert workflow runs" ON public.workflow_runs;
DROP POLICY IF EXISTS "System can update workflow runs" ON public.workflow_runs;

CREATE OR REPLACE FUNCTION public.claim_scheduled_workflow(p_workflow_id uuid, p_interval_ms bigint)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  w public.workflows%ROWTYPE;
  latest timestamptz;
  new_id uuid;
BEGIN
  IF p_interval_ms IS NULL OR p_interval_ms NOT IN (300000, 3600000, 86400000, 604800000) THEN
    RAISE EXCEPTION 'Unsupported schedule interval';
  END IF;
  SELECT * INTO w FROM public.workflows WHERE id = p_workflow_id FOR UPDATE;
  IF NOT FOUND OR w.enabled IS DISTINCT FROM true THEN RETURN NULL; END IF;
  IF EXISTS (SELECT 1 FROM public.workflow_runs WHERE workflow_id = w.id AND status = 'running') THEN
    RETURN NULL;
  END IF;
  SELECT max(started_at) INTO latest FROM public.workflow_runs WHERE workflow_id = w.id AND source = 'scheduler';
  IF greatest(latest, w.last_run_at) > now() - (p_interval_ms * interval '1 millisecond') THEN RETURN NULL; END IF;
  INSERT INTO public.workflow_runs(workflow_id, user_id, status, source)
    VALUES (w.id, w.user_id, 'running', 'scheduler') RETURNING id INTO new_id;
  RETURN new_id;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_scheduled_workflow(uuid, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_scheduled_workflow(uuid, bigint) TO service_role;
