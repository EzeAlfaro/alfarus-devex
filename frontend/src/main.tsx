import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { Landing } from "./landing/Landing";
import "./index.css";
import "./landing/landing.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Landing />
  </StrictMode>,
);
