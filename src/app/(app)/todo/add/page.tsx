"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
    Button,
    Container,
    Group,
    Stack,
    Text,
    TextInput,
    Textarea,
    Title,
} from "@mantine/core";
import { useSpeechStore } from "@/stores/speechStore";

export default function AddTodoItemPage() {
    const router = useRouter();
    const addSpeech = useSpeechStore((state) => state.addSpeech);

    const [title, setTitle] = useState("");
    const [unitsText, setUnitsText] = useState("");

    const handleSave = () => {
        const units = unitsText
            .split("\n")
            .map((unit) => unit.trim())
            .filter((unit) => unit.length > 0);

        if (!title.trim() || units.length === 0) {
            return;
        }

        addSpeech({
            id: crypto.randomUUID(),
            title: title.trim(),
            units,
            baseUnit: 0,
            lastCompletedUnit: 0,
            additionalUnitsPerTest: 1,
            nextReviewEpoch: 0,
        });

        router.push("/todo");
    };

    return (
        <Container size="md" py="md">
            <Stack gap="lg">
                <Stack gap={4}>
                    <Title order={1}>Add Speech</Title>
                    <Text c="dimmed">
                        Enter a title and add each unit on a new line.
                    </Text>
                </Stack>

                <TextInput
                    label="Title"
                    placeholder="Enter speech title"
                    value={title}
                    onChange={(event) => setTitle(event.currentTarget.value)}
                    required
                />

                <Textarea
                    label="Units"
                    placeholder={`Enter one unit per line\nFirst line\nSecond line\nThird line`}
                    value={unitsText}
                    onChange={(event) => setUnitsText(event.currentTarget.value)}
                    autosize
                    minRows={6}
                    required
                />

                <Group>
                    <Button onClick={handleSave}>Save Speech</Button>
                    <Button variant="light" onClick={() => router.push("/todo")}>
                        Cancel
                    </Button>
                </Group>
            </Stack>
        </Container>
    );
}
