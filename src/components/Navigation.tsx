import * as React from "react";
import { Link, useLocation } from "react-router-dom";

import { useTheme, Theme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { Box, ButtonBase, Drawer, IconButton, Stack, Tooltip } from "@mui/material";

import InsightsIcon from "@mui/icons-material/Insights";
import ExploreIcon from "@mui/icons-material/Explore";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import ViewInArIcon from "@mui/icons-material/ViewInAr";
import CardMembershipIcon from "@mui/icons-material/CardMembership";
import SettingsIcon from "@mui/icons-material/Settings";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import MenuOpenIcon from "@mui/icons-material/MenuOpen";
import MenuIcon from "@mui/icons-material/Menu";
import Brightness4Icon from "@mui/icons-material/Brightness4";
import Brightness7Icon from "@mui/icons-material/Brightness7";

import IpLocation from "./IpLocation";
import ConnectWalletButton from "./ConnectWalletButton";
import QuitButton from "./QuitButton";
import { ACCENT_GRADIENT } from "../styles/surfaces";

const NAV_ITEMS = [
  { label: "Dashboard", short: "Dashboard", to: "/Dashboard", Icon: InsightsIcon },
  { label: "Explore peers", short: "Explore", to: "/Explore_peers", Icon: ExploreIcon },
  { label: "Saved peers", short: "Saved", to: "/Saved_peers", Icon: AutoAwesomeIcon },
  { label: "Host a node", short: "Host", to: "/Host_a_node", Icon: ViewInArIcon },
  { label: "My subscription", short: "Plan", to: "/My_subscription", Icon: CardMembershipIcon },
  { label: "Settings", short: "Settings", to: "/Settings", Icon: SettingsIcon },
];

// The phone dock holds four destinations; the rest live in the "More" sheet.
const DOCK_PATHS = ["/Dashboard", "/Explore_peers", "/Saved_peers", "/My_subscription"];

export const NAV_GAP = 12;
export const TOPBAR_HEIGHT = 60;
export const DOCK_HEIGHT = 68;
export const RAIL_WIDTH = 72;
export const RAIL_WIDTH_OPEN = 224;

// Frosted glass: deep violet in dark mode, translucent white in light mode.
const glass = (theme: Theme) => {
  const dark = theme.palette.mode === "dark";
  return {
    color: dark ? "#fff" : "#352a63",
    background: dark
      ? "linear-gradient(135deg, rgba(54,42,82,0.78), rgba(18,18,22,0.78))"
      : "linear-gradient(135deg, rgba(255,255,255,0.68), rgba(237,232,252,0.58))",
    backdropFilter: "blur(20px) saturate(160%)",
    WebkitBackdropFilter: "blur(20px) saturate(160%)",
    border: `1px solid ${dark ? "rgba(255,255,255,0.12)" : "rgba(91,70,184,0.16)"}`,
    boxShadow: dark
      ? "0 12px 32px -12px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.08)"
      : "0 12px 32px -16px rgba(72,58,146,0.35), inset 0 1px 0 rgba(255,255,255,0.8)",
    // The IP, wallet and quit buttons are styled white; recolor them on light glass.
    ...(!dark && {
      "& .MuiFab-root.MuiFab-root": {
        color: "#352a63",
        borderColor: "rgba(91,70,184,0.18)",
        backgroundColor: "rgba(91,70,184,0.07)",
        "&:hover": { backgroundColor: "rgba(91,70,184,0.14)" },
      },
    }),
  };
};

const itemSx = (active: boolean) => (theme: Theme) => {
  const dark = theme.palette.mode === "dark";
  return {
    borderRadius: "16px",
    fontFamily: "Roboto, Helvetica, Arial, sans-serif",
    color: active ? "#fff" : dark ? "rgba(255,255,255,0.72)" : "#554a80",
    background: active ? ACCENT_GRADIENT : "transparent",
    boxShadow: active ? "0 6px 18px -6px rgba(139,107,224,0.9)" : "none",
    transition: "background-color 180ms, color 180ms, transform 120ms",
    "&:hover": {
      color: active ? "#fff" : dark ? "#fff" : "#2b2154",
      backgroundColor: dark ? "rgba(255,255,255,0.08)" : "rgba(91,70,184,0.1)",
    },
    "&:active": { transform: "scale(0.96)" },
    "&.Mui-focusVisible": { outline: `2px solid ${dark ? "#c9b8ff" : "#5b46b8"}`, outlineOffset: 2 },
    "@media (prefers-reduced-motion: reduce)": { transition: "none" },
  };
};

function useActivePath() {
  const { pathname } = useLocation();
  return pathname === "/" ? "/Explore_peers" : pathname;
}

export function TopBar({ onToggleColorMode }: { onToggleColorMode: () => void }) {
  const theme = useTheme();
  const isPhone = useMediaQuery(theme.breakpoints.down("sm"));
  const hasRoomForIp = useMediaQuery("(min-width:700px)");
  const dark = theme.palette.mode === "dark";

  return (
    <Box
      component="header"
      sx={{
        ...glass(theme),
        position: "fixed",
        top: `max(${NAV_GAP}px, env(safe-area-inset-top))`,
        left: NAV_GAP,
        right: NAV_GAP,
        height: TOPBAR_HEIGHT,
        zIndex: theme.zIndex.appBar,
        borderRadius: "999px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 1,
        pl: { xs: 2, sm: 3 },
        pr: 1,
      }}
    >
      <Box component={Link} to="/" sx={{ display: "flex", minWidth: 0 }}>
        <Box component="img" src="/logo.svg" alt="Skypier home" sx={{ height: { xs: 26, sm: 32 }, maxWidth: "100%" }} />
      </Box>
      <Stack direction="row" spacing={{ xs: 0.5, sm: 1 }} sx={{ alignItems: "center", flexShrink: 0 }}>
        {/* Phones show it in the "More" sheet instead. */}
        {hasRoomForIp && <IpLocation />}
        <ConnectWalletButton header />
        <Tooltip title={dark ? "Light mode" : "Dark mode"}>
          <IconButton
            color="inherit"
            aria-label={dark ? "switch to light mode" : "switch to dark mode"}
            onClick={onToggleColorMode}
            sx={{ width: 44, height: 44, border: "1px solid", borderColor: dark ? "rgba(255,255,255,0.1)" : "rgba(91,70,184,0.18)" }}
          >
            {dark ? <Brightness7Icon /> : <Brightness4Icon />}
          </IconButton>
        </Tooltip>
        {!isPhone && <QuitButton />}
      </Stack>
    </Box>
  );
}

export function SideRail({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const theme = useTheme();
  const active = useActivePath();

  const row = {
    height: 48,
    width: "100%",
    flexShrink: 0,
    justifyContent: "flex-start",
    gap: 1.5,
    px: "14px",
    overflow: "hidden",
    whiteSpace: "nowrap",
  };

  return (
    <Box
      component="nav"
      aria-label="Main"
      sx={{
        ...glass(theme),
        position: "fixed",
        left: NAV_GAP,
        top: `calc(max(${NAV_GAP}px, env(safe-area-inset-top)) + ${TOPBAR_HEIGHT + NAV_GAP}px)`,
        maxHeight: `calc(100dvh - ${TOPBAR_HEIGHT + NAV_GAP * 3}px)`,
        width: open ? RAIL_WIDTH_OPEN : RAIL_WIDTH,
        zIndex: theme.zIndex.appBar,
        borderRadius: "26px",
        display: "flex",
        flexDirection: "column",
        gap: 0.5,
        p: "11px",
        overflowY: "auto",
        overflowX: "hidden",
        transition: "width 220ms cubic-bezier(0.2, 0.8, 0.2, 1)",
        "@media (prefers-reduced-motion: reduce)": { transition: "none" },
      }}
    >
      <ButtonBase
        onClick={onToggle}
        aria-label={open ? "collapse menu" : "expand menu"}
        aria-expanded={open}
        sx={[itemSx(false), { ...row }]}
      >
        {open ? <MenuOpenIcon /> : <MenuIcon />}
      </ButtonBase>
      {NAV_ITEMS.map(({ label, to, Icon }) => (
        <Tooltip key={to} title={open ? "" : label} placement="right">
          <ButtonBase
            component={Link}
            to={to}
            aria-label={label}
            aria-current={active === to ? "page" : undefined}
            sx={[itemSx(active === to), { ...row, ...(to === "/Settings" && { mt: 1.5 }) }]}
          >
            <Icon />
            <Box component="span" sx={{ fontSize: 14, fontWeight: 600, opacity: open ? 1 : 0, transition: "opacity 160ms" }}>
              {label}
            </Box>
          </ButtonBase>
        </Tooltip>
      ))}
    </Box>
  );
}

export function BottomDock() {
  const theme = useTheme();
  const active = useActivePath();
  const [moreOpen, setMoreOpen] = React.useState(false);

  const dockItems = NAV_ITEMS.filter((item) => DOCK_PATHS.includes(item.to));
  const moreItems = NAV_ITEMS.filter((item) => !DOCK_PATHS.includes(item.to));
  const moreActive = moreItems.some((item) => item.to === active);

  const tab = {
    flex: 1,
    minWidth: 0,
    height: 52,
    flexDirection: "column",
    gap: "2px",
    fontSize: 12,
    fontWeight: 600,
  };

  return (
    <>
      <Box
        component="nav"
        aria-label="Main"
        sx={{
          ...glass(theme),
          position: "fixed",
          left: NAV_GAP,
          right: NAV_GAP,
          bottom: `max(${NAV_GAP}px, env(safe-area-inset-bottom))`,
          height: DOCK_HEIGHT,
          zIndex: theme.zIndex.appBar,
          borderRadius: "26px",
          display: "flex",
          alignItems: "center",
          gap: 0.5,
          px: 1,
        }}
      >
        {dockItems.map(({ short, label, to, Icon }) => (
          <ButtonBase
            key={to}
            component={Link}
            to={to}
            aria-label={label}
            aria-current={active === to ? "page" : undefined}
            sx={[itemSx(active === to), { ...tab }]}
          >
            <Icon fontSize="small" />
            {short}
          </ButtonBase>
        ))}
        <ButtonBase
          onClick={() => setMoreOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          sx={[itemSx(moreActive), { ...tab }]}
        >
          <MoreHorizIcon fontSize="small" />
          More
        </ButtonBase>
      </Box>

      <Drawer
        anchor="bottom"
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        slotProps={{
          paper: {
            sx: {
              ...glass(theme),
              left: NAV_GAP,
              right: NAV_GAP,
              bottom: `max(${NAV_GAP}px, env(safe-area-inset-bottom))`,
              borderRadius: "26px",
              p: 1.5,
              gap: 0.5,
              // Over the dimmed backdrop, light glass would read as grey.
              ...(theme.palette.mode === "light" && { background: "rgba(255,255,255,0.95)" }),
            },
          },
        }}
      >
        {moreItems.map(({ label, to, Icon }) => (
          <ButtonBase
            key={to}
            component={Link}
            to={to}
            onClick={() => setMoreOpen(false)}
            aria-current={active === to ? "page" : undefined}
            sx={[itemSx(active === to), { height: 52, flexShrink: 0, justifyContent: "flex-start", gap: 1.5, px: 2, fontWeight: 600 }]}
          >
            <Icon />
            {label}
          </ButtonBase>
        ))}
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", justifyContent: "space-between", pt: 1 }}>
          <IpLocation />
          <QuitButton />
        </Stack>
      </Drawer>
    </>
  );
}
