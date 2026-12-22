import ErrorHandler from "../helper/errorHandler.js";
import jwt from "jsonwebtoken";
import User from "../models/userModel.js";

// Verify JWT from httpOnly cookie, check account existence, and reject tokens issued before password change
export const verifyToken = async (req, res, next) => {
  const token = req.cookies?.token;
  if (!token) {
    return next(new ErrorHandler("Please login to access this resource", 401));
  }

  const decodedData = jwt.verify(token, process.env.JWT_SECRET);
  const user = await User.findById(decodedData.id);
  if (!user) {
    return next(new ErrorHandler("User not found, please login again", 401));
  }

  if (
    user.passwordChangedAt &&
    decodedData.iat * 1000 < user.passwordChangedAt.getTime()
  ) {
    return next(
      new ErrorHandler("Password was recently changed, please login again", 401),
    );
  }

  req.user = user;
  next();
};

// Restrict access to users whose role is included in the allowed roles list
export const roleBasedAccess = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(
        new ErrorHandler(
          `Role ${req.user?.role || "unknown"} is not allowed to access this resource`,
          403,
        ),
      );
    }
    next();
  };
};
