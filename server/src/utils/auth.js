import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const SALT_ROUNDS = 10;

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || !secret.trim()) {
    throw new Error('JWT_SECRET is missing. Add it to server/.env or Vercel environment variables.');
  }
  return secret;
}

export async function hashPassword(plainPassword) {
  return bcrypt.hash(String(plainPassword), SALT_ROUNDS);
}

export async function comparePassword(plainPassword, passwordHash) {
  return bcrypt.compare(String(plainPassword), String(passwordHash));
}

export function signAuthToken(user) {
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
  return jwt.sign({ sub: String(user._id) }, getJwtSecret(), { expiresIn });
}

export function verifyAuthToken(token) {
  return jwt.verify(token, getJwtSecret());
}

export function sanitizeUser(user) {
  if (!user) return null;
  return {
    _id: String(user._id),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}
