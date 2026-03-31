import { Canvas } from '@react-three/fiber';
import { Suspense, useEffect, useRef, useState } from 'react';
import ModelController from './motion/ModelController';
import { LipSyncSegment } from '@/app/types/interface';

type AvatarSceneProps = {
  jsonFilename?: string;
  mp3Filename?: string;
  segments?: LipSyncSegment[];
  ModelComponent: React.ForwardRefExoticComponent<any>;
  glbPath: string;
  currentAction?: string;
  onAudioEnd?: () => void;
};


export default function AvatarScene({
  jsonFilename,
  mp3Filename,
  segments,
  ModelComponent,
  glbPath,
  currentAction = 'breath',
  onAudioEnd,
}: AvatarSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [key, setKey] = useState(0);

  // WebGL Context Lost 처리
  useEffect(() => {
    const handleContextLost = (event: Event) => {
      event.preventDefault();
      console.warn('WebGL context lost. Attempting to restore...');
      setTimeout(() => setKey(prev => prev + 1), 100);
    };

    const handleContextRestored = () => {
      console.log('WebGL context restored');
    };

    const canvas = containerRef.current?.querySelector('canvas');
    if (canvas) {
      canvas.addEventListener('webglcontextlost', handleContextLost);
      canvas.addEventListener('webglcontextrestored', handleContextRestored);
    }

    return () => {
      if (canvas) {
        canvas.removeEventListener('webglcontextlost', handleContextLost);
        canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      }
    };
  }, []);


    return (
        <div ref={containerRef} style={{ height: '60vh', width: '95%'}}>
            <Canvas
                key={key}
                dpr={[1, 1.5]}
                orthographic
                camera={{
                    zoom: 135,
                    near: 1,
                    far: 50,
                    position: [0, 0, 45],
                }}
                gl={{ 
                    preserveDrawingBuffer: false,
                    antialias: true,
                    powerPreference: 'high-performance'
                }}
            >
                <ambientLight intensity={0.3}/>

                {/* 강한 정면 광원 */}
                <directionalLight
                    position={[3, 0, 5]} // 정면에서 쏘는 위치
                    intensity={3}        // 매우 강하게
                    color="#ffffff"
                    castShadow
                    shadow-mapSize-width={2048}
                    shadow-mapSize-height={2048}
                    shadow-bias={-0.001}
                />
                <directionalLight position={[-10, 0, 1]} intensity={0.4}/>


                <Suspense fallback={null}>
                    <ModelController
                        ModelComponent={ModelComponent}
                        glbPath={glbPath}
                        jsonFilename={jsonFilename}
                        mp3Filename={mp3Filename}
                        segments={segments}
                        currentAction={currentAction}
                        onAudioEnd={onAudioEnd}
                    />
                </Suspense>
            </Canvas>
        </div>
    );
}
