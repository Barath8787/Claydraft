import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Toaster } from "react-hot-toast";
import "./index.css";
import App from "./App.jsx";
import { StoreProvider } from "./context/StoreContext.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <StoreProvider>
      <App />
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            background: "#262522",
            color: "#f8f6f2",
            fontSize: "12px",
            letterSpacing: "0.02em",
            borderRadius: "2px",
          },
          success: {
            iconTheme: { primary: "#eae5dd", secondary: "#4e5040" },
          },
        }}
      />
    </StoreProvider>
  </StrictMode>,
);
