// hooks/useMouseParallax.ts
import { useEffect, useRef, useState } from 'react';

interface ParallaxLayer {
  element: HTMLElement | null;
  speedX: number;
  speedY: number;
}

interface UseMouseParallaxOptions {
  maxMoveX?: number;    // Max horizontal movement in pixels
  maxMoveY?: number;    // Max vertical movement in pixels
  smoothness?: number;  // 0-1, lower = smoother but slower
  enabled?: boolean;    // Toggle effect on/off
  reverseDirection?: boolean; // Reverse movement direction
}

export const useMouseParallax = (options: UseMouseParallaxOptions = {}) => {
  const {
    maxMoveX = 100,
    maxMoveY = 100,
    smoothness = 0.1,
    enabled = true,
    reverseDirection = false
  } = options;

  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
  const [normalizedPosition, setNormalizedPosition] = useState({ x: 0, y: 0 });
  
  const layersRef = useRef<ParallaxLayer[]>([]);
  const animationRef = useRef<number>(0);
  const targetsRef = useRef<{ x: number; y: number }[]>([]);
  const currentsRef = useRef<{ x: number; y: number }[]>([]);

  // Register layers to be animated
  const registerLayer = (element: HTMLElement | null, speedX: number, speedY: number) => {
    if (!element) return;
    
    layersRef.current.push({ element, speedX, speedY });
    targetsRef.current.push({ x: 0, y: 0 });
    currentsRef.current.push({ x: 0, y: 0 });
    
    // Return cleanup function
    return () => {
      const index = layersRef.current.findIndex(layer => layer.element === element);
      if (index !== -1) {
        layersRef.current.splice(index, 1);
        targetsRef.current.splice(index, 1);
        currentsRef.current.splice(index, 1);
      }
    };
  };

  // Handle mouse movement
  useEffect(() => {
    if (!enabled) return;

    const handleMouseMove = (e: MouseEvent) => {
      const mouseX = e.clientX / window.innerWidth;
      const mouseY = e.clientY / window.innerHeight;
      
      setMousePosition({ x: e.clientX, y: e.clientY });
      
      // Normalize to -1 to 1 range
      let normalizedX = (mouseX * 2 - 1);
      let normalizedY = (mouseY * 2 - 1);
      
      if (reverseDirection) {
        normalizedX *= -1;
        normalizedY *= -1;
      }
      
      setNormalizedPosition({ x: normalizedX, y: normalizedY });
      
      // Update targets for each layer
      layersRef.current.forEach((layer, index) => {
        targetsRef.current[index] = {
          x: normalizedX * maxMoveX * layer.speedX,
          y: normalizedY * maxMoveY * layer.speedY
        };
      });
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [enabled, maxMoveX, maxMoveY, reverseDirection]);

  // Animation loop
  useEffect(() => {
    if (!enabled) return;

    const animate = () => {
      let needsUpdate = false;
      
      layersRef.current.forEach((layer, index) => {
        const oldX = currentsRef.current[index].x;
        const oldY = currentsRef.current[index].y;
        
        // Apply smoothing
        currentsRef.current[index].x += (targetsRef.current[index].x - currentsRef.current[index].x) * smoothness;
        currentsRef.current[index].y += (targetsRef.current[index].y - currentsRef.current[index].y) * smoothness;
        
        // Update DOM if position changed significantly
        if (Math.abs(oldX - currentsRef.current[index].x) > 0.01 || 
            Math.abs(oldY - currentsRef.current[index].y) > 0.01) {
          needsUpdate = true;
          
          if (layer.element) {
            layer.element.style.transform = `translate(${currentsRef.current[index].x}px, ${currentsRef.current[index].y}px)`;
          }
        }
      });
      
      animationRef.current = requestAnimationFrame(animate);
    };
    
    animate();
    
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [enabled, smoothness]);

  return {
    mousePosition,
    normalizedPosition,
    registerLayer,
    currentPositions: currentsRef.current
  };
};
