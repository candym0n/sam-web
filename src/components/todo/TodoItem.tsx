'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
    ActionIcon,
    Button,
    Card,
    Group,
    Menu,
    Progress,
    Stack,
    Text,
    TextInput,
} from '@mantine/core';
import { modals } from '@mantine/modals';
import { IconDotsVertical, IconPencil, IconTrash } from '@tabler/icons-react';
import { Speech } from '@/types/speech';
import { useSpeechStore } from '@/stores/speechStore';

type TodoItemProps = {
    speech: Speech;
    startText?: string;
};

export function TodoItem({
    speech,
    startText = 'Memorize',
}: TodoItemProps) {
    const [renameValue, setRenameValue] = useState(speech.title);

    const renameSpeech = useSpeechStore((state) => state.renameSpeech);
    const removeSpeech = useSpeechStore((state) => state.removeSpeech);

    const progress =
        speech.units.length === 0
            ? 0
            : Math.round((speech.lastCompletedUnit / speech.units.length) * 100);

    // Called when the "delete" button is clicked
    const handleDelete = () => {
        modals.openConfirmModal({
            title: 'Delete Speech',
            centered: true,
            children: (
                <Text size="sm">
                    Are you sure you want to delete &quot;{speech.title}&quot;? This action
                    cannot be undone.
                </Text>
            ),
            labels: { confirm: 'Delete', cancel: 'Cancel' },
            confirmProps: { color: 'red' },
            onConfirm: () => removeSpeech(speech.id),
        });
    };

    // Called when the "rename" button is clicked
    const handleRename = () => {
        setRenameValue(speech.title);

        modals.open({
            title: 'Rename Speech',
            centered: true,
            children: (
                <Stack>
                    <Text size="sm">Enter a new name for this speech:</Text>
                    <TextInput
                        label="New Speech Name"
                        defaultValue={speech.title}
                        onChange={(event) => setRenameValue(event.currentTarget.value)}
                    />
                    <Button
                        onClick={() => {
                            const trimmed = renameValue.trim();
                            if (trimmed) {
                                renameSpeech(speech.id, trimmed);
                                modals.closeAll();
                            }
                        }}
                    >
                        Save
                    </Button>
                </Stack>
            ),
        });
    };

    return (
        <Card withBorder radius="md" padding="lg">
            <Stack gap="md">
                <Group justify="space-between" align="flex-start">
                    <Text fw={600} size="lg">
                        {speech.title}
                    </Text>

                    <Menu shadow="md" width={180}>
                        <Menu.Target>
                            <ActionIcon variant="subtle" aria-label="Open speech actions">
                                <IconDotsVertical size={18} />
                            </ActionIcon>
                        </Menu.Target>

                        <Menu.Dropdown>
                            <Menu.Item
                                leftSection={<IconPencil size={16} />}
                                onClick={handleRename}
                            >
                                Rename
                            </Menu.Item>

                            <Menu.Item
                                color="red"
                                leftSection={<IconTrash size={16} />}
                                onClick={handleDelete}
                            >
                                Delete
                            </Menu.Item>
                        </Menu.Dropdown>
                    </Menu>
                </Group>

                <Stack gap={6}>
                    <Group justify="space-between">
                        <Text size="sm" c="dimmed">
                            Progress
                        </Text>
                        <Text size="sm" fw={500}>
                            {progress}%
                        </Text>
                    </Group>

                    <Progress value={progress} radius="xl" size="md" />
                </Stack>

                <Group justify="space-between">
                    <Text size="sm" c="dimmed">
                        {speech.lastCompletedUnit} / {speech.units.length} units completed
                    </Text>

                    <Button
                        component={Link}
                        href={`/memorization?speechId=${speech.id}`}
                    >
                        {startText}
                    </Button>
                </Group>
            </Stack>
        </Card>
    );
}
