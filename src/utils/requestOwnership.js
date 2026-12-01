// Shared Request Ownership Utilities
// Single source of truth comparing request publisher IDs & phone against the logged-in user.

export const normalizePhoneDigits = (phone) =>
  String(phone || '').replace(/[\s\-()+]/g, '').trim();

export const extractRequesterIds = (req) => {
  if (!req || typeof req !== 'object') return [];
  const raw = req.raw && typeof req.raw === 'object' ? req.raw : null;
  const candidates = [
    req.requesterId,
    typeof req.requester === 'string' ? req.requester : '',
    req.requester?._id,
    req.requester?.id,
    raw?.requesterId,
    typeof raw?.requester === 'string' ? raw.requester : '',
    raw?.requester?._id,
    raw?.requester?.id,
  ];
  const seen = new Set();
  for (const c of candidates) {
    const val = String(c || '').trim();
    if (val && val !== 'undefined' && val !== 'null') {
      seen.add(val);
    }
  }
  return Array.from(seen);
};

export const extractRequesterId = (req) => extractRequesterIds(req)[0] || '';

export const extractRequesterPhone = (req) => {
  if (!req || typeof req !== 'object') return '';
  const raw = req.raw && typeof req.raw === 'object' ? req.raw : null;
  return normalizePhoneDigits(
    req.requesterPhone ||
      req.requester?.phone ||
      raw?.requesterPhone ||
      raw?.requester?.phone ||
      ''
  );
};

export const extractUserIds = (user) => {
  if (!user || typeof user !== 'object') return [];
  const candidates = [user._id, user.id, user.userId];
  const seen = new Set();
  for (const c of candidates) {
    const val = String(c || '').trim();
    if (val && val !== 'undefined' && val !== 'null') {
      seen.add(val);
    }
  }
  return Array.from(seen);
};

export const isUserOwnRequest = (req, user) => {
  if (!req || typeof req !== 'object') return false;
  if (req.isOwnRequest === true || req.isRequesterForMission === true) return true;
  if (!user || typeof user !== 'object') return false;

  const userIds = extractUserIds(user);
  const reqIds = extractRequesterIds(req);
  if (userIds.length > 0 && reqIds.some((id) => userIds.includes(id))) {
    return true;
  }

  const curPhone = normalizePhoneDigits(user.phone);
  const reqPhone = extractRequesterPhone(req);
  if (curPhone && reqPhone && curPhone === reqPhone) return true;

  return false;
};
