import React, { useEffect, useState } from 'react';
import { View, TouchableOpacity, Image, StyleSheet } from 'react-native';
import Animated, {
    useSharedValue,
    withRepeat,
    withTiming,
    cancelAnimation,
    Easing,
} from 'react-native-reanimated';
import { Canvas, Circle } from '@shopify/react-native-skia';
import StartRecording from '../assets/Icons/Record.png';
import PauseRecording from '../assets/Icons/Pause.png';
import { theme } from '../constants/THEME';

const PULSE_SIZE = 150;

const PulseButtonSkia = ({ paused, onPress }: { paused: boolean; onPress: () => void }) => {
    const radius = useSharedValue(30);
    const opacity = useSharedValue(0.5);

    const [r, setR] = useState(30);
    const [o, setO] = useState(0.5);

    useEffect(() => {
        let interval: NodeJS.Timer;

        if (!paused) {
            radius.value = withRepeat(
                withTiming(PULSE_SIZE / 2, { duration: 1000, easing: Easing.out(Easing.cubic) }),
                -1,
                false
            );

            opacity.value = withRepeat(
                withTiming(0, { duration: 1000, easing: Easing.linear }),
                -1,
                false
            );

            interval = setInterval(() => {
                setR(radius.value);
                setO(opacity.value);
            }, 16);
        } else {
            cancelAnimation(radius);
            cancelAnimation(opacity);
            radius.value = 30;
            opacity.value = 0.5;
            setR(30);
            setO(0.5);
        }

        return () => {
            clearInterval(interval);
        };
    }, [paused]);

    return (
        <View style={styles.wrapper}>
            <Canvas style={styles.canvas}>
                <Circle
                    cx={PULSE_SIZE / 2}
                    cy={PULSE_SIZE / 2}
                    r={r}
                    color="#34C759"
                    opacity={o}
                />
            </Canvas>

            <TouchableOpacity
                style={styles.button}
                onPress={onPress}
                activeOpacity={0.7}>
                <Image
                    source={paused ? StartRecording : PauseRecording}
                    style={paused ? styles.recordIcon : styles.pauseIcon}
                />
            </TouchableOpacity>
        </View>
    );
};

export default PulseButtonSkia;

const styles = StyleSheet.create({
    wrapper: {
        width: PULSE_SIZE,
        height: PULSE_SIZE,
        alignItems: 'center',
        justifyContent: 'center',
        alignSelf: 'center',
    },
    canvas: {
        position: 'absolute',
        width: PULSE_SIZE,
        height: PULSE_SIZE,
    },
    button: {
        width: 105,
        height: 105,
        borderRadius: 105 / 2,
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.1,
        shadowRadius: 4.84,
        zIndex: 1,
    },
    recordIcon: {
        width: 40,
        height: 40,
        resizeMode: 'contain',
    },
    pauseIcon: {
        width: 60,
        height: 60,
        resizeMode: 'contain',
    },
});
