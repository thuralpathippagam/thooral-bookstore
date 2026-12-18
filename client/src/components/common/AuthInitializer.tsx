import { useEffect } from "react";
import { useDispatch } from "react-redux";

import type { AppDispatch } from "../../store/store";
import { fetchCurrentUser } from "../../store/slices/authSlice";

interface AuthInitializerProps {
  children: React.ReactNode;
}

const AuthInitializer = ({ children }: AuthInitializerProps) => {
  const dispatch = useDispatch<AppDispatch>();

  useEffect(() => {
    void dispatch(fetchCurrentUser());
  }, [dispatch]);

  return <>{children}</>;
};

export default AuthInitializer;
