import { useEffect, useRef, useState } from 'react';
import { geoDistance, geoInterpolate } from 'd3-geo';
import { Box, useMediaQuery, useTheme } from '@mui/material';
import { buildLandMask, createGlobeRenderer } from './globeRenderer';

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
  const sphereRef = useRef<HTMLCanvasElement>(null);
  const [mask, setMask] = useState<HTMLCanvasElement | null>(null);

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
    fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json')
      .then((response) => response.json())
      .then((world) => {
        if (!cancelled) setMask(buildLandMask(world));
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
    const sphere = sphereRef.current;
    if (!canvas || !sphere || !container || !ctx || !mask) return;
    const renderer = createGlobeRenderer(sphere, mask, isDark);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    const resize = () => {
      ({ width, height } = container.getBoundingClientRect());
      // Capped: the shader runs for every pixel.
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = sphere.width = width * ratio;
      canvas.height = sphere.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);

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

      const ratio = canvas.width / (width || 1);
      renderer?.render(cx * ratio, cy * ratio, radius * ratio, view);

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
        ctx.shadowColor = color;
        ctx.shadowBlur = 14;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 2 * Math.PI);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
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
        const color = isConnected ? '#f59e0b' : isSelected ? '#059669' : '#10b981';
        // Beam rising from the surface, taller where there are more peers.
        const lift = 1.08 + Math.min(group.length - 1, 4) * 0.025;
        const tipX = cx + x * lift * radius;
        const tipY = cy - y * lift * radius;
        const beam = ctx.createLinearGradient(px, py, tipX, tipY);
        beam.addColorStop(0, color);
        beam.addColorStop(1, `${color}00`);
        ctx.strokeStyle = beam;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();
        drawMarker(px, py, r, color, isConnected || isSelected);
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
            ctx.shadowColor = '#f59e0b';
            ctx.shadowBlur = 12;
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
            ctx.shadowBlur = 0;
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
      renderer?.dispose();
    };
  }, [mask, isDark, hasSidePanel]);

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
    <Box ref={containerRef} sx={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      <canvas
        ref={sphereRef}
        aria-hidden
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
      />
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Globe showing peer locations"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => (dragRef.current = null)}
        onPointerLeave={() => (hoveringRef.current = false)}
        style={{ position: 'relative', display: 'block', width: '100%', height: '100%', cursor: 'grab', touchAction: 'none' }}
      />
    </Box>
  );
};

export default PeerGlobe;
