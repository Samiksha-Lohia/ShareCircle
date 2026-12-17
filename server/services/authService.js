import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { createHttpError, isValidEmail, isValidPhone } from '../utils/validators.js';

export function signToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

export async function signupUser({ name, email, password, phone, communityCode }) {
  if (
    !name?.trim() ||
    !email?.trim() ||
    !password ||
    !phone?.trim() ||
    !communityCode?.trim()
  ) {
    throw createHttpError(400, 'All fields are required');
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (!isValidEmail(normalizedEmail)) {
    throw createHttpError(400, 'Please enter a valid email address');
  }

  if (typeof password !== 'string' || password.length < 6) {
    throw createHttpError(400, 'Password must be at least 6 characters');
  }

  const normalizedPhone = phone.trim();
  if (!isValidPhone(normalizedPhone)) {
    throw createHttpError(400, 'Phone number must be exactly 10 digits');
  }

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw createHttpError(409, 'Email is already registered');
  }

  const passwordHash = await bcrypt.hash(password, 10);

  try {
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      phone: normalizedPhone,
      communityCode: communityCode.trim().toUpperCase(),
    });
    return user.toSafeJSON();
  } catch (err) {
    if (err.code === 11000) {
      throw createHttpError(409, 'Email is already registered');
    }
    throw err;
  }
}

export async function loginUser({ email, password }) {
  if (!email?.trim() || !password) {
    throw createHttpError(400, 'Email and password are required');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });
  if (!user) {
    throw createHttpError(401, 'Invalid email or password');
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw createHttpError(401, 'Invalid email or password');
  }

  return user.toSafeJSON();
}
