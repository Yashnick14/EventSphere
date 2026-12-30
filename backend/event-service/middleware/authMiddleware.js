import "dotenv/config";
import { CognitoJwtVerifier } from "aws-jwt-verify";

// Configure Cognito token verification
const verifier = CognitoJwtVerifier.create({
  userPoolId: process.env.COGNITO_USER_POOL_ID,
  clientId: process.env.COGNITO_CLIENT_ID,
  tokenUse: "access",
});

// Verify authenticated user
export async function authenticate(req, res, next) {
  const header = req.headers.authorization;

  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({
      message: "Authentication required",
    });
  }

  const token = header.slice(7);

  try {
    const payload = await verifier.verify(token);

    req.user = {
      userId: payload.sub,
      groups: payload["cognito:groups"] || [],
    };

    next();
  } catch {
    return res.status(401).json({
      message: "Invalid or expired access token",
    });
  }
}

// Verify user permissions
export function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const allowed = roles.some((role) => req.user.groups.includes(role));

    if (!allowed) {
      return res.status(403).json({
        message: "Access denied",
      });
    }

    next();
  };
}
