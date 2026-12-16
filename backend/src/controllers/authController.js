import bcrypt from 'bcrypt';
import { User } from '../models/User.js';
import {
  clearAuthCookie,
  setAuthCookie,
  signAuthToken,
} from '../utils/token.js';

const BCRYPT_SALT_ROUNDS = 12;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function register(req, res, next) {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({
        error: 'Name must be between 2 and 80 characters.',
      });
    }

    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({
        error: 'Please enter a valid email address.',
      });
    }

    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({
        error: 'Password must be between 8 and 128 characters.',
      });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({
        error: 'An account with this email already exists.',
      });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    const user = await User.create({
      name,
      email,
      passwordHash,
    });

    const token = signAuthToken(user._id);
    setAuthCookie(res, token);

    return res.status(201).json({
      user: user.toSafeObject(),
    });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (!EMAIL_REGEX.test(email) || !password) {
      return res.status(400).json({
        error: 'Please enter a valid email and password.',
      });
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({
        error: 'Invalid email or password.',
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return res.status(401).json({
        error: 'Invalid email or password.',
      });
    }

    const token = signAuthToken(user._id);
    setAuthCookie(res, token);

    return res.status(200).json({
      user: user.toSafeObject(),
    });
  } catch (err) {
    return next(err);
  }
}

export function logout(req, res) {
  clearAuthCookie(res);
  return res.status(200).json({
    message: 'Logged out successfully.',
  });
}

export function getCurrentUser(req, res) {
  return res.status(200).json({
    user: req.user.toSafeObject(),
  });
}
