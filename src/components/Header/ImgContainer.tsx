//@ts-nocheck
import { useState, useRef, useEffect, useCallback } from "react";
import * as THREE from "three";
import img1 from '../../assets/image1.jpg';
import img2 from '../../assets/image2.png';
import img3 from '../../assets/image3.png';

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
  uniform sampler2D tex3;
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
    if (idx == 2) return texture2D(tex2, uv);
    return texture2D(tex3, uv);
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

const IMAGES = [
  {url:new URL('../../assets/image1.jpg', import.meta.url).href},
   {url:new URL('../../assets/image2.png', import.meta.url).href},
   {url:new URL('../../assets/image3.png', import.meta.url).href},
   {url:new URL('../../assets/image4.png', import.meta.url).href},
]
const lerp = (start, end, amt) => (1 - amt) * start + amt * end;
type Props = {
    headerRef:any
}

function ImgContainer({headerRef}: Props) {
    const mountRef = useRef(null);
      const [movementPositions, setMovementPositions] = useState<{x:number,y:number}>({x:0,y:0})
      
      // FIX 2: Track fromIndex + toIndex separately so labels and the shader
      //         always know which two images are being blended.
      const [fromIndex, setFromIndex] = useState(0);
      const [toIndex, setToIndex] = useState(1);
      const [loadState, setLoadState] = useState("loading");
      const [angleDeg, setAngleDeg] = useState(0);
      const containerRef =useRef()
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
      const handleToggle = useCallback((index:number) => {
        if(index == activeIndexRef.current) return 
        const next = (index ) % IMAGES.length;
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
                console.log(textures);
                
              textures.forEach((t) => t.dispose());
              return;
            }
    
            // FIX 4: Uniforms now use tex0/tex1/tex2 + separate index uniforms
            //         instead of encoding blend mode into the progress float.
            const uniforms = {
              tex0: { value: textures[0] },
              tex1: { value: textures[1] },
              tex2: { value: textures[2] },
              tex3: { value: textures[3] },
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
            const rect = containerRef.current.getBoundingClientRect();
         
            const aspect = rect.width/rect.height ;
            const fovRad = THREE.MathUtils.degToRad(75);
            const frustumH = 2 * camera.position.z * Math.tan(fovRad / 2);
            const frustumW = frustumH * camera.aspect;
            const planeW = Math.max(1, frustumW );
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
            materialRef.current.uniforms.tex3.value?.dispose();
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
useEffect(()=>{
    const element = headerRef.current;
    if(!element) return
    const movementAction = (e) => {
        const rect = element.getBoundingClientRect();
        setMovementPositions({
            x: ((e.clientX - rect.x)/rect.width)*2 -1,
            y: ((e.clientY - rect.y)/rect.height)*2 -1
        })
    }
    
    
    
    element.addEventListener('mousemove', movementAction)
    return ()=>{
        element.removeEventListener('mousemove', movementAction)
    }
}, [])
    
  return (
   <>
   <div className="box1 movement bg-white w-42 h-26 absolute top-[4%]  -left-7 rounded-md shadow-lg uppercase text-highlight-text p-4 flex flex-col items-start justify-between text-sm font-semibold z-10" style={{
    transform:`translate(${movementPositions.x * 30 * 0.3}px, ${movementPositions.y * 30 * 0.3}px) `
   }}>
            <h3>core <br /> plates</h3>
            <ul className="flex w-full justify-between items-center ">
             {["#65401F","#1D1E1B","#DBC4B5","#E3E5E2"].map((item, index)=>(
                <li key={index} className="w-6 h-6 rounded-full cursor-pointer" style={{backgroundColor:item}} onClick={()=>{
                    handleToggle(index)
                }}></li>
             ))}
            </ul>
          </div>
      <svg className="absolute  top-[8%] -left-42" width="200" height="200" viewBox="0 0 200 200">
  <path d="M 140 20 A 160 160 0 0 0 20 180" stroke="#DBD5CE" strokeWidth="2" fill="transparent"/>
</svg>
        <div className="absolute inset-0 w-full h-full rounded-t-[400px] rounded-b-[100px] overflow-hidden" ref={containerRef}>
    <div
    className=""
    
        ref={mountRef}
        style={{ width:'100%',height:"100%", }}
      />
    </div>
   </>
  )
}

export default ImgContainer