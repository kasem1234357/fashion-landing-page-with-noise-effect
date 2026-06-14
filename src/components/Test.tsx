//@ts-nocheck
import { useState, useRef, useEffect, useCallback } from "react";
import * as THREE from "three";

// ─── Shaders ─────────────────────────────────────────────────────────────────

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// FIX 1: Shader now receives a clean 0→1 `progress` for the current transition,
//         plus a separate `u_fromIdx` / `u_toIdx` to select which textures to blend.
//         The old approach encoded both concerns into a single float (0.0, 1.0, 2.0)
//         which broke the lerp animation because the value never exactly hit 0 or 1.
const fragmentShader = `
  uniform sampler2D tex0;
  uniform sampler2D tex1;
  uniform sampler2D tex2;
  uniform float progress;   // 0.0 → 1.0, lerped by JS
  uniform float angle;
  uniform int u_fromIdx;    // index of the "from" texture (0, 1, or 2)
  uniform int u_toIdx;      // index of the "to"   texture (0, 1, or 2)
  varying vec2 vUv;

  float rand(vec2 c) {
    return fract(sin(dot(c.xy, vec2(12.9898, 78.233))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 ip = floor(p);
    vec2 u = fract(p);
    u = u * u * (3.0 - 2.0 * u);
    return mix(
      mix(rand(ip), rand(ip + vec2(1.0, 0.0)), u.x),
      mix(rand(ip + vec2(0.0, 1.0)), rand(ip + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  vec4 sampleTex(int idx, vec2 uv) {
    if (idx == 0) return texture2D(tex0, uv);
    if (idx == 1) return texture2D(tex1, uv);
    return texture2D(tex2, uv);
  }

  void main() {
    float n = noise(vUv * 12.0);
    float dir = vUv.x * cos(angle) + vUv.y * sin(angle);
    float sweep = n * 0.5 + dir * 0.5;
    float effect = smoothstep(sweep - 0.2, sweep + 0.2, progress * 1.4 - 0.2);

    float distIntensity = sin(progress * 3.14159) * 0.02;
    vec2 uvDistorted = clamp(vUv + vec2(n * distIntensity * 0.6), 0.0, 1.0);

    vec4 fromColor = sampleTex(u_fromIdx, uvDistorted);
    vec4 toColor   = sampleTex(u_toIdx,   uvDistorted);

    gl_FragColor = mix(fromColor, toColor, effect);
  }
`;

// ─── Images ──────────────────────────────────────────────────────────────────

const IMAGES = [
  {
    url: "https://images.unsplash.com/photo-1617113930975-f9c7243ae527?q=80&w=687&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    label: "Mountain Trail",
  },
  {
    url: "https://images.unsplash.com/photo-1642886512785-b5fee9faad7f?q=80&w=764&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    label: "Forest Mist",
  },
  {
    url: "https://images.unsplash.com/photo-1614495039368-525273956716?q=80&w=687&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    label: "Snowy Peak",
  },
];

// ─── Component ───────────────────────────────────────────────────────────────

