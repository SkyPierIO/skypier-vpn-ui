// REACT
import * as React from "react";

// COMPONENTS
import Login from "./components/Login"
import {
  TopBar, SideRail, BottomDock,
  NAV_GAP, TOPBAR_HEIGHT, DOCK_HEIGHT, RAIL_WIDTH, RAIL_WIDTH_OPEN,
} from "./components/Navigation";

// MUI
import { ThemeProvider, createTheme, useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import Box from "@mui/material/Box";

export const ColorModeContext = React.createContext({ toggleColorMode: () => { } });

function MyApp() {
  const theme = useTheme();
  const colorMode = React.useContext(ColorModeContext);
  const isPhone = useMediaQuery(theme.breakpoints.down("sm"), { noSsr: true });
  const [open, setOpen] = React.useState(false);

  const railWidth = open ? RAIL_WIDTH_OPEN : RAIL_WIDTH;

  return (
    <Box sx={{ display: "flex" }}>
      <TopBar onToggleColorMode={colorMode.toggleColorMode} />
      {isPhone ? <BottomDock /> : <SideRail open={open} onToggle={() => setOpen((v) => !v)} />}
      <Box
        component="main"
        className={`main-${theme.palette.mode}`}
        sx={{
          // Space taken by the floating menus; pages use these to size themselves.
          "--shell-top": `${TOPBAR_HEIGHT + NAV_GAP * 2}px`,
          "--shell-bottom": isPhone ? `${DOCK_HEIGHT + NAV_GAP * 2}px` : `${NAV_GAP}px`,
          flexGrow: 1,
          minWidth: 0,
          minHeight: "100vh",
          pt: "var(--shell-top)",
          pb: "var(--shell-bottom)",
          pl: `${isPhone ? NAV_GAP : railWidth + NAV_GAP * 2}px`,
          pr: `${NAV_GAP}px`,
          overflow: "hidden",
          transition: "padding-left 220ms cubic-bezier(0.2, 0.8, 0.2, 1)",
          "@media (prefers-reduced-motion: reduce)": { transition: "none" },
        }}
      >
        <Login />
      </Box>
    </Box>
  );
}

export default function App() {

  const [mode, setMode] = React.useState<'light' | 'dark'>(() => {
    const savedMode = localStorage.getItem('themeMode');
    return (savedMode as 'light' | 'dark') || 'dark';
  });

  React.useEffect(() => {
    localStorage.setItem('themeMode', mode);
  }, [mode]);

  const colorMode = React.useMemo(
    () => ({
      toggleColorMode: () => {
        setMode((prevMode) => (prevMode === 'light' ? 'dark' : 'light'));
      },
    }),
    [],
  );

  const theme = React.useMemo(
    () =>
      createTheme({
        palette: {
          mode,
          primary: { main: mode === "dark" ? "#a78bfa" : "#5b46b8" },
        },
        components: {
          MuiButton: { styleOverrides: { root: { borderRadius: 999, textTransform: "none", fontWeight: 600 } } },
          MuiOutlinedInput: { styleOverrides: { root: { borderRadius: 18 } } },
          MuiAlert: { styleOverrides: { root: { borderRadius: 18 } } },
          MuiDialog: { styleOverrides: { paper: { borderRadius: 26 } } },
          MuiMenu: { styleOverrides: { paper: { borderRadius: 18 } } },
        },
      }),
    [mode],
  );

  return (
    <ColorModeContext.Provider value={colorMode}>
      <ThemeProvider theme={theme}>
        <MyApp />
      </ThemeProvider>
    </ColorModeContext.Provider>
  );
}
