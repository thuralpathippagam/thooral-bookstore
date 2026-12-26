import AppRoutes from "./routers/AppRoutes";
import ErrorBoundary from "./components/common/ErrorBoundary";

import { useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";

const App = () => {
  const { pathname, hash } = useLocation();

  useLayoutEffect(() => {
    // Leave section links alone; ordinary page navigation starts at the top.
    if (hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname, hash]);

  return (
    <ErrorBoundary resetKey={pathname}>
      <AppRoutes />
    </ErrorBoundary>
  );
};

export default App;
