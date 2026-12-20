import User from '../models/User.js';
import generateToken from '../utils/generateToken.js';

const publicUser = (user) => {
  const data = user.toObject();
  delete data.password;
  return data;
};

export const register = async (req, res) => {
  const { name, password } = req.body;
  const email = req.body.email.trim().toLowerCase();

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    return res.status(409).json({ success: false, message: 'An account with this email already exists' });
  }

  const user = await User.create({ name: name.trim(), email, password });
  return res.status(201).json({
    success: true,
    token: generateToken(user._id),
    user: publicUser(user)
  });
};

export const login = async (req, res) => {
  const email = req.body.email.trim().toLowerCase();
  const { password } = req.body;
  const user = await User.findOne({ email }).select('+password');

  if (!user || !(await user.comparePassword(password))) {
    return res.status(401).json({ success: false, message: 'Invalid email or password' });
  }

  return res.json({
    success: true,
    token: generateToken(user._id),
    user: publicUser(user)
  });
};

export const logout = (req, res) => (
  res.json({ success: true, message: 'Logged out successfully' })
);

export const me = (req, res) => (
  res.json({ success: true, user: req.user })
);
