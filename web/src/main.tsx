/** Entry of the web application: mounts React on the page served by the service. */
import { createRoot } from "react-dom/client";
import { App } from "./app/App.tsx";
import "./styles/app.css";

createRoot(document.getElementById("root")!).render(<App />);
