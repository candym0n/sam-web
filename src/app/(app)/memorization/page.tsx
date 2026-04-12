'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
    Alert,
    Button,
    Group,
    SegmentedControl,
    Stack,
    Text,
    Title,
} from '@mantine/core';
import { TelepromptMode } from '@/components/memorization/TelepromptMode';
import { ParrotMode } from '@/components/memorization/ParrotMode';
import { useSpeechStore } from '@/stores/speechStore';
import { useProcessStore } from '@/stores/processStore';
import { speakText } from '@/domain/speech/textToSpeech';
import { MemorizationProcessStep } from '@/types/process';

const SPEECH_THRESHOLD = 0.6; // TODO: Make this configurable

export default function MemorizationPage() {
    const router = useRouter();
    const searchParams = useSearchParams();

    const speechId = searchParams.get('speechId');

    // Process / state management
    const startMemorizationProcess = useProcessStore(
        (state) => state.startMemorizationProcess,
    );
    const updateMemorizationProcess = useProcessStore(
        (state) => state.updateMemorizationProcess,
    );
    const currentState = useProcessStore((state) => state.process.currentState);

    // Speech data
    const updateSpeech = useSpeechStore((state) => state.updateSpeech);
    const getUnits = useSpeechStore((state) => state.getUnits);
    const numberOfUnits = useSpeechStore((state) => state.getNumberOfUnits);
    const speechExists = useSpeechStore((state) => state.speechExists(speechId));
    const name = useSpeechStore((state) => state.getSpeechTitle(speechId));

    // Units calculation
    const baseUnit = useProcessStore((state) => state.process.baseUnit);
    const lastCompletedUnit = useProcessStore((state) => state.process.lastCompletedUnit);
    const additionalUnitsPerTest = useProcessStore((state) => state.process.additionalUnitsPerTest);

    const unitsToTeleprompt: [number, number] = [0, Math.max(0, numberOfUnits(speechId))];
    const unitsToParrot: [number, number] = [baseUnit, lastCompletedUnit + additionalUnitsPerTest];
    const unitsToReview: [number, number] = [0, lastCompletedUnit];

    const units = getUnits(speechId, ...(
        currentState === MemorizationProcessStep.Teleprompt ? unitsToTeleprompt :
            currentState === MemorizationProcessStep.Test ? unitsToParrot :
                currentState === MemorizationProcessStep.Review ? unitsToReview :
                    [0, 0] as [number, number]
    ));

    // Local UI state
    const [subState, setSubState] = useState<
        'introduction' | 'recording' | 'readaloud'
    >('introduction');

    const handleTeleprompting = useCallback(async () => {
        switch (subState) {
            case 'introduction':
                await speakText({ type: 'ready' });
                setSubState('recording');
                break;
        }
    }, [subState]);

    const handleParroting = useCallback(async () => {
        switch (subState) {
            case 'introduction':
                await speakText({ type: 'intro' });
                setSubState('readaloud');
                break;
            case 'readaloud':
                await speakText({
                    text: units?.join(" ")
                });
                setSubState('recording');
                break;
        }
    }, [subState, units]);

    // Start process on mount and auto-update speech progress on unmount
    useEffect(() => {
        console.log('Starting and restarting!');
        startMemorizationProcess(speechId);

        return () => {
            console.log('Auto-updating speech progress on unmount');
            updateSpeech(speechId, useProcessStore.getState().process);
        };
    }, [speechId, startMemorizationProcess, updateSpeech]);

    // React to process state changes
    useEffect(() => {
        switch (currentState) {
            case MemorizationProcessStep.Teleprompt:
                handleTeleprompting();
                break;
            case MemorizationProcessStep.Review:
            case MemorizationProcessStep.Test:
                handleParroting();
                break;
        }
    }, [currentState, subState, handleTeleprompting, handleParroting]);

    // Guard: unknown speech
    if (!speechId || !speechExists) {
        return (
            <Stack>
                <Title order={1}>Memorization</Title>
                <Alert color="red" variant="light">
                    Could not find a speech with id "{speechId}" in the local store.
                </Alert>
                <Group>
                    <Button component={Link} href="/todo" variant="light">
                        Back to Todo
                    </Button>
                </Group>
            </Stack>
        );
    }


    return (
        <Stack gap="lg">
            <Stack gap={4}>
                <Title order={1}>{name}</Title>
                <Text c="dimmed">
                    Practice this speech in teleprompt mode or parrot mode.
                </Text>
                <Text size="sm" c="dimmed">
                    Speech ID: {speechId}
                </Text>
                <Text size="sm">
                    Memorizing <strong>{name}</strong>
                </Text>
            </Stack>

            {currentState === MemorizationProcessStep.Teleprompt &&
                subState === 'recording' && (
                    <Stack>
                        <Text fw={500}>Read this:</Text>
                        <TelepromptMode
                            units={units || []}
                            threshold={SPEECH_THRESHOLD}
                            onFinished={async (incorrect) => {
                                if (incorrect !== null) { // We got it wrong, do teleprompting again :(
                                    await speakText({ type: 'tryagain' });
                                    setSubState('introduction');
                                } else { // We got it right, introduce parroting
                                    setSubState('introduction');
                                }

                                updateMemorizationProcess({
                                    locationIncorrect: incorrect,
                                });
                            }}
                        />
                    </Stack>
                )}

            {(currentState === MemorizationProcessStep.Test || currentState === MemorizationProcessStep.Review) && (
                <ParrotMode
                    units={units || []}
                    threshold={SPEECH_THRESHOLD}
                    canRead={subState === 'recording'}
                    onFinished={async (incorrect) => {
                        await speakText({ type: incorrect === null ? 'good' : 'bad'});
                        setSubState('readaloud');
                        updateMemorizationProcess({
                            locationIncorrect: incorrect,
                        });
                    }}
                />
            )}

            {currentState === MemorizationProcessStep.Done && (
                <Text
                    ta="center"
                    fw={800}
                    lh={1.1}
                    w="100%"
                    size="lg"
                >
                    You did it!
                </Text>
            )}
        </Stack>
    );
}
