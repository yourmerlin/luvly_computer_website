import { createContext, useContext, useEffect, useState } from "react";

// light/dark mode, remembered in localStorage
const ThemeContext = createContext();

function savedTheme() {
  try {
    return localStorage.getItem("theme") === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(savedTheme);

  useEffect(() => {
    document.documentElement.classList.toggle("light-mode", theme === "light");
    try {
      localStorage.setItem("theme", theme);
    } catch {
      // private browsing can block storage; the theme just won't be remembered
    }
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === "light" ? "dark" : "light"));

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
