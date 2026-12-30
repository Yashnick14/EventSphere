import {
  signUp,
  confirmSignUp,
  resendSignUpCode,
  signIn,
  signOut,
  getCurrentUser,
  fetchAuthSession,
  fetchUserAttributes,
  resetPassword,
  confirmResetPassword,
} from "aws-amplify/auth";

// Register a new user
export async function registerUser(fullName, email, password) {
  return signUp({
    username: email,
    password,
    options: {
      userAttributes: {
        name: fullName,
        email,
      },
    },
  });
}

// Verify email using confirmation code
export async function verifyEmail(email, code) {
  return confirmSignUp({
    username: email,
    confirmationCode: code,
  });
}

// Resend verification code
export async function resendVerificationCode(email) {
  return resendSignUpCode({
    username: email,
  });
}

// Login user
export async function loginUser(email, password) {
  return signIn({
    username: email,
    password,
  });
}

// Logout user
export async function logoutUser() {
  return signOut();
}

// Get authenticated user details
export async function getUserDetails() {
  const user = await getCurrentUser();
  const attributes = await fetchUserAttributes();
  const session = await fetchAuthSession();

  const groups = session.tokens?.accessToken.payload["cognito:groups"] || [];

  return {
    userId: user.userId,
    fullName: attributes.name,
    email: attributes.email,
    groups,
  };
}

// Get access token for backend API requests
export async function getAccessToken() {
  const session = await fetchAuthSession();

  return session.tokens?.accessToken.toString();
}

// Request password reset
export async function forgotPassword(email) {
  return resetPassword({
    username: email,
  });
}

// Confirm new password
export async function changePassword(email, code, newPassword) {
  return confirmResetPassword({
    username: email,
    confirmationCode: code,
    newPassword,
  });
}
