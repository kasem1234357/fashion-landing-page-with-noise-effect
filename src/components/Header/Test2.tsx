// ParallaxContainer.tsx
import  { useRef, useEffect } from 'react';
import { useMouseParallax } from './useMouseParallax';

const ParallaxContainer = () => {
  const layer1Ref = useRef<HTMLDivElement>(null);
  const layer2Ref = useRef<HTMLDivElement>(null);
  const layer3Ref = useRef<HTMLDivElement>(null);
  
  const { registerLayer, mousePosition, normalizedPosition } = useMouseParallax({
    maxMoveX: 150,
    maxMoveY: 100,
    smoothness: 0.08,  // Smooth, slightly delayed movement
    enabled: true
  });
  
  // Register layers with different speeds
  useEffect(() => {
    const cleanup1 = registerLayer(layer1Ref.current, 0.3, 0.3);  // Slow - feels far
    const cleanup2 = registerLayer(layer2Ref.current, 0.7, 0.5);  // Medium
    const cleanup3 = registerLayer(layer3Ref.current, 1.2, 0.8);  // Fast - feels close
    
    return () => {
      cleanup1?.();
      cleanup2?.();
      cleanup3?.();
    };
  }, [registerLayer]);
  
  return (
    <div className="container w-full h-full">
      <div 
        ref={layer1Ref}
        className="layer layer1 top-20 left-50"
        style={{ 
          position: 'absolute',
          transition: 'transform 0.1s ease-out'
        }}
      >
        I move slow (background)
      </div>
      
      <div 
        ref={layer2Ref}
        className="layer layer2 right-50"
        style={{ 
          position: 'absolute',
          transition: 'transform 0.1s ease-out'
        }}
      >
        I move medium
      </div>
      
      <div 
        ref={layer3Ref}
        className="layer layer3 top-50 left-100"
        style={{ 
          position: 'absolute',
          transition: 'transform 0.1s ease-out'
        }}
      >
        I move fast (foreground)
      </div>
      
      {/* Debug info */}
      <div className="debug">
        Mouse: ({mousePosition.x}, {mousePosition.y})<br />
        Normalized: ({normalizedPosition.x.toFixed(2)}, {normalizedPosition.y.toFixed(2)})
      </div>
    </div>
  );
};

export default ParallaxContainer;