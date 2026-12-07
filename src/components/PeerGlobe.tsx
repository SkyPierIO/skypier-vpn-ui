import { useEffect, useRef, useState } from 'react';
import { geoDistance, geoEquirectangular, geoInterpolate, geoPath } from 'd3-geo';
import * as topojson from 'topojson-client';
import { Box, useMediaQuery, useTheme } from '@mui/material';

interface PeerLocation {
  peerId: string;
  latitude: number;
  longitude: number;
  city: string;
}

interface PeerGlobeProps {
  peers: PeerLocation[];
  selectedPeerId: string | null;
  connectedPeerId: string | null;
  userLocation: { latitude: number; longitude: number } | null;
  onPeerSelect?: (peerId: string) => void;
}

type LonLat = [number, number];

const RAD = Math.PI / 180;
const DOT_SPACING = 1.8; // degrees between land dots
const AUTO_SPIN = 4; // degrees per second
const MAX_TILT = 60;
const PANEL_WIDTH = 440; // space taken by the floating peer list on wide screens

const clampTilt = (lat: number) => Math.max(-MAX_TILT, Math.min(MAX_TILT, lat));

// Orthographic projection on a unit sphere: x right, y up, z towards the viewer.
const project = ([lon, lat]: LonLat, [lon0, lat0]: LonLat) => {
  const phi = lat * RAD;
  const phi0 = lat0 * RAD;
  const delta = (lon - lon0) * RAD;
  return {
    x: Math.cos(phi) * Math.sin(delta),
    y: Math.cos(phi0) * Math.sin(phi) - Math.sin(phi0) * Math.cos(phi) * Math.cos(delta),
    z: Math.sin(phi0) * Math.sin(phi) + Math.cos(phi0) * Math.cos(phi) * Math.cos(delta),
  };
};

// Rasterise the land masses once, then keep the grid points that fall on land.
const buildLandDots = (world: any): LonLat[] => {
  const width = 720;
  const height = 360;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];

  const projection = geoEquirectangular()
    .scale(width / (2 * Math.PI))
    .translate([width / 2, height / 2]);
  ctx.beginPath();
  geoPath(projection, ctx)(topojson.feature(world, world.objects.countries) as any);
  ctx.fill();
  const { data } = ctx.getImageData(0, 0, width, height);

  const dots: LonLat[] = [];
  for (let lat = -90 + DOT_SPACING; lat < 90; lat += DOT_SPACING) {
    // Fewer dots near the poles so the density stays even.
    const count = Math.floor((360 * Math.cos(lat * RAD)) / DOT_SPACING);
    for (let i = 0; i < count; i++) {
      const lon = -180 + ((i + 0.5) * 360) / count;
      const px = Math.floor(((lon + 180) / 360) * width);
      const py = Math.floor(((90 - lat) / 180) * height);
      if (data[(py * width + px) * 4 + 3] > 127) dots.push([lon, lat]);
    }
  }
  return dots;
};

const groupByLocation = (peers: PeerLocation[]) => {
  const groups = new Map<string, PeerLocation[]>();
  peers.forEach((peer) => {
    if (!peer.latitude || !peer.longitude) return;
    const key = `${peer.latitude.toFixed(1)},${peer.longitude.toFixed(1)}`;
    groups.set(key, [...(groups.get(key) || []), peer]);
  });
  return Array.from(groups.values());
};

