'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
    Alert,
    Anchor,
    Button,
    Group,
    SegmentedControl,
    Stack,
    Text,
    Title,
} from '@mantine/core';
import { TelepromptMode } from '@/components/memorization/TelepromptMode';
import { useSpeechStore } from '@/stores/speechStore';
import { useProcessStore } from '@/stores/processStore';
import { speakText } from '@/domain/speech/textToSpeech';
import { MemorizationProcessStep } from '@/types/process';

function ParrotModePlaceholder({ units }: { units: string[] }) {
    return (
        <Alert color="grape" variant="light">
            <Text fw={500}>Parrot mode is not implemented yet.</Text>
            <Text size="sm" mt="xs">
                This speech currently has {units.length} unit{units.length === 1 ? '' : 's'}.
            </Text>
        </Alert>
    );
}

export default function MemorizationPage() {
    const router = useRouter();
    const searchParams = useSearchParams();

    const speechId = searchParams.get('speechId');

    // Process / state management
    const startMemorizationProcess = useProcessStore(state => state.startMemorizationProcess);
    const updateMemorizationProcess = useProcessStore(state => state.updateMemorizationProcess);
    const currentState = useProcessStore(state => state.process.currentState);

    // Speech data
    const updateSpeech = useSpeechStore((state) => state.updateSpeech);
    const getUnits = useSpeechStore((state) => state.getUnits);
    const numberOfUnits = useSpeechStore((state) => state.getNumberOfUnits(speechId));
    const speechExists = useSpeechStore((state) => state.speechExists(speechId));
    const name = useSpeechStore((state) => state.getSpeechTitle(speechId));

    // Local UI state
    const [subState, setSubState] = useState<
        "introduction" | // Instructions for teleprompting, introduction to application.
        "recording" |    // User is speaking and being recorded
        "readaloud"      // SAM is reading the script aloud for the user to listen and repeat
    >("introduction");

    if (!speechExists) {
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

    // --- State management logic ---

    const handleTeleprompting = async () => {
        switch (subState) {
            case "introduction":
                await speakText({ type: "ready" })
                setSubState("recording");
                break;
        }
    };

    const allUnits = getUnits(
        speechId,
        0,
        Math.max(0, numberOfUnits - 1)
    );

    return (
        <Stack gap="lg">
            <Stack gap={4}>
                <Title order={1}>{name}</Title>
            </Stack>

            {currentState === MemorizationProcessStep.Teleprompt ? (
                <TelepromptMode
                    units={allUnits!}
                    onFinished={async (incorrect) => {
                        console.log('First incorrect unit:', incorrect);
                        if (incorrect !== null) {
                            await speakText({ type: "tryagain" });
                            setSubState("introduction");
                        }
                    }}
                />
            ) : (
                <ParrotModePlaceholder units={allUnits!} />
            )}
        </Stack>
    );
}
