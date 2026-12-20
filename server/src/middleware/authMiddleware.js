import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const unauthorized = (res) => (
  res.status(401).json({ success: false, message: 'Not authorized, token missing or invalid' })
);

const authMiddleware = async (req, res, next) => {
  const authorization = req.headers.authorization;
  const match = typeof authorization === 'string'
    ? authorization.match(/^Bearer\s+(\S+)$/i)
    : null;

  if (!match) return unauthorized(res);

  let payload;
  try {
    payload = jwt.verify(match[1], process.env.JWT_SECRET);
  } catch {
    return unauthorized(res);
  }

  if (typeof payload !== 'object' || !payload.userId) {
    return unauthorized(res);
  }

  const user = await User.findById(payload.userId).select('-password');
  if (!user) return unauthorized(res);

  req.user = user;
  return next();
};

export default authMiddleware;
