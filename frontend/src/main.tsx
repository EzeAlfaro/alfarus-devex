import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { FirstLightApp } from "./app/FirstLightApp";
import { Landing } from "./landing/Landing";
import "./index.css";
import "./landing/landing.css";
import "./app/app.css";
import "./app/app-theme.css";

// Two deployments share this bundle:
// - base "/": the dashboard site; the landing film is the front page, #app opens the app.
// - base "/app/" (`just -f frontend/Justfile site`): the immersive story (promo/) is the
//   front page at "/", so here the app is the default and the film's sections stay
//   reachable by their anchors.
const LANDING_ANCHORS = ["#film", "#play", "#world", "#missions", "#mission-control"];

function isAppRoute(): boolean {
  const hash = window.location.hash.toLowerCase();
  if (import.meta.env.BASE_URL !== "/") {
    return !LANDING_ANCHORS.some((a) => hash === a || hash.startsWith(`${a}/`));
  }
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
