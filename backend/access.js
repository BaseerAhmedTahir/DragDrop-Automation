export function requireUser(auth) {
  return async (req, res, next) => {
    const match = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization || '');
    if (!match) return res.status(401).json({ error: 'Authentication required' });
    try {
      const { data, error } = await auth.getUser(match[1]);
      if (error || !data?.user?.id) return res.status(401).json({ error: 'Authentication required' });
      req.userId = data.user.id;
      return next();
    } catch {
      return res.status(503).json({ error: 'Authentication unavailable' });
    }
  };
}

export function ownsJob(job, userId) {
  return Boolean(userId && job && (job.userId ?? job.workflow?.user_id) === userId);
}
