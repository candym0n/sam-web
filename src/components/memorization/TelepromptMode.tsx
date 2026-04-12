'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    Alert,
    Button,
    Card,
    Group,
    Loader,
    ScrollArea,
    Stack,
    Text,
} from '@mantine/core';
import { useRecorder } from '@/domain/speech/recorder';
import { calculateUnitScores } from '@/domain/memorization/evaluate';

type TelepromptModeProps = {
    units: string[];
    threshold: number;
    onFinished?: (incorrect: number | null) => void;
};

export function TelepromptMode({
    units,
    threshold,
    onFinished,
}: TelepromptModeProps) {
    const [isRunning, setIsRunning] = useState(false);
    const [isStopping, setIsStopping] = useState(false);

    const referenceText = useMemo(() => units.join(' '), [units]);
    const recorder = useRecorder({ referenceText });

    const stopInFlightRef = useRef(false);
    const prevIsRecordingRef = useRef(recorder.isRecording);

    const handleStart = useCallback(async () => {
        if (isRunning || recorder.isRecording || isStopping) return;

        setIsRunning(true);
        await recorder.start();
    }, [isRunning, recorder, isStopping]);

    const handleStop = useCallback(async () => {
        if (stopInFlightRef.current) return;
        if (!isRunning && !recorder.isRecording) return;

        stopInFlightRef.current = true;
        setIsRunning(false);
        setIsStopping(true);

        try {
            const result = await recorder.stop();

            const words = result.jsonResults.map(a => a?.NBest?.[0]?.Words).flat();
            const scores = calculateUnitScores(words, units);
            const locationIncorrect = scores.findIndex((score) => score < threshold);
            
            console.log("Wrong at unit " + locationIncorrect);
            console.log(scores);

            onFinished?.(locationIncorrect === -1 ? null : locationIncorrect)
        } finally {
            setIsStopping(false);
            stopInFlightRef.current = false;
        }
    }, [isRunning, recorder, onFinished, units]);

    useEffect(() => {
        const wasRecording = prevIsRecordingRef.current;
        const isNowRecording = recorder.isRecording;

        if (wasRecording && !isNowRecording && isRunning && !stopInFlightRef.current) {
            handleStop();
        }

        prevIsRecordingRef.current = isNowRecording;
    }, [recorder.isRecording, isRunning, handleStop]);

    const startDisabled = isRunning || recorder.isRecording || isStopping;
    const stopDisabled = (!isRunning && !recorder.isRecording) || isStopping;

    const statusText = isStopping
        ? 'Processing…'
        : recorder.isRecording
            ? 'Listening…'
            : isRunning
                ? 'Stopping…'
                : 'Idle';

    return (
        <Card withBorder radius="md" padding="lg">
            <Stack gap="md">
                <Group justify="space-between" align="center">
                    <Text fw={600}>Teleprompt Practice</Text>
                    <Group gap="xs">
                        {isStopping && <Loader size="sm" />}
                        <Text size="sm" c={recorder.isRecording || isStopping ? 'blue' : 'dimmed'}>
                            {statusText}
                        </Text>
                    </Group>
                </Group>

                <Alert variant="light" color="blue">
                    Read the script below out loud. When you finish, stop the recording and
                    the app will check where you first went wrong.
                </Alert>

                <Card withBorder radius="md" padding="md">
                    <ScrollArea h={260} offsetScrollbars>
                        <Stack gap="sm">
                            {units.map((unit, index) => (
                                <Text key={`${index}-${unit}`} lh={1.7}>
                                    {unit}
                                </Text>
                            ))}
                        </Stack>
                    </ScrollArea>
                </Card>

                <Group justify="flex-end">
                    <Button onClick={handleStart} disabled={startDisabled}>
                        Start
                    </Button>
                    <Button color="red" variant="light" onClick={handleStop} disabled={stopDisabled}>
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
