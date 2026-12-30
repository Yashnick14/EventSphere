import { useEffect, useState } from "react";
import { Hub } from "aws-amplify/utils";
import { getUserDetails, logoutUser } from "../services/authService";
import { AuthContext } from "./AuthContext";

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let requestId = 0;

    async function loadUser() {
      const currentRequest = ++requestId;

      try {
        const data = await getUserDetails();

        if (active && currentRequest === requestId) {
          setUser(data);
          setError("");
        }
      } catch (error) {
        if (active && currentRequest === requestId) {
          setUser(null);

          if (error.name !== "UserUnAuthenticatedException") {
            setError("Unable to load your account.");
          }
        }
      } finally {
        if (active && currentRequest === requestId) {
          setLoading(false);
        }
      }
    }

    loadUser();

    // Listen for authentication changes
    const unsubscribe = Hub.listen("auth", ({ payload }) => {
      if (payload.event === "signedIn") {
        setLoading(true);
        loadUser();
      }

      if (payload.event === "signedOut") {
        requestId++;
        setUser(null);
        setError("");
        setLoading(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Logout
  async function logout() {
    await logoutUser();
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        error,
        logout,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