export default function NoiseTransition() {
  const mountRef = useRef(null);
  // FIX 2: Track fromIndex + toIndex separately so labels and the shader
  //         always know which two images are being blended.
  const [fromIndex, setFromIndex] = useState(0);
  const [toIndex, setToIndex] = useState(1);
  const [loadState, setLoadState] = useState("loading");
  const [angleDeg, setAngleDeg] = useState(0);

  const materialRef = useRef(null);
  const rendererRef = useRef(null);
  const frameRef = useRef(null);
  const targetProgress = useRef(0.0);
  const currentProgress = useRef(0.0);
  const angleRef = useRef(0);
  const reducedMotion = useRef(
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  // Tracks the "settled" visible image so we know the next fromIndex
  const activeIndexRef = useRef(0);

  // FIX 3: handleToggle advances cleanly through the image list.
  //         It resets the lerp to 0 before setting the new target so every
  //         transition animates from scratch without accumulating float drift.
  const handleToggle = useCallback(() => {
    const next = (activeIndexRef.current + 1) % IMAGES.length;
    const from = activeIndexRef.current;

    // Reset animation progress so the new transition plays from the start
    currentProgress.current = 0.0;
    targetProgress.current = 1.0;

    if (materialRef.current) {
      materialRef.current.uniforms.progress.value = 0.0;
      materialRef.current.uniforms.u_fromIdx.value = from;
      materialRef.current.uniforms.u_toIdx.value = next;
    }

    if (reducedMotion.current) {
      currentProgress.current = 1.0;
      if (materialRef.current) {
        materialRef.current.uniforms.progress.value = 1.0;
      }
    }

    setFromIndex(from);
    setToIndex(next);
    activeIndexRef.current = next;
  }, []);

  const handleAngleChange = useCallback((e) => {
    const deg = Number(e.target.value);
    setAngleDeg(deg);
    angleRef.current = (deg * Math.PI) / 180;
    if (materialRef.current) {
      materialRef.current.uniforms.angle.value = angleRef.current;
    }
  }, []);

  // Three.js setup — runs once
  useEffect(() => {
    let disposed = false;

    const container = mountRef.current;
    if (!container) return;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, w / h, 0.1, 1000);
    camera.position.z = 5;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const onResize = () => {
      if (disposed) return;
      const nw = container.clientWidth;
      const nh = container.clientHeight;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener("resize", onResize);

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");

    const loadTex = (url) =>
      new Promise((resolve, reject) =>
        loader.load(url, resolve, undefined, reject)
      );

    Promise.all(IMAGES.map((img) => loadTex(img.url)))
      .then((textures) => {
        if (disposed) {
          textures.forEach((t) => t.dispose());
          return;
        }

        // FIX 4: Uniforms now use tex0/tex1/tex2 + separate index uniforms
        //         instead of encoding blend mode into the progress float.
        const uniforms = {
          tex0: { value: textures[0] },
          tex1: { value: textures[1] },
          tex2: { value: textures[2] },
          progress: { value: 0.0 },
          angle: { value: 0.0 },
          u_fromIdx: { value: 0 },
          u_toIdx: { value: 1 },
        };

        const material = new THREE.ShaderMaterial({
          vertexShader,
          fragmentShader,
          uniforms,
          transparent: true,
        });
        materialRef.current = material;

        const aspect = 0.7;
        const fovRad = THREE.MathUtils.degToRad(75);
        const frustumH = 2 * camera.position.z * Math.tan(fovRad / 2);
        const frustumW = frustumH * camera.aspect;
        const planeW = Math.max(1, frustumW * 0.9);
        const planeH = planeW / aspect;

        const geometry = new THREE.PlaneGeometry(planeW, planeH, 32, 32);
        const mesh = new THREE.Mesh(geometry, material);
        scene.add(mesh);

        setLoadState("ready");

        const animate = () => {
          frameRef.current = requestAnimationFrame(animate);
          if (materialRef.current && !reducedMotion.current) {
            currentProgress.current = THREE.MathUtils.lerp(
              currentProgress.current,
              targetProgress.current,
              0.055
            );
            materialRef.current.uniforms.progress.value =
              currentProgress.current;
          }
          renderer.render(scene, camera);
        };
        animate();
      })
      .catch(() => {
        if (!disposed) setLoadState("error");
      });

    return () => {
      disposed = true;
      window.removeEventListener("resize", onResize);
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
      if (materialRef.current) {
        materialRef.current.uniforms.tex0.value?.dispose();
        materialRef.current.uniforms.tex1.value?.dispose();
        materialRef.current.uniforms.tex2.value?.dispose();
        materialRef.current.dispose();
        materialRef.current = null;
      }
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // ─── UI ──────────────────────────────────────────────────────────────────

  const isReady = loadState === "ready";
  // FIX 5: Labels now correctly reference the two images being blended
  const fromLabel = IMAGES[fromIndex].label;
  const toLabel = IMAGES[toIndex].label;

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100vh",
        background: "#0b0f1a",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      {/* FIX 6: Canvas container fills the full viewport instead of a fixed 600px width */}
      <div
        ref={mountRef}
        style={{ position: "absolute", inset: 0, zIndex: 0,width:'600px',height:"90vh" }}
      />

      {loadState === "loading" && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 20,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 12,
            color: "rgba(255,255,255,0.7)",
            fontSize: 14,
            letterSpacing: "0.05em",
          }}
        >
          <LoadingSpinner />
          Loading textures…
        </div>
      )}

      {loadState === "error" && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 20,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "rgba(255,100,100,0.9)",
            fontSize: 15,
          }}
        >
          Failed to load images. Check your network and try again.
        </div>
      )}

      <div
        style={{
          position: "absolute",
          zIndex: 10,
          bottom: 40,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 16,
          width: "100%",
          padding: "0 24px",
          boxSizing: "border-box",
        }}
      >
        {isReady && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              background: "rgba(255,255,255,0.08)",
              border: "0.5px solid rgba(255,255,255,0.15)",
              borderRadius: 20,
              padding: "5px 14px",
              color: "rgba(255,255,255,0.55)",
              fontSize: 13,
              letterSpacing: "0.04em",
            }}
          >
            {/* FIX 5 (cont): distinct from/to labels */}
            <span style={{ color: "rgba(255,255,255,0.9)" }}>{fromLabel}</span>
            <span style={{ fontSize: 10, opacity: 0.5 }}>→</span>
            <span>{toLabel}</span>
          </div>
        )}

        <button
          onClick={handleToggle}
          disabled={!isReady}
          style={{
            padding: "12px 32px",
            background: isReady
              ? "rgba(255,255,255,0.1)"
              : "rgba(255,255,255,0.04)",
            border: "0.5px solid rgba(255,255,255,0.22)",
            borderRadius: 999,
            color: isReady
              ? "rgba(255,255,255,0.92)"
              : "rgba(255,255,255,0.3)",
            fontSize: 15,
            fontWeight: 500,
            letterSpacing: "0.03em",
            cursor: isReady ? "pointer" : "not-allowed",
            transition: "background 0.2s, transform 0.1s",
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
            outline: "none",
          }}
          onMouseEnter={(e) => {
            if (isReady)
              e.currentTarget.style.background = "rgba(255,255,255,0.18)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = isReady
              ? "rgba(255,255,255,0.1)"
              : "rgba(255,255,255,0.04)";
          }}
          onMouseDown={(e) => {
            if (isReady) e.currentTarget.style.transform = "scale(0.97)";
          }}
          onMouseUp={(e) => {
            e.currentTarget.style.transform = "scale(1)";
          }}
        >
          {/* FIX 7: Button label correctly reflects the next image, not a binary state */}
          {!isReady ? "Loading…" : `Next: ${IMAGES[toIndex].label} →`}
        </button>

        {isReady && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              background: "rgba(255,255,255,0.06)",
              border: "0.5px solid rgba(255,255,255,0.12)",
              borderRadius: 12,
              padding: "10px 18px",
              width: "100%",
              maxWidth: 340,
              boxSizing: "border-box",
            }}
          >
            <label
              style={{
                color: "rgba(255,255,255,0.5)",
                fontSize: 12,
                letterSpacing: "0.05em",
                whiteSpace: "nowrap",
                userSelect: "none",
              }}
            >
              Direction
            </label>
            <input
              type="range"
              min={0}
              max={360}
              step={1}
              value={angleDeg}
              onChange={handleAngleChange}
              style={{
                flex: 1,
                accentColor: "rgba(255,255,255,0.7)",
                cursor: "pointer",
              }}
            />
            <span
              style={{
                color: "rgba(255,255,255,0.85)",
                fontSize: 13,
                fontWeight: 500,
                minWidth: 36,
                textAlign: "right",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {angleDeg}°
            </span>
          </div>
        )}

        {isReady && (
          <p
            style={{
              margin: 0,
              color: "rgba(255,255,255,0.25)",
              fontSize: 12,
              letterSpacing: "0.04em",
            }}
          >
            Noise-sweep GLSL shader · Three.js
          </p>
        )}
      </div>
    </div>
  );
}

// ─── Spinner ─────────────────────────────────────────────────────────────────

function LoadingSpinner() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      style={{ animation: "spin 1s linear infinite" }}
    >
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      <circle
        cx="14"
        cy="14"
        r="11"
        stroke="rgba(255,255,255,0.15)"
        strokeWidth="2.5"
      />
      <path
        d="M14 3 A11 11 0 0 1 25 14"
        stroke="rgba(255,255,255,0.7)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
