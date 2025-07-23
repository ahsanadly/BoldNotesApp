import React, { useEffect, useRef, useState } from 'react';
import { Dimensions, View } from 'react-native';
import { Canvas, Rect } from '@shopify/react-native-skia';

const BAR_COUNT = 90;
const CANVAS_WIDTH = Dimensions.get('window').width - 90;
const CANVAS_HEIGHT = 80;
const BAR_WIDTH = 2;
const BAR_SPACING = 2;
const BAR_COLOR = '#34C759';

function lerp(a: number, b: number, t: number) {
    return a + (b - a) * t;
}

interface WaveformProps {
    isPaused?: boolean;
}

const Waveform = ({ isPaused = false }: WaveformProps) => {
    const [values, setValues] = useState<number[]>(Array(BAR_COUNT).fill(0));
    const targets = useRef<number[]>(Array(BAR_COUNT).fill(0));

    useEffect(() => {
        if (isPaused) {
            setValues(Array(BAR_COUNT).fill(0.05));
            return;
        }

        const interval = setInterval(() => {
            const rms = Math.random() > 0.05 ? Math.random() : 0;
            for (let i = 0; i < BAR_COUNT; i++) {
                targets.current[i] = rms * (0.3 + Math.random() * 0.7);
            }
        }, 100);

        return () => clearInterval(interval);
    }, [isPaused]);

    useEffect(() => {
        if (isPaused) return;

        let animationFrameId: number;

        const animate = () => {
            setValues(prev =>
                prev.map((val, i) => lerp(val, targets.current[i], 0.2))
            );
            animationFrameId = requestAnimationFrame(animate);
        };

        animate();
        return () => cancelAnimationFrame(animationFrameId);
    }, [isPaused]);

    return (
        <View style={{ height: CANVAS_HEIGHT, alignItems: 'center', marginVertical: 50 }}>
            <Canvas style={{ width: CANVAS_WIDTH, height: CANVAS_HEIGHT }}>
                {values.map((val, i) => {
                    const x = i * (BAR_WIDTH + BAR_SPACING);
                    const yCenter = CANVAS_HEIGHT / 2;
                    const height = val * (CANVAS_HEIGHT / 2 - 2);

                    return (
                        <Rect
                            key={i}
                            x={x}
                            y={yCenter - height}
                            width={BAR_WIDTH}
                            height={height * 2}
                            color={BAR_COLOR}
                        />
                    );
                })}
            </Canvas>
        </View>
    );
};

export default Waveform;