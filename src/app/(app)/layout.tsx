'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
    AppShell,
    Burger,
    Group,
    NavLink,
    ScrollArea,
    Stack,
    Text,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';

const links = [
    { label: 'Todo', href: '/todo' },
    { label: 'Settings', href: '/settings' },
];

function isActivePath(pathname: string | null, href: string) {
    if (!pathname) return false;
    if (pathname === href) return true;
    if (href === '/') return pathname === '/';
    return pathname.startsWith(`${href}/`);
}

function AppNavbar({ onNavigate }: { onNavigate?: () => void }) {
    const pathname = usePathname();

    return (
        <ScrollArea h="100%">
            <Stack gap="xs">
                {links.map((link) => (
                    <NavLink
                        key={link.href}
                        component={Link}
                        href={link.href}
                        label={link.label}
                        active={pathname === link.href}
                        onClick={onNavigate}
                        variant="light"
                    />
                ))}

                <NavLink
                    component={Link}
                    href="/login"
                    label="Log in"
                    variant="subtle"
                    onClick={onNavigate}
                />
            </Stack>
        </ScrollArea>
    );
}

export default function AppLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const [opened, { toggle, close }] = useDisclosure(false);

    return (
        <AppShell
            header={{ height: 60 }}
            navbar={{
                width: 260,
                breakpoint: 'sm',
                collapsed: { mobile: !opened },
            }}
            padding="md"
        >
            <AppShell.Header>
                <Group h="100%" px="md" justify="space-between">
                    <Group gap="sm">
                        <Burger
                            opened={opened}
                            onClick={toggle}
                            hiddenFrom="sm"
                            size="sm"
                            aria-label="Toggle navigation"
                        />
                        <Text fw={700}>Speech Memorizer</Text>
                    </Group>

                    <Text size="sm" c="dimmed">
                        Practice workspace
                    </Text>
                </Group>
            </AppShell.Header>

            <AppShell.Navbar p="md">
                <AppShell.Section mb="md">
                    <Text fw={600}>Navigation</Text>
                </AppShell.Section>

                <AppShell.Section grow>
                    <AppNavbar onNavigate={close} />
                </AppShell.Section>
            </AppShell.Navbar>

            <AppShell.Main>{children}</AppShell.Main>
        </AppShell>
    );
}