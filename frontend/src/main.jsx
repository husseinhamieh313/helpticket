import React from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/onest/index.css";
import "@fontsource-variable/gabarito/index.css";
import "./styles.css";
import App from "./App";

const root = createRoot(document.getElementById("root"));
root.render(<App />);
