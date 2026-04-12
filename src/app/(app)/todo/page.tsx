"use client";

import Link from "next/link";
import { Button, Container, Stack, Text, Title } from "@mantine/core";
import { TodoItem } from "@/components/todo/TodoItem";
import { useSpeechStore } from "@/stores/speechStore";

export default function TodoPage() {
    const speeches = useSpeechStore((state) => state.speeches);

    return (
        <Container size="md" py="md">
            <Stack gap="lg">
                <Stack gap={4}>
                    <Title order={1}>Todo</Title>
                    <Text c="dimmed">
                        Review your speeches and continue the ones that need work.
                    </Text>
                </Stack>

                <Button component={Link} href="/todo/add" w="fit-content">
                    Add Speech
                </Button>

                <Stack gap="md">
                    {speeches.length === 0 ? (
                        <Text c="dimmed">No speeches yet.</Text>
                    ) : (
                        speeches.map((speech) => (
                            <TodoItem
                                key={speech.id}
                                speech={speech}
                                startText="Memorize"
                            />
                        ))
                    )}
                </Stack>
            </Stack>
        </Container>
    );
}