const PeerGlobe = (props: PeerGlobeProps) => {
  const { peers, selectedPeerId, connectedPeerId, userLocation } = props;
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  // Matches the page layout: the peer list sits beside the globe only on wide screens.
  const hasSidePanel = useMediaQuery(theme.breakpoints.up('md'));
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dots, setDots] = useState<LonLat[]>([]);

  // The animation loop reads the latest values from refs so it never restarts on re-render.
  const propsRef = useRef(props);
  propsRef.current = props;
  const centerRef = useRef<LonLat>([0, 20]);
  const targetRef = useRef<LonLat | null>(null);
  const dragRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const hoveringRef = useRef(false);
  const markersRef = useRef<{ x: number; y: number; r: number; peers: PeerLocation[] }[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json')
      .then((response) => response.json())
      .then((world) => {
        if (!cancelled) setDots(buildLandDots(world));
      })
      .catch((error) => console.error('Failed to load world map data:', error));
    return () => {
      cancelled = true;
    };
  }, []);

  const selected = peers.find((p) => p.peerId === selectedPeerId && p.latitude && p.longitude);
  const connected = peers.find((p) => p.peerId === connectedPeerId && p.latitude && p.longitude);

  // Turn the globe towards the user's location when it becomes known.
  useEffect(() => {
    if (userLocation) {
      targetRef.current = [userLocation.longitude, clampTilt(userLocation.latitude)];
    }
  }, [userLocation?.latitude, userLocation?.longitude]);

  // Frame the whole link when a connection becomes active.
  useEffect(() => {
    if (!connected) return;
    const peer: LonLat = [connected.longitude, connected.latitude];
    const [lon, lat] = userLocation
      ? geoInterpolate([userLocation.longitude, userLocation.latitude], peer)(0.5)
      : peer;
    targetRef.current = [lon, clampTilt(lat)];
  }, [connected?.peerId, connected?.latitude, connected?.longitude, userLocation?.latitude, userLocation?.longitude]);

  useEffect(() => {
    if (selected) {
      targetRef.current = [selected.longitude, clampTilt(selected.latitude)];
    }
  }, [selected?.peerId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !container || !ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    const resize = () => {
      ({ width, height } = container.getBoundingClientRect());
      const ratio = window.devicePixelRatio || 1;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);

    const colors = isDark
      ? { core: '#2a1a4a', edge: '#0f081f', halo: '168, 108, 255', dot: '196, 167, 255' }
      : { core: '#ffffff', edge: '#e4d8f5', halo: '147, 97, 220', dot: '99, 71, 140' };

    let frame = 0;
    let last = performance.now();

    const draw = (now: number) => {
      const elapsed = Math.min(now - last, 100) / 1000;
      last = now;
      const { peers, selectedPeerId, connectedPeerId, userLocation } = propsRef.current;

      const center = centerRef.current;
      const target = targetRef.current;
      if (dragRef.current) {
        targetRef.current = null;
      } else if (target) {
        const ease = reducedMotion ? 1 : 1 - Math.exp(-elapsed * 4);
        const dLon = ((((target[0] - center[0]) % 360) + 540) % 360) - 180; // shortest way round
        const dLat = target[1] - center[1];
        centerRef.current = [center[0] + dLon * ease, center[1] + dLat * ease];
        if (Math.abs(dLon) < 0.1 && Math.abs(dLat) < 0.1) targetRef.current = null;
      } else if (!reducedMotion && !hoveringRef.current && !connectedPeerId && !selectedPeerId) {
        // Idle spin, paused while there is something to look at.
        centerRef.current = [center[0] + AUTO_SPIN * elapsed, center[1]];
      }
      const view = centerRef.current;

      const inset = hasSidePanel ? PANEL_WIDTH : 0;
      const cx = inset + (width - inset) / 2;
      const cy = height / 2;
      const radius = Math.max(0, Math.min(width - inset, height) * 0.42);
      ctx.clearRect(0, 0, width, height);

      // Atmosphere
      const halo = ctx.createRadialGradient(cx, cy, radius * 0.95, cx, cy, radius * 1.18);
      halo.addColorStop(0, `rgba(${colors.halo}, 0.35)`);
      halo.addColorStop(1, `rgba(${colors.halo}, 0)`);
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.18, 0, 2 * Math.PI);
      ctx.fill();

      // Sphere, lit from the top left
      const body = ctx.createRadialGradient(
        cx - radius * 0.4, cy - radius * 0.45, radius * 0.1, cx, cy, radius,
      );
      body.addColorStop(0, colors.core);
      body.addColorStop(1, colors.edge);
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
      ctx.fill();

      // Land dots, fading towards the limb
      const dotRadius = radius * DOT_SPACING * RAD * 0.28;
      dots.forEach((dot) => {
        const { x, y, z } = project(dot, view);
        if (z <= 0) return;
        ctx.fillStyle = `rgba(${colors.dot}, ${0.15 + 0.65 * z})`;
        ctx.beginPath();
        ctx.arc(cx + x * radius, cy - y * radius, dotRadius * (0.5 + 0.5 * z), 0, 2 * Math.PI);
        ctx.fill();
      });

      const pulse = reducedMotion ? 0.5 : (now % 1600) / 1600;
      const drawMarker = (x: number, y: number, r: number, color: string, ring: boolean) => {
        if (ring) {
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.5;
          ctx.globalAlpha = 1 - pulse;
          ctx.beginPath();
          ctx.arc(x, y, r + pulse * 14, 0, 2 * Math.PI);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.fillStyle = color;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 2 * Math.PI);
        ctx.fill();
        ctx.stroke();
      };

      // Peer markers
      markersRef.current = [];
      groupByLocation(peers).forEach((group) => {
        const { x, y, z } = project([group[0].longitude, group[0].latitude], view);
        if (z <= 0) return;
        const isConnected = group.some((p) => p.peerId === connectedPeerId);
        const isSelected = group.some((p) => p.peerId === selectedPeerId);
        const px = cx + x * radius;
        const py = cy - y * radius;
        const r = 4 + Math.min(group.length - 1, 4);
        drawMarker(px, py, r, isConnected ? '#f59e0b' : isSelected ? '#059669' : '#10b981', isConnected || isSelected);
        markersRef.current.push({ x: px, y: py, r, peers: group });
      });

      // Client location and, when connected, the arc to the remote node
      if (userLocation) {
        const from: LonLat = [userLocation.longitude, userLocation.latitude];
        const peer = peers.find((p) => p.peerId === connectedPeerId && p.latitude && p.longitude);

        if (peer) {
          const to: LonLat = [peer.longitude, peer.latitude];
          const interpolate = geoInterpolate(from, to);
          const lift = 0.05 + 0.35 * (geoDistance(from, to) / Math.PI);
          const pointAt = (t: number) => {
            const { x, y, z } = project(interpolate(t), view);
            const scale = 1 + lift * Math.sin(Math.PI * t);
            return {
              x: cx + x * scale * radius,
              y: cy - y * scale * radius,
              // Hidden only when behind the globe and inside its outline.
              visible: z > 0 || Math.hypot(x, y) * scale > 1,
            };
          };
          const drawArc = (start: number, end: number, color: string, lineWidth: number) => {
            ctx.strokeStyle = color;
            ctx.lineWidth = lineWidth;
            ctx.lineCap = 'round';
            ctx.beginPath();
            let penDown = false;
            for (let i = 0; i <= 64; i++) {
              const point = pointAt(start + ((end - start) * i) / 64);
              if (point.visible) {
                if (penDown) ctx.lineTo(point.x, point.y);
                else ctx.moveTo(point.x, point.y);
              }
              penDown = point.visible;
            }
            ctx.stroke();
          };
          drawArc(0, 1, 'rgba(245, 158, 11, 0.55)', 2);
          // A brighter segment travelling from the client to the node
          if (!reducedMotion) drawArc(Math.max(0, pulse * 1.25 - 0.25), Math.min(1, pulse * 1.25), '#fbbf24', 3.5);
        }

        const { x, y, z } = project(from, view);
        if (z > 0) drawMarker(cx + x * radius, cy - y * radius, 5, '#3b82f6', Boolean(peer));
      }

      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [dots, isDark, hasSidePanel]);

  const markerAt = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    return markersRef.current.find((m) => Math.hypot(m.x - x, m.y - y) <= m.r + 4);
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { x: event.clientX, y: event.clientY, moved: false };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    const canvas = event.currentTarget;
    if (!drag) {
      const marker = markerAt(event);
      hoveringRef.current = Boolean(marker);
      canvas.style.cursor = marker ? 'pointer' : 'grab';
      canvas.title = marker
        ? `${marker.peers[0].city}: ${marker.peers.length} peer${marker.peers.length > 1 ? 's' : ''}`
        : '';
      return;
    }
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    const [lon, lat] = centerRef.current;
    centerRef.current = [lon - dx * 0.3, clampTilt(lat + dy * 0.3)];
    dragRef.current = { x: event.clientX, y: event.clientY, moved: true };
    canvas.style.cursor = 'grabbing';
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    event.currentTarget.style.cursor = 'grab';
    const marker = drag && !drag.moved ? markerAt(event) : undefined;
    if (marker) {
      const peer = marker.peers.find((p) => p.peerId === selectedPeerId) || marker.peers[0];
      props.onPeerSelect?.(peer.peerId);
    }
  };

  return (
    <Box ref={containerRef} sx={{ width: '100%', height: '100%', overflow: 'hidden' }}>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Globe showing peer locations"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => (dragRef.current = null)}
        onPointerLeave={() => (hoveringRef.current = false)}
        style={{ display: 'block', width: '100%', height: '100%', cursor: 'grab', touchAction: 'none' }}
      />
    </Box>
  );
};

export default PeerGlobe;
