'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    Alert,
    Button,
    Card,
    Group,
    Loader,
    Stack,
    Text,
} from '@mantine/core';
import { useRecorder } from '@/domain/speech/recorder';
import { calculateUnitScores } from '@/domain/memorization/evaluate';

type ParrotModeProps = {
    units: string[];
    canRead: boolean;
    threshold: number;
    onFinished?: (incorrect: number | null) => void;
};

export function ParrotMode({
    units,
    canRead,
    onFinished,
    threshold
}: ParrotModeProps) {
    const [isRunning, setIsRunning] = useState(false);
    const [isStopping, setIsStopping] = useState(false);

    const referenceText = useMemo(() => units.join(' '), [units]);
    const recorder = useRecorder({ referenceText });

    const stopInFlightRef = useRef(false);
    const prevIsRecordingRef = useRef(recorder.isRecording);
    const prevCanReadRef = useRef(false);

    const handleStart = useCallback(async () => {
        if (!canRead || isRunning || recorder.isRecording || isStopping) return;

        // Begin recording!
        setIsRunning(true);
        await recorder.start();
    }, [canRead, isRunning, recorder, isStopping]);

    const handleStop = useCallback(async () => {
        if (stopInFlightRef.current) return;
        if (!isRunning && !recorder.isRecording) return;

        stopInFlightRef.current = true;
        setIsRunning(false);
        setIsStopping(true);

        try {
            const result = await recorder.stop();

            const words = result.jsonResults[0]?.NBest?.[0]?.Words ?? [];
            const scores = calculateUnitScores(words, units);
            const locationIncorrect = scores.findIndex((score) => score < threshold);

            onFinished?.(locationIncorrect == -1 ? null : locationIncorrect);
        } finally {
            setIsStopping(false);
            stopInFlightRef.current = false;
        }
    }, [isRunning, recorder, onFinished, units]);

    useEffect(() => {
        const wasCanRead = prevCanReadRef.current;

        if (!wasCanRead && canRead) {
            handleStart();
        }

        if (wasCanRead && !canRead) {
            handleStop();
        }

        prevCanReadRef.current = canRead;
    }, [canRead, handleStart, handleStop]);

    useEffect(() => {
        const wasRecording = prevIsRecordingRef.current;
        const isNowRecording = recorder.isRecording;

        if (wasRecording && !isNowRecording && isRunning && !stopInFlightRef.current) {
            handleStop();
        }

        prevIsRecordingRef.current = isNowRecording;
    }, [recorder.isRecording, isRunning, handleStop]);

    const stopDisabled = (!isRunning && !recorder.isRecording) || isStopping;

    const statusText = isStopping
        ? 'Processing…'
        : recorder.isRecording
            ? 'Listening…'
            : canRead
                ? 'Ready to read'
                : 'Cannot read';

    return (
        <Card withBorder radius="md" padding="lg">
            <Stack gap="md">
                <Group justify="space-between" align="center">
                    <Text fw={600}>Parrot Mode</Text>
                    <Group gap="xs">
                        {isStopping && <Loader size="sm" />}
                        <Text size="sm" c={recorder.isRecording || isStopping ? 'blue' : 'dimmed'}>
                            {statusText}
                        </Text>
                    </Group>
                </Group>

                <Alert variant="light" color={canRead ? 'green' : 'gray'}>
                    Recording starts automatically when reading becomes available. Press stop when
                    you are done.
                </Alert>

                <Card withBorder radius="md" padding="xl">
                    <Text
                        ta="center"
                        fw={900}
                        style={{
                            fontSize: 'clamp(2rem, 8vw, 5rem)',
                            lineHeight: 1.1,
                            letterSpacing: '-0.03em',
                        }}
                        c={canRead ? 'green' : 'red'}
                    >
                        {canRead ? 'CAN READ' : 'CANNOT READ'}
                    </Text>
                </Card>

                <Group justify="flex-end">
                    <Button
                        color="red"
                        variant="light"
                        onClick={handleStop}
                        disabled={stopDisabled}
                    >
                        Stop
                    </Button>
                </Group>

                <Text size="sm" c="dimmed" ta="center">
                    {units.length} unit{units.length === 1 ? '' : 's'}
                </Text>
            </Stack>
        </Card>
    );
}
