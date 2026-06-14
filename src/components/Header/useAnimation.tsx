import { useEffect, useRef, useCallback,  useReducer } from "react";

function useAnimation(callback: any, options?: any) {
  const {
    enabled: initialEnabled = true,
    fps = null,
  } = options || {};
  const [, forceUpdate] = useReducer(x => x + 1, 0);
  const frame = useRef(0);
  const enabledRef = useRef(initialEnabled);
  const savedCallback = useRef(callback);
  const previousTimeStamp = useRef(0);
  const lastFrameTime = useRef(0);
  
  const frameInterval = fps ? 1000 / fps : 0;
  
  // Force effect to re-run when enabled changes


  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  // Control functions
  const start = useCallback(() => {
    if (!enabledRef.current) {
      enabledRef.current = true;
      forceUpdate()
    }
  }, []);

  const stop = useCallback(() => {
    if (enabledRef.current) {
      enabledRef.current = false;
      forceUpdate()
    }
  }, []);

  useEffect(() => {
    if (!enabledRef.current) return;

    const animate = (timeStamp: number) => {
      if (!enabledRef.current) return;
      
      // FPS limiting
      if (fps && frameInterval > 0) {
        const elapsed = timeStamp - lastFrameTime.current;
        if (elapsed < frameInterval) {
          frame.current = requestAnimationFrame(animate);
          return;
        }
        lastFrameTime.current = timeStamp;
      }
      
      // Delta time calculation
      let deltaTime = 0;
      if (previousTimeStamp.current !== 0) {
        deltaTime = timeStamp - previousTimeStamp.current;
      }
      previousTimeStamp.current = timeStamp;
      
      if (savedCallback.current) {
        savedCallback.current(deltaTime);
      }
      
      frame.current = requestAnimationFrame(animate);
    };
    
    previousTimeStamp.current = 0;
    lastFrameTime.current = 0;
    frame.current = requestAnimationFrame(animate);
    
    return () => {
      if (frame.current) {
        cancelAnimationFrame(frame.current);
      }
    };
  }, [forceUpdate, fps, frameInterval]); // Re-run when trigger changes

  return {
    isRunning: enabledRef.current,
    start,
    stop,
  };
}