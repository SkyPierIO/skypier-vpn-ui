// WebGL renderer for the globe body: lit sphere, dotted land and atmosphere.
// The whole globe is ray-cast in one fragment shader, so it stays sharp at any size.
import { geoEquirectangular, geoPath } from 'd3-geo';
import * as topojson from 'topojson-client';

const VERTEX = `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`;

const FRAGMENT = `
precision highp float;

uniform sampler2D land;
uniform vec2 center;     // device pixels, origin bottom left
uniform float radius;    // device pixels
uniform vec2 view;       // longitude, latitude facing the camera (radians)
uniform vec3 ocean, oceanLit, dotColor, dotLit, rim, glow;
uniform float glowStrength;

const float PI = 3.14159265359;

float noise(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  vec2 p = (gl_FragCoord.xy - center) / radius;
  float r = length(p);
  vec3 keyLight = normalize(vec3(-0.55, 0.65, 0.52));
  float px = 1.0 / radius;
  // Degrees between land dots; wider on small globes so they don't shimmer.
  float SPACING = max(1.15, degrees(3.5 / radius));

  // Atmosphere outside the sphere, brighter on the lit side.
  float side = 0.5 + 0.5 * dot(p / max(r, 0.001), normalize(keyLight.xy));
  float d = max(r - 1.0, 0.0);
  float halo = (exp(-d * 28.0) * 0.55 + exp(-d * 9.0) * 0.3)
    * (0.25 + 0.75 * side * side) * glowStrength;
  halo *= 1.0 - smoothstep(1.2, 1.36, r);
  vec4 outside = vec4(glow * halo, halo);

  float inside = 1.0 - smoothstep(1.0 - px, 1.0 + px, r);
  if (inside <= 0.0) {
    gl_FragColor = outside + (noise(gl_FragCoord.xy) - 0.5) / 255.0 * step(0.002, halo);
    return;
  }

  vec3 n = vec3(p, sqrt(max(1.0 - r * r, 0.0)));

  // Invert the orthographic projection to get longitude and latitude.
  float a = n.z * cos(view.y) - n.y * sin(view.y);
  float lat = degrees(asin(clamp(n.y * cos(view.y) + n.z * sin(view.y), -1.0, 1.0)));
  float lon = mod(degrees(view.x + atan(n.x, a)) + 180.0, 360.0) - 180.0;

  // Nearest dot on an even-density grid; it is land if its centre is.
  float row = floor((lat + 90.0) / SPACING);
  float dotLat = (row + 0.5) * SPACING - 90.0;
  float count = max(1.0, floor(360.0 * cos(radians(dotLat)) / SPACING));
  float step_ = 360.0 / count;
  float dotLon = (floor((lon + 180.0) / step_) + 0.5) * step_ - 180.0;
  float isLand = step(0.5, texture2D(land, vec2((dotLon + 180.0) / 360.0, (90.0 - dotLat) / 180.0)).a);
  vec2 offset = vec2((lon - dotLon) * cos(radians(lat)), lat - dotLat);
  float aa = degrees(px) / max(n.z, 0.25);
  float dots = isLand * (1.0 - smoothstep(SPACING * 0.36 - aa, SPACING * 0.36 + aa, length(offset)));

  float diffuse = max(dot(n, keyLight), 0.0);
  float wrap = pow(0.5 + 0.5 * dot(n, keyLight), 2.0);
  float fresnel = pow(1.0 - n.z, 2.6);

  vec3 color = mix(ocean, oceanLit, wrap);
  color = mix(color, mix(dotColor, dotLit, diffuse), dots * (0.35 + 0.65 * smoothstep(0.0, 0.55, n.z)));

  // Rim light, a soft highlight and a faint bounce light from below right.
  color = mix(color, rim, clamp(fresnel * (0.2 + 0.95 * side), 0.0, 1.0));
  color += rim * pow(diffuse, 14.0) * 0.16;
  color += glow * pow(max(dot(n, normalize(vec3(0.75, -0.5, 0.15))), 0.0), 4.0) * 0.22;
  color += (noise(gl_FragCoord.xy) - 0.5) / 255.0;

  gl_FragColor = mix(outside, vec4(color, 1.0), inside);
}
`;

type RGB = [number, number, number];
const rgb = (hex: string): RGB =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as RGB;

const PALETTES = {
  dark: {
    ocean: '#0e0920', oceanLit: '#2f2266', dotColor: '#55468f', dotLit: '#d6ccff',
    rim: '#9d86f5', glow: '#7559dc', glowStrength: 1,
  },
  light: {
    ocean: '#c9cbe6', oceanLit: '#fbfbff', dotColor: '#5d5a92', dotLit: '#8a84c4',
    rim: '#ffffff', glow: '#8d86d8', glowStrength: 0.7,
  },
};

/** Rasterises the land masses into an equirectangular mask for the shader. */
export const buildLandMask = (world: any): HTMLCanvasElement => {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  const projection = geoEquirectangular()
    .scale(canvas.width / (2 * Math.PI))
    .translate([canvas.width / 2, canvas.height / 2]);
  ctx.beginPath();
  geoPath(projection, ctx)(topojson.feature(world, world.objects.countries) as any);
  ctx.fill();
  return canvas;
};

/** Returns null when WebGL is unavailable. */
export const createGlobeRenderer = (canvas: HTMLCanvasElement, mask: HTMLCanvasElement, dark: boolean) => {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true });
  if (!gl) return null;

  const program = gl.createProgram()!;
  const shaders = ([[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const).map(([type, source]) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    return shader;
  });
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('Globe shader failed:', gl.getProgramInfoLog(program), ...shaders.map((s) => gl.getShaderInfoLog(s)));
    return null;
  }
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const { glowStrength, ...colors } = PALETTES[dark ? 'dark' : 'light'];
  Object.entries(colors).forEach(([name, hex]) => gl.uniform3fv(uniform(name), rgb(hex)));
  gl.uniform1f(uniform('glowStrength'), glowStrength);
  const uCenter = uniform('center');
  const uRadius = uniform('radius');
  const uView = uniform('view');

  return {
    /** Centre and radius are in device pixels, measured from the top left. */
    render(cx: number, cy: number, radius: number, [lon, lat]: [number, number]) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uCenter, cx, canvas.height - cy);
      gl.uniform1f(uRadius, Math.max(radius, 1));
      gl.uniform2f(uView, (lon * Math.PI) / 180, (lat * Math.PI) / 180);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      shaders.forEach((s) => gl.deleteShader(s));
      gl.deleteProgram(program);
    },
  };
};
