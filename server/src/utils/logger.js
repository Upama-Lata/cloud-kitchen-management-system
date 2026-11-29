const SystemLog = require('../models/SystemLog');

async function recordLog({
  level = 'info',
  category,
  action,
  req = null,
  actor = null,
  targetType = '',
  targetId = '',
  details = '',
  isSecurityAlert = false,
}) {
  try {
    const resolvedActor = actor || (req && req.user) || null;
    const ipAddress = req
      ? req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || ''
      : '';

    await SystemLog.create({
      level,
      category,
      action,
      actorId: resolvedActor?._id || null,
      actorEmail: resolvedActor?.email || 'system',
      actorRole: resolvedActor?.role || 'system',
      targetType,
      targetId: targetId ? String(targetId) : '',
      details,
      ipAddress,
      isSecurityAlert: isSecurityAlert || level === 'security',
    });
  } catch (err) {
    // Logging should never crash primary API operations
    console.error('Failed to record SystemLog:', err.message);
  }
}

module.exports = { recordLog };
