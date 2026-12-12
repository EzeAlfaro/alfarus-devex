import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { FirstLightApp } from "./app/FirstLightApp";
import { Landing } from "./landing/Landing";
import "./index.css";
import "./landing/landing.css";
import "./app/app.css";
import "./app/app-theme.css";

function isAppRoute(): boolean {
  const hash = window.location.hash.toLowerCase();
  const path = window.location.pathname.toLowerCase();
  return hash === "#app" || hash.startsWith("#app/") || path === "/app" || path.startsWith("/app/");
}

function RootRouter() {
  const [inApp, setInApp] = useState<boolean>(() => isAppRoute());

  useEffect(() => {
    const sync = () => {
      const next = isAppRoute();
      setInApp(next);
      if (next) window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, []);

  if (inApp) {
    return <FirstLightApp />;
  }

  return (
    <>
      <Landing />
      <a href="#app" className="fl-open-app-fab" aria-label="Open the First Light App">
        Open the app →
      </a>
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RootRouter />
  </StrictMode>,
);
