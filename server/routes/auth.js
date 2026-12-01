import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import User from '../models/User.js';
import { signToken } from '../middleware/auth.js';

const router = Router();

const cookieOpts = () => ({
  httpOnly: true,
  sameSite: 'strict',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

const signupSchema = z.object({
  name: z.string().trim().min(2).max(50).regex(/^[A-Za-z ]+$/),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/),
});

router.post('/signup', async (req, res) => {
  const parsed = signupSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
  const { name, email, password } = parsed.data;
  const exists = await User.findOne({ email });
  if (exists) return res.status(409).json({ error: 'Email already exists' });
  const user = await User.create({ name, email, password });
  const token = signToken(user);
  res.cookie('token', token, cookieOpts());
  res.status(201).json({ user: { id: user._id, name: user.name, email: user.email } });
});

router.post('/login', async (req, res) => {
  const email = String(req.body?.email ?? '').toLowerCase().trim();
  const password = String(req.body?.password ?? '');
  if (!email || !password) return res.status(400).json({ error: 'Invalid credentials' });
  const user = await User.findOne({ email });
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  const ok = await user.comparePassword(password);
  if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
  const token = signToken(user);
  res.cookie('token', token, cookieOpts());
  res.json({ user: { id: user._id, name: user.name, email: user.email } });
});

router.post('/logout', (_req, res) => {
  res.clearCookie('token');
  res.json({ ok: true });
});

router.get('/me', async (req, res) => {
  const token = req.cookies?.token;
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.id).select('-password');
    if (!user) return res.status(401).json({ error: 'Unauthorized' });
    res.json({ user: { id: user._id, name: user.name, email: user.email } });
  } catch {
    return res.status(401).json({ error: 'Unauthorized' });
  }
});

// Bootstrap endpoint: always 200, returns { user: null } when anonymous.
// Avoids noisy 401s in the client console on the login screen.
router.get('/session', async (req, res) => {
  const token = req.cookies?.token;
  if (!token) return res.json({ user: null });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.id).select('-password');
    if (!user) return res.json({ user: null });
    return res.json({ user: { id: user._id, name: user.name, email: user.email } });
  } catch {
    return res.json({ user: null });
  }
});

export default router;
