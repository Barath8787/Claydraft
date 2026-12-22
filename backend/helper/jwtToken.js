// Build consistent cookie options for auth token set/clear operations
export const getAuthCookieOptions = (overrides = {}) => ({
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  ...overrides,
});

// Create JWT, set hardened httpOnly auth cookie, and return sanitized user (without raw token in JSON)
export const generateToken = (user, statusCode, res) => {
  const token = user.getJWTToken();
  const cookieDays = Number(process.env.COOKIE_EXPIRE) || 7;
  const options = getAuthCookieOptions({
    expires: new Date(Date.now() + cookieDays * 24 * 60 * 60 * 1000),
  });

  // Never expose password hash or reset token fields in auth responses
  const safeUser =
    typeof user.toJSON === "function" ? user.toJSON() : { ...user };
  delete safeUser.password;
  delete safeUser.resetpasswordToken;
  delete safeUser.resetpasswordExpire;

  res.status(statusCode).cookie("token", token, options).json({
    success: true,
    user: safeUser,
  });
};
