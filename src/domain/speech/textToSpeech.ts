// src/lib/speech/text-to-speech.ts
'use client';

import * as SpeechSDK from 'microsoft-cognitiveservices-speech-sdk';

export type TextToSpeechOptions = {
    text?: string;
    type?: 'ready' | 'intro' | 'tryagain' | null;
    voiceName?: string;
    language?: string;
};

const prerecord = new Map<NonNullable<TextToSpeechOptions['type']>, string>([
    ['ready', '/prerecord/ready.wav'],
    ['intro', '/prerecord/intro.wav'],
    ['tryagain', '/prerecord/tryagain.wav'],
]);

const escapeXml = (value: string) =>
    value
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&apos;');

const buildSsml = (text: string, voiceName: string, language: string) =>
    `
  <speak version='1.0' xml:lang='${escapeXml(
        language
    )}' xmlns="http://www.w3.org/2001/10/synthesis">
    <voice name='${escapeXml(voiceName)}'>
      ${escapeXml(text)}
    </voice>
  </speak>
`.trim();

async function fetchPrerecord(type: NonNullable<TextToSpeechOptions['type']>): Promise<ArrayBuffer> {
    const url = prerecord.get(type);
    if (!url) {
        throw new Error(`Unknown prerecord type: ${type}`);
    }

    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Unable to load prerecord asset: ${type}`);
    }
    return await response.arrayBuffer();
}

async function getSpeechToken() {
    const res = await fetch('/api/speech-token', {
        method: 'GET',
        cache: 'no-store',
    });

    if (!res.ok) {
        const payload = await res.json().catch(() => null);
        throw new Error(payload?.error || 'Failed to fetch speech token');
    }

    return (await res.json()) as { token: string; region: string };
}

export const speakText = async ({
    text = 'There was an error!',
    voiceName = 'en-IN-ArjunNeural',
    language = 'en-US',
    type = null,
}: TextToSpeechOptions): Promise<void> => {
    if (typeof window === 'undefined') {
        throw new Error('Text-to-speech can only run in the browser.');
    }

    // Check if we want to play one of the prerecorded samples
    if (type !== null) {
        const buffer = await fetchPrerecord(type);
        const blob = new Blob([buffer], { type: 'audio/wav' });
        const url = URL.createObjectURL(blob);

        try {
            const audio = new Audio(url);
            await audio.play();
        } finally {
            URL.revokeObjectURL(url);
        }
        return;
    }

    // Configure the speech config with a speech token
    const { token, region } = await getSpeechToken();

    const speechConfig = SpeechSDK.SpeechConfig.fromAuthorizationToken(token, region);
    speechConfig.speechSynthesisLanguage = language;
    speechConfig.speechSynthesisVoiceName = voiceName;

    // Null audioConfig in browser = default speaker output
    const synthesizer = new SpeechSDK.SpeechSynthesizer(speechConfig);

    const ssml = buildSsml(text, voiceName, language);

    await new Promise<void>((resolve, reject) => {
        synthesizer.speakSsmlAsync(
            ssml,
            (result) => {
                synthesizer.close();
                if (result.reason === SpeechSDK.ResultReason.SynthesizingAudioCompleted) {
                    resolve();
                } else {
                    reject(new Error('Speech synthesis did not complete.'));
                }
            },
            (error) => {
                synthesizer.close();
                reject(new Error(error));
            }
        );
    });
};
